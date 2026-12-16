export function normalizeSqlInteger(
  value: unknown,
  fallback: number,
  minimum = 0,
): number {
  const numeric = typeof value === 'number' || typeof value === 'string'
    ? Number(value)
    : Number.NaN;
  if (!Number.isFinite(numeric)) return fallback;

  const integer = Math.trunc(numeric);
  return Number.isSafeInteger(integer) && integer >= minimum ? integer : fallback;
}
