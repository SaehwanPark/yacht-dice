import type { DieFace } from "../domain/index.ts";
import { useGameStore } from "../store/gameStore.ts";
import { getUiCopy } from "./i18n.ts";

const PIP_POSITIONS: Readonly<Record<DieFace, readonly (readonly [number, number])[]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

interface DiceFaceGlyphProps {
  readonly face: DieFace;
  readonly kept?: boolean;
}

/** Renders an accurate 1..6 pip SVG die face for the Keep Dock. */
export function DiceFaceGlyph({ face, kept = false }: DiceFaceGlyphProps) {
  const locale = useGameStore((s) => s.locale);
  const copy = getUiCopy(locale);
  const pips = PIP_POSITIONS[face];
  return (
    <svg viewBox="0 0 100 100" className="h-11 w-11" aria-label={copy.common.dieAriaLabel(face)}>
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="18"
        fill={kept ? "#fef3c7" : "#f8fafc"}
        stroke={kept ? "#f59e0b" : "#cbd5e1"}
        strokeWidth="5"
      />
      {pips.map(([cx, cy]) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r="9"
          fill={face === 1 ? "#dc2626" : "#0f172a"}
        />
      ))}
    </svg>
  );
}
