/**
 * Physics stabilization helpers for `@3d-dice/dice-box-threejs`.
 * Ensures dice never stick to tray walls, sleep on corners/edges, or float
 * stacked above the floor.
 */

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
  set(x: number, y: number, z: number): void;
}

export interface QuatLike {
  x: number;
  y: number;
  z: number;
  w: number;
  set(x: number, y: number, z: number, w: number): void;
}

export interface BodyLike {
  mass: number;
  type: number;
  sleepState: number;
  sleepSpeedLimit: number;
  sleepTimeLimit: number;
  position: Vec3Like;
  quaternion: QuatLike;
  velocity: Vec3Like;
  angularVelocity: Vec3Like;
  wakeUp(): void;
}

export interface DieMeshLike {
  body?: BodyLike;
  position: { copy(v: Vec3Like): void };
  quaternion: { copy(q: QuatLike): void };
  getFaceValue?: () => { value?: number };
  storeRolledValue?: (reason?: string) => void;
}

export interface ContactMaterialLike {
  friction: number;
  restitution: number;
  materials: unknown[];
}

export interface DiceBoxInternals {
  container: HTMLElement | null;
  animstate: string;
  display: { containerWidth: number; containerHeight: number };
  box_body: {
    desk?: { material?: unknown };
    topWall?: { material?: unknown };
    bottomWall?: { material?: unknown };
    leftWall?: { material?: unknown };
    rightWall?: { material?: unknown };
  };
  world: { step(dt: number): void; contactmaterials: ContactMaterialLike[] };
  scene: unknown;
  camera: unknown;
  renderer?: { render(scene: unknown, camera: unknown): void; domElement?: HTMLElement };
  diceList: DieMeshLike[];
  running: number | boolean;
  rolling: boolean;
  iteration: number;
  steps: number;
  iterationLimit: number;
  framerate: number;
  baseScale: number;
  notationVectors?: { result?: ReadonlyArray<string | number> };
  DiceFactory?: { baseScale: number; geometries?: Record<string, unknown> };
  setDimensions(dim?: unknown): void;
  spawnDice(vec: unknown, existing?: DieMeshLike): void;
  swapDiceFace?(die: DieMeshLike, value: string | number): void;
  throwFinished(): boolean;
}

const CANNON_SLEEPING = 2;
const CANNON_KINEMATIC = 4;
const D6_SHAPE_SCALE = 0.9;
const MAX_SETTLE_STEPS = 420;
const MAX_TILT_DEG = 2.5;
const MAX_Z_DRIFT = 3;
const SLEEP_SPEED_LIMIT = 25;
const SLEEP_TIME_LIMIT_SEC = 0.2;

/** Computes a responsive d6 baseScale that leaves ample floor room for 5 dice. */
export function computeResponsiveBaseScale(width: number, height: number): number {
  const minDim = Math.min(width, height);
  return Math.max(42, Math.min(60, Math.round(minDim * 0.2)));
}

/** Expected center Z height of a d6 resting flat on the z=0 tray floor. */
export function computeFlatDieZ(baseScale: number): number {
  return (baseScale * D6_SHAPE_SCALE) / Math.sqrt(3);
}

/** Computes the angle in degrees between the nearest cube face normal and world +Z. */
export function computeDieTiltDeg(q: Pick<QuatLike, "x" | "y" | "z" | "w">): number {
  const lx = 2 * (q.x * q.z - q.y * q.w);
  const ly = 2 * (q.y * q.z + q.x * q.w);
  const lz = 1 - 2 * (q.x * q.x + q.y * q.y);
  const maxAxis = Math.min(1, Math.max(Math.abs(lx), Math.abs(ly), Math.abs(lz)));
  return Math.acos(maxAxis) * (180 / Math.PI);
}

interface SimpleQuat {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

function normalizeQuat(q: SimpleQuat): SimpleQuat {
  const len = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len };
}

function mulQuat(a: SimpleQuat, b: SimpleQuat): SimpleQuat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

function rotateUnitAxis(
  q: SimpleQuat,
  axis: readonly [number, number, number],
): [number, number, number] {
  const [ax, ay, az] = axis;
  const ix = q.w * ax + q.y * az - q.z * ay;
  const iy = q.w * ay + q.z * ax - q.x * az;
  const iz = q.w * az + q.x * ay - q.y * ax;
  const iw = -q.x * ax - q.y * ay - q.z * az;
  return [
    ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y,
    iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z,
    iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x,
  ];
}

