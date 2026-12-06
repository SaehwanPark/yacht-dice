const SAMPLE_RATE = 22050;

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

function encodeMonoWavBase64(samples: Float32Array): string {
  const byteCount = samples.length * 2;
  const buffer = new ArrayBuffer(44 + byteCount);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + byteCount, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, byteCount, true);

  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function buildCollisionSample(baseFreq: number, decay: number): string {
  const length = Math.floor(SAMPLE_RATE * 0.085);
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * decay);
    const click = Math.sin(2 * Math.PI * baseFreq * t) * 0.65;
    const overtone = Math.sin(2 * Math.PI * (baseFreq * 2.37) * t) * 0.35;
    const wood = Math.sin(2 * Math.PI * 195 * t) * Math.exp(-t * 48) * 0.4;
    samples[i] = (click + overtone + wood) * env * 0.8;
  }
  return encodeMonoWavBase64(samples);
}

function buildCupShakeSample(): string {
  const length = Math.floor(SAMPLE_RATE * 0.16);
  const samples = new Float32Array(length);
  const hits = [0.01, 0.055, 0.1];
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE;
    let sum = 0;
    for (const hit of hits) {
      if (t >= hit) {
        const dt = t - hit;
        sum += Math.sin(2 * Math.PI * 680 * dt) * Math.exp(-dt * 95) * 0.45;
      }
    }
    samples[i] = sum;
  }
  return encodeMonoWavBase64(samples);
}

function buildToneSequence(notes: readonly number[], noteDurationSec: number): string {
  const perNote = Math.floor(SAMPLE_RATE * noteDurationSec);
  const samples = new Float32Array(perNote * notes.length);
  for (const [noteIdx, freq] of notes.entries()) {
    for (let i = 0; i < perNote; i += 1) {
      const t = i / SAMPLE_RATE;
      const env = Math.exp(-t * 10);
      const val =
        (Math.sin(2 * Math.PI * freq * t) * 0.75 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.25) *
        env *
        0.55;
      samples[noteIdx * perNote + i] = val;
    }
  }
  return encodeMonoWavBase64(samples);
}

export interface GeneratedSoundBank {
  readonly collisions: readonly string[];
  readonly cupShake: string;
  readonly keepLock: string;
  readonly keepRelease: string;
  readonly scoreEntry: string;
  readonly yachtFanfare: string;
}

/** Creates self-contained procedural WAV data URIs for tabletop sound events. */
export function createGeneratedSoundBank(): GeneratedSoundBank {
  return {
    collisions: [
      buildCollisionSample(860, 78),
      buildCollisionSample(1020, 84),
      buildCollisionSample(740, 72),
      buildCollisionSample(1160, 92),
    ],
    cupShake: buildCupShakeSample(),
    keepLock: buildToneSequence([660], 0.06),
    keepRelease: buildToneSequence([460], 0.06),
    scoreEntry: buildToneSequence([523.25, 659.25], 0.09),
    yachtFanfare: buildToneSequence([523.25, 659.25, 783.99, 1046.5], 0.12),
  };
}
