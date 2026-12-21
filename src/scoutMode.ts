import { bearingDeg, destination, yardsBetween } from "./geo";
import type { BookPin, PinKind } from "./yardageBook";
import type { LatLng } from "./types";

/** Place the single Scout target between the tee and the pin. */
export function seedScoutTarget(tee: LatLng, pin: LatLng): LatLng {
  const total = yardsBetween(tee, pin);
  if (total < 40) return { ...pin };
  const carry = Math.min(220, Math.max(80, Math.round(total * 0.55)));
  const along = Math.min(carry, Math.max(40, total - 30));
  return destination(tee, bearingDeg(tee, pin), along);
}

/** Scout pin chips always measure from the active tee box. */
export function scoutPinYards(tee: LatLng, at: LatLng): number {
  return Math.round(yardsBetween(tee, at));
}

export function dropPinAtTarget(
  pins: BookPin[],
  hole: number,
  kind: PinKind,
  at: LatLng,
  note: string,
  id: string,
): BookPin {
  const pin: BookPin = {
    id,
    hole,
    kind,
    at: { ...at },
    note: note.trim(),
  };
  pins.push(pin);
  return pin;
}

export interface ShiftPin {
  id: string;
  x: number;
  y: number;
  side: "left" | "right";
}

/** Nudge nearby chip labels vertically so they do not cover each other. */
export function pinLabelShifts(
  pins: ShiftPin[],
  chipW = 96,
  chipH = 44,
): Record<string, number> {
  const shifts: Record<string, number> = {};
  const ordered = [...pins].sort((a, b) => a.y - b.y || a.x - b.x);
  const placed: { left: number; right: number; top: number; bottom: number }[] = [];
  for (const pin of ordered) {
    const chipLeft = pin.side === "right" ? pin.x + 16 : pin.x - 16 - chipW;
    const chipRight = chipLeft + chipW;
    let shift = 0;
    for (let guard = 0; guard < 8; guard++) {
      const top = pin.y - chipH / 2 + shift;
      const bottom = top + chipH;
      const hit = placed.find(
        (other) =>
          chipLeft < other.right + 4 &&
          chipRight > other.left - 4 &&
          top < other.bottom + 4 &&
          bottom > other.top - 4,
      );
      if (!hit) break;
      shift = hit.bottom + 6 - (pin.y - chipH / 2);
    }
    shifts[pin.id] = Math.round(shift);
    placed.push({
      left: chipLeft,
      right: chipRight,
      top: pin.y - chipH / 2 + shift,
      bottom: pin.y + chipH / 2 + shift,
    });
  }
  return shifts;
}

export function keyboardInset(innerHeight: number, vvHeight: number, vvOffsetTop: number): number {
  return Math.max(0, innerHeight - vvHeight - vvOffsetTop);
}
