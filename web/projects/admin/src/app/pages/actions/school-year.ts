/**
 * Année scolaire d'une date ISO (`2026-07-04` → 2025, soit « 2025-2026 ») : elle change le 1er septembre, comme côté
 * API (research.md R-04). `null` si la date est vide ou illisible.
 */
export function schoolYearOf(date: string | null | undefined): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? '');
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  return Number(match[2]) >= 9 ? year : year - 1;
}

/** « 2025-2026 ». */
export function schoolYearLabel(start: number): string {
  return `${start}-${start + 1}`;
}
