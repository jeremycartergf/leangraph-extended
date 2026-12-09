/**
 * Cypher percentileCont / percentileDisc over a set of values (Neo4j semantics).
 * Shared by the SQLite aggregate functions (db.ts) and the in-memory executor.
 *
 * - Nulls and non-numeric values are ignored; no numbers -> null.
 * - Values are sorted by value, never by arrival order.
 * - percentileDisc picks index max(ceil(p * n) - 1, 0).
 * - percentileCont interpolates linearly at position p * (n - 1).
 */

/** Coerce a value to a number for percentile purposes, or undefined to skip it. */
export function percentileNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isNaN(value) ? undefined : value;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'string') {
    // JSON text from a property read ('30', '1.5')
    const trimmed = value.trim();
    if (trimmed !== '' && /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(trimmed)) {
      return Number(trimmed);
    }
  }
  return undefined;
}

export function percentile(
  values: unknown[],
  p: number,
  mode: 'cont' | 'disc',
): number | null {
  const nums = values
    .map(percentileNumber)
    .filter((v): v is number => v !== undefined)
    .sort((a, b) => a - b);
  const n = nums.length;
  if (n === 0) return null;
  if (mode === 'disc') {
    const idx = Math.max(Math.ceil(p * n) - 1, 0);
    return nums[Math.min(idx, n - 1)];
  }
  if (n === 1) return nums[0];
  const pos = p * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(lo + 1, n - 1);
  return nums[lo] + (pos - lo) * (nums[hi] - nums[lo]);
}
