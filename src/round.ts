/**
 * Cypher round(value, precision[, mode]).
 *
 * Neo4j rounds with BigDecimal.valueOf(value).setScale(precision, mode), i.e.
 * on the shortest decimal representation of the double, so round(2.345, 2)
 * is 2.35 even though 2.345 * 100 is 234.49999999999997 in binary floating
 * point. The digits are shifted with exponent notation to get the same result.
 * The default mode is HALF_UP (ties away from zero).
 */
const MODES = new Set([
  'UP',
  'DOWN',
  'CEILING',
  'FLOOR',
  'HALF_UP',
  'HALF_DOWN',
  'HALF_EVEN',
]);

function shift(value: number, places: number): number {
  const [mantissa, exp = '0'] = String(value).split('e');
  return Number(`${mantissa}e${Number(exp) + places}`);
}

export function cypherRound(
  value: unknown,
  precision: unknown,
  mode: unknown = 'HALF_UP',
): number | null {
  if (value === null || value === undefined) return null;
  const v = Number(value);
  if (!Number.isFinite(v)) return Number.isNaN(v) ? null : v;
  const p = precision === null || precision === undefined ? 0 : Math.trunc(Number(precision));
  const m = mode === null || mode === undefined ? 'HALF_UP' : String(mode).toUpperCase();
  if (!MODES.has(m)) throw new Error(`Unknown rounding mode: ${String(mode)}`);

  const negative = v < 0;
  const scaled = shift(Math.abs(v), p);
  const whole = Math.floor(scaled);
  const frac = scaled - whole;

  let magnitude: number;
  if (frac === 0) {
    magnitude = whole;
  } else {
    switch (m) {
      case 'UP':
        magnitude = whole + 1;
        break;
      case 'DOWN':
        magnitude = whole;
        break;
      case 'CEILING':
        magnitude = negative ? whole : whole + 1;
        break;
      case 'FLOOR':
        magnitude = negative ? whole + 1 : whole;
        break;
      case 'HALF_DOWN':
        magnitude = frac > 0.5 ? whole + 1 : whole;
        break;
      case 'HALF_EVEN':
        magnitude =
          frac > 0.5 || (frac === 0.5 && whole % 2 === 1) ? whole + 1 : whole;
        break;
      default: // HALF_UP
        magnitude = frac >= 0.5 ? whole + 1 : whole;
    }
  }

  const result = shift(magnitude, -p);
  return negative ? -result : result;
}
