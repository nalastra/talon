/** Club carry yardage is at most three digits, so a stuck key cannot overflow the bag row. */
export function sanitizeCarryDigits(value: string): string {
  return value.replace(/\D/g, "").slice(0, 3);
}

export function carryDigitsValid(value: string): boolean {
  const digits = sanitizeCarryDigits(value);
  if (!digits) return false;
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 && n <= 999;
}
