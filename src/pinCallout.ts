export interface ScreenBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CalloutPlacement {
  side: "left" | "right";
  pillX: number;
  pillY: number;
  leaderX: number;
  leaderY: number;
}

/**
 * Which side of the tee→green centerline the pin sits on, in screen space.
 * Screen Y grows downward. Positive cross is the golfer's left of the direction of travel.
 */
export function centerlineSide(
  teeX: number,
  teeY: number,
  greenX: number,
  greenY: number,
  pinX: number,
  pinY: number,
): "left" | "right" {
  const dx = greenX - teeX;
  const dy = greenY - teeY;
  const cross = (pinX - teeX) * dy - (pinY - teeY) * dx;
  return cross >= 0 ? "left" : "right";
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function overlaps(a: ScreenBox, b: ScreenBox, pad = 6): boolean {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
}

/**
 * Park the yardage card immediately beside its pin. Nearby pins pass in the
 * opposite side so the cards do not cover each other. Flip only when the
 * preferred side would leave the screen or cover a fixed control.
 */
export function placePinCallout(input: {
  dotX: number;
  dotY: number;
  teeX: number;
  teeY: number;
  greenX: number;
  greenY: number;
  screenW: number;
  screenH: number;
  pillW: number;
  pillH: number;
  obstacles?: ScreenBox[];
  gap?: number;
  margin?: number;
  side?: "left" | "right";
}): CalloutPlacement {
  const gap = input.gap ?? 10;
  const margin = input.margin ?? 8;
  const obstacles = input.obstacles ?? [];
  const preferred = input.side ?? centerlineSide(input.teeX, input.teeY, input.greenX, input.greenY, input.dotX, input.dotY);
  const maxX = Math.max(margin, input.screenW - margin - input.pillW);
  const maxY = Math.max(margin, input.screenH - margin - input.pillH);
  const pillY = clamp(input.dotY - input.pillH / 2, margin, maxY);
  const slot = (side: "left" | "right") => {
    const raw = side === "right" ? input.dotX + gap : input.dotX - gap - input.pillW;
    const pillX = clamp(raw, margin, maxX);
    const adjacent = side === "right" ? pillX >= input.dotX + 2 : pillX + input.pillW <= input.dotX - 2;
    const blocked = obstacles.some((box) => overlaps({ x: pillX, y: pillY, w: input.pillW, h: input.pillH }, box, 4));
    return { side, pillX, adjacent, blocked };
  };
  const order: Array<"left" | "right"> = preferred === "left" ? ["left", "right"] : ["right", "left"];
  const picked = order.map(slot).find((item) => item.adjacent && !item.blocked);
  let side = picked?.side ?? preferred;
  let pillX = picked?.pillX ?? slot(preferred).pillX;
  let placedY = pillY;
  if (!picked) {
    const clear = (x: number, y: number) => !obstacles.some((box) => overlaps({ x, y, w: input.pillW, h: input.pillH }, box, 4));
    const candidates: Array<{ side: "left" | "right"; x: number; y: number }> = [];
    for (const candidate of order) {
      const base = slot(candidate);
      for (const shift of [0, input.pillH + 8, -(input.pillH + 8), 165 - pillY, 48, -48]) {
        const y = clamp(pillY + shift, margin, maxY);
        candidates.push({ side: candidate, x: base.pillX, y });
      }
    }
    for (const box of obstacles) {
      candidates.push({ side: "right", x: clamp(box.x + box.w + 6, margin, maxX), y: pillY });
      candidates.push({ side: "left", x: clamp(box.x - 6 - input.pillW, margin, maxX), y: pillY });
      candidates.push({ side: preferred, x: slot(preferred).pillX, y: clamp(box.y + box.h + 6, margin, maxY) });
    }
    const found = candidates.find((item) => clear(item.x, item.y));
    if (found) {
      side = found.side;
      pillX = found.x;
      placedY = found.y;
    }
  }
  const leaderX = clamp(input.dotX, pillX, pillX + input.pillW);
  const leaderY = clamp(input.dotY, placedY, placedY + input.pillH);
  return { side, pillX, pillY: placedY, leaderX, leaderY };
}

/**
 * Keep a yardage card beside its own pin. Flip to the other side when that
 * slot is free, and otherwise shift as little as possible instead of overlapping.
 */
export function placePinCard(input: {
  dotX: number;
  dotY: number;
  screenW: number;
  screenH: number;
  pillW: number;
  pillH: number;
  side: "left" | "right";
  obstacles?: ScreenBox[];
  gap?: number;
  margin?: number;
}): CalloutPlacement {
  const gap = input.gap ?? 8;
  const margin = input.margin ?? 8;
  const obstacles = input.obstacles ?? [];
  const maxX = Math.max(margin, input.screenW - margin - input.pillW);
  const maxY = Math.max(margin, input.screenH - margin - input.pillH);
  const order: Array<"left" | "right"> = input.side === "left" ? ["left", "right"] : ["right", "left"];
  const slot = (side: "left" | "right", shift: number) => {
    const raw = side === "right" ? input.dotX + gap : input.dotX - gap - input.pillW;
    const pillX = clamp(raw, margin, maxX);
    const pillY = clamp(input.dotY - input.pillH / 2 + shift, margin, maxY);
    const adjacent = side === "right" ? pillX >= input.dotX + 2 : pillX + input.pillW <= input.dotX - 2;
    const box = { x: pillX, y: pillY, w: input.pillW, h: input.pillH };
    const blocked = obstacles.some((other) => overlaps(box, other, 1));
    return { side, pillX, pillY, adjacent, blocked, shift: Math.abs(shift) };
  };
  const shifts = [0];
  const maxShift = Math.max(input.pillH * 4, 96);
  for (let step = 3; step <= maxShift; step += 3) shifts.push(step, -step);
  let best: ReturnType<typeof slot> | null = null;
  for (const shift of shifts) {
    for (const side of order) {
      const candidate = slot(side, shift);
      if (!candidate.adjacent || candidate.blocked) continue;
      best = candidate;
      break;
    }
    if (best) break;
  }
  const chosen = best ?? slot(input.side, 0);
  const leaderX = clamp(input.dotX, chosen.pillX, chosen.pillX + input.pillW);
  const leaderY = clamp(input.dotY, chosen.pillY, chosen.pillY + input.pillH);
  return { side: chosen.side, pillX: chosen.pillX, pillY: chosen.pillY, leaderX, leaderY };
}
