/** Short marker label for a club, sized for a 2–3 character map badge. */
export function clubMark(club: string): string {
  const name = club.trim();
  if (!name) return "–";
  if (name.length <= 3) return name;
  const degree = name.match(/^(\d+)\s*°/);
  if (degree) return `${degree[1]}°`;
  return name.slice(0, 3);
}