const LOCAL_CUBE_AXES: readonly (readonly [number, number, number])[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

/** Aligns the upward-most face normal strictly to +Z without changing which face is up. */
function snapQuaternionFlat(q: QuatLike): void {
  const norm = normalizeQuat(q);
  let bestVec: [number, number, number] = [0, 0, 1];
  let bestZ = -2;
  for (const axis of LOCAL_CUBE_AXES) {
    const worldVec = rotateUnitAxis(norm, axis);
    if (worldVec[2] > bestZ) {
      bestZ = worldVec[2];
      bestVec = worldVec;
    }
  }
  if (bestZ > 0.999999) return;
  const delta =
    bestZ < -0.999999
      ? { x: 1, y: 0, z: 0, w: 0 }
      : normalizeQuat({ x: bestVec[1], y: -bestVec[0], z: 0, w: 1 + bestZ });
  const aligned = normalizeQuat(mulQuat(delta, norm));
  q.set(aligned.x, aligned.y, aligned.z, aligned.w);
}

function findNonOverlappingXY(params: {
  readonly x: number;
  readonly y: number;
  readonly placed: ReadonlyArray<readonly [number, number]>;
  readonly minDist: number;
  readonly maxX: number;
  readonly maxY: number;
}): [number, number] {
  const clamp = (val: number, lim: number) => Math.max(-lim, Math.min(lim, val));
  const fits = (cx: number, cy: number) =>
    params.placed.every(([px, py]) => Math.hypot(cx - px, cy - py) >= params.minDist);

  const startX = clamp(params.x, params.maxX);
  const startY = clamp(params.y, params.maxY);
  if (fits(startX, startY)) return [startX, startY];

  for (let ring = 1; ring <= 8; ring += 1) {
    const radius = ring * params.minDist * 0.55;
    for (let step = 0; step < 12; step += 1) {
      const angle = (step / 12) * Math.PI * 2;
      const cx = clamp(startX + Math.cos(angle) * radius, params.maxX);
      const cy = clamp(startY + Math.sin(angle) * radius, params.maxY);
      if (fits(cx, cy)) return [cx, cy];
    }
  }
  return [startX, startY];
}

/** Forces every die onto the z=0 tray floor with zero tilt and no overlap. */
export function forceDiceFlatOnFloor(box: DiceBoxInternals): void {
  const flatZ = computeFlatDieZ(box.baseScale);
  const maxX = Math.max(flatZ, box.display.containerWidth * 0.93 - flatZ);
  const maxY = Math.max(flatZ, box.display.containerHeight * 0.93 - flatZ);
  const placed: Array<[number, number]> = [];

  for (const die of box.diceList) {
    const body = die.body;
    if (!body) continue;
    snapQuaternionFlat(body.quaternion);
    const [nx, ny] = findNonOverlappingXY({
      x: body.position.x,
      y: body.position.y,
      placed,
      minDist: flatZ * 2.25,
      maxX,
      maxY,
    });
    body.position.set(nx, ny, flatZ);
    body.velocity.set(0, 0, 0);
    body.angularVelocity.set(0, 0, 0);
    placed.push([nx, ny]);
    die.position.copy(body.position);
    die.quaternion.copy(body.quaternion);
  }
}

function tuneTrayContactMaterials(box: DiceBoxInternals): void {
  const wallMaterials = new Set<unknown>(
    [box.box_body.topWall, box.box_body.bottomWall, box.box_body.leftWall, box.box_body.rightWall]
      .map((wall) => wall?.material)
      .filter((mat) => mat !== undefined),
  );
  const deskMaterial = box.box_body.desk?.material;

  for (const cm of box.world.contactmaterials) {
    if (cm.materials.some((mat) => wallMaterials.has(mat))) {
      // Zero wall friction prevents dice from sticking to tray walls in mid-air.
      cm.friction = 0;
      cm.restitution = 0.35;
    } else if (deskMaterial !== undefined && cm.materials.includes(deskMaterial)) {
      cm.friction = 0.35;
      cm.restitution = 0.2;
    }
  }
}

function nudgeUnsettledDie(params: {
  readonly body: BodyLike;
  readonly dieIndex: number;
  readonly physicsStep: number;
  readonly zDiff: number;
}): void {
  const { body, dieIndex, physicsStep, zDiff } = params;
  body.wakeUp();
  const dirX = body.position.x > 0 ? -1 : 1;
  const dirY = body.position.y > 0 ? -1 : 1;
  const sign = (dieIndex + physicsStep) % 2 === 0 ? 1 : -1;
  const lateralBoost = 240 + ((physicsStep * 37 + dieIndex * 53) % 140);
  body.angularVelocity.set(10 * sign, -9 * sign, 5);
  body.velocity.set(dirX * lateralBoost, dirY * (lateralBoost * 0.75), zDiff > 5 ? 950 : 450);
}

function wakeAnyTiltedOrElevatedDie(box: DiceBoxInternals, physicsStep: number): boolean {
  const flatZ = computeFlatDieZ(box.baseScale);
  for (let i = 0; i < box.diceList.length; i += 1) {
    const body = box.diceList[i]?.body;
    if (!body || body.type === CANNON_KINEMATIC || body.sleepState !== CANNON_SLEEPING) continue;
    const tiltDeg = computeDieTiltDeg(body.quaternion);
    const zDiff = Math.abs(body.position.z - flatZ);
    if (tiltDeg > MAX_TILT_DEG || zDiff > MAX_Z_DRIFT) {
      nudgeUnsettledDie({ body, dieIndex: i, physicsStep, zDiff });
      return true;
    }
  }
  return false;
}

function syncPredeterminedFaces(box: DiceBoxInternals): void {
  const targets = box.notationVectors?.result;
  if (!targets || !box.swapDiceFace) return;
  for (let i = 0; i < box.diceList.length; i += 1) {
    const die = box.diceList[i];
    const target = targets[i];
    if (!die || target === undefined || !die.getFaceValue) continue;
    const actual = die.getFaceValue().value;
    if (actual !== Number(target)) {
      die.storeRolledValue?.("sync");
      box.swapDiceFace(die, target);
    }
  }
}

function runThrowFinishedCheck(params: {
  readonly box: DiceBoxInternals;
  readonly physicsStep: number;
  readonly origThrowFinished: () => boolean;
}): boolean {
  const { box, physicsStep, origThrowFinished } = params;
  const overSettleBudget = physicsStep >= MAX_SETTLE_STEPS || box.iteration > box.iterationLimit;
  if (!overSettleBudget && wakeAnyTiltedOrElevatedDie(box, physicsStep)) {
    return false;
  }
  if (overSettleBudget) {
    box.iteration = box.iterationLimit + 1;
    forceDiceFlatOnFloor(box);
  }
  const finished = origThrowFinished();
  if (finished) {
    forceDiceFlatOnFloor(box);
    if (box.animstate === "throw") {
      syncPredeterminedFaces(box);
    }
  }
  return finished;
}

/** Syncs responsive scale, wall friction, sleep thresholds, and flat-floor settling on a box instance. */
export function patchDiceBoxPhysics(box: DiceBoxInternals): void {
  const origSetDimensions = box.setDimensions.bind(box);
  box.setDimensions = (dim?: unknown) => {
    origSetDimensions(dim);
    tuneTrayContactMaterials(box);
  };
  tuneTrayContactMaterials(box);

  const origSpawnDice = box.spawnDice.bind(box);
  box.spawnDice = (vec: unknown, existing?: DieMeshLike) => {
    origSpawnDice(vec, existing);
    const die = existing ?? box.diceList[box.diceList.length - 1];
    if (die?.body) {
      die.body.sleepSpeedLimit = SLEEP_SPEED_LIMIT;
      die.body.sleepTimeLimit = SLEEP_TIME_LIMIT_SEC;
    }
  };

  const origThrowFinished = box.throwFinished.bind(box);
  box.throwFinished = () => {
    const physicsStep = box.animstate === "simulate" ? box.iteration : box.steps;
    return runThrowFinishedCheck({ box, physicsStep, origThrowFinished });
  };

  const origStep = box.world.step.bind(box.world);
  box.world.step = (dt: number) => {
    origStep(dt);
    // Keep multi-step rAF frames in lockstep with single-step simulateThrow().
    if (box.animstate === "throw") {
      runThrowFinishedCheck({ box, physicsStep: box.steps + 1, origThrowFinished });
    }
  };
}

/** Advances physics synchronously if a browser tab stalled rAF before roll completion. */
export function settleAndRenderImmediately(box: DiceBoxInternals): void {
  const stepDt = box.framerate > 0 ? box.framerate : 1 / 60;
  let guard = 0;
  while (box.rolling && guard < MAX_SETTLE_STEPS) {
    box.world.step(stepDt);
    box.steps += 1;
    guard += 1;
    if (box.throwFinished()) break;
  }
  forceDiceFlatOnFloor(box);
  box.running = false;
  box.rolling = false;
  box.renderer?.render(box.scene, box.camera);
}
