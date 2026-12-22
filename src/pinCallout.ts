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
 * Keep the dot on the pin. Park the pill further outward from the fairway
 * centerline, then slide along the hole until it clears the yardage card,
 * the Duo capsule, and pills already placed.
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
}): CalloutPlacement {
  const gap = input.gap ?? 16;
  const margin = input.margin ?? 8;
  const obstacles = input.obstacles ?? [];
  const side = centerlineSide(input.teeX, input.teeY, input.greenX, input.greenY, input.dotX, input.dotY);
  const dx = input.greenX - input.teeX;
  const dy = input.greenY - input.teeY;
  const len = Math.hypot(dx, dy) || 1;
  const alongX = dx / len;
  const alongY = dy / len;
  const out = side === "left" ? 1 : -1;
  const perpX = alongY * out;
  const perpY = -alongX * out;
  const originX = input.dotX + perpX * (gap + input.pillW / 2) - input.pillW / 2;
  const originY = input.dotY + perpY * (gap + input.pillH / 2) - input.pillH / 2;
  const maxX = Math.max(margin, input.screenW - margin - input.pillW);
  const maxY = Math.max(margin, input.screenH - margin - input.pillH);
  const hits = (x: number, y: number) => obstacles.some((box) => overlaps({ x, y, w: input.pillW, h: input.pillH }, box));
  const steps = [0, 40, 72, 108, 148, 188, -40, -72, -108, -148];
  let pillX = clamp(originX, margin, maxX);
  let pillY = clamp(originY, margin, maxY);
  for (const step of steps) {
    const x = clamp(originX + alongX * step + perpX * (step === 0 ? 0 : 8), margin, maxX);
    const y = clamp(originY + alongY * step + perpY * (step === 0 ? 0 : 8), margin, maxY);
    if (!hits(x, y)) {
      pillX = x;
      pillY = y;
      break;
    }
  }
  const leaderX = clamp(input.dotX, pillX, pillX + input.pillW);
  const leaderY = clamp(input.dotY, pillY, pillY + input.pillH);
  return { side, pillX, pillY, leaderX, leaderY };
}
