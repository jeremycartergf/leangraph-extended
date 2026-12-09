/**
 * duration.between(a, b) with Neo4j's decomposition: whole calendar months,
 * then whole days, then the remaining time. Returns an ISO 8601 duration
 * string (e.g. 'P1M2DT3H'), or null when either side is null/unparseable.
 *
 * Inputs are the ISO strings leangraph stores for date / localdatetime /
 * datetime / localtime / time values. A value without a date part (a time)
 * makes the result a pure time difference.
 */

interface Parsed {
  hasDate: boolean;
  y: number;
  mo: number;
  d: number;
  /** Seconds since local midnight, fractional. */
  tod: number;
  /** Offset from UTC in seconds (0 for local values). */
  offset: number;
}

const DATE_RE = /^(-?\d{4,})-(\d{2})-(\d{2})/;
const TIME_RE = /(\d{2}):(\d{2})(?::(\d{2})(\.\d+)?)?/;

function parseTemporal(value: string): Parsed | null {
  const s = value.replace(/\[.*\]$/, '');
  const dateMatch = s.match(DATE_RE);
  let rest = s;
  let y = 1970;
  let mo = 1;
  let d = 1;
  if (dateMatch) {
    y = Number(dateMatch[1]);
    mo = Number(dateMatch[2]);
    d = Number(dateMatch[3]);
    rest = s.slice(dateMatch[0].length);
    if (rest.startsWith('T')) rest = rest.slice(1);
    else rest = '';
  }
  let tod = 0;
  let offset = 0;
  if (rest) {
    const t = rest.match(TIME_RE);
    if (!t || t.index !== 0) return dateMatch ? null : null;
    tod =
      Number(t[1]) * 3600 +
      Number(t[2]) * 60 +
      (t[3] ? Number(t[3]) : 0) +
      (t[4] ? Number(t[4]) : 0);
    const zone = rest.slice(t[0].length);
    const off = zone.match(/^([+-])(\d{2}):?(\d{2})(?::?(\d{2}))?/);
    if (off) {
      const sign = off[1] === '-' ? -1 : 1;
      offset =
        sign *
        (Number(off[2]) * 3600 + Number(off[3]) * 60 + Number(off[4] ?? 0));
    }
  } else if (!dateMatch) {
    return null;
  }
  return { hasDate: !!dateMatch, y, mo, d, tod, offset };
}

function daysFromCivil(y: number, m: number, d: number): number {
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Instant in seconds (UTC) of a parsed value, optionally with a date override. */
function instant(p: Parsed, y = p.y, mo = p.mo, d = p.d): number {
  return daysFromCivil(y, mo, d) * 86400 + p.tod - p.offset;
}

function formatSeconds(sec: number): string {
  // Up to 9 fractional digits, trailing zeros trimmed
  const rounded = Math.round(sec * 1e9) / 1e9;
  return String(rounded);
}

export function formatDuration(months: number, days: number, seconds: number): string {
  const years = Math.trunc(months / 12);
  const mo = months % 12;
  const h = Math.trunc(seconds / 3600);
  const mi = Math.trunc((seconds - h * 3600) / 60);
  const s = seconds - h * 3600 - mi * 60;
  let out = 'P';
  if (years) out += `${years}Y`;
  if (mo) out += `${mo}M`;
  if (days) out += `${days}D`;
  let time = '';
  if (h) time += `${h}H`;
  if (mi) time += `${mi}M`;
  if (Math.abs(s) > 1e-12) time += `${formatSeconds(s)}S`;
  if (time) out += `T${time}`;
  return out === 'P' ? 'PT0S' : out;
}

export function durationBetween(a: unknown, b: unknown): string | null {
  if (typeof a !== 'string' || typeof b !== 'string') return null;
  const start = parseTemporal(a);
  const end = parseTemporal(b);
  if (!start || !end) return null;

  // Any time-only side: pure time difference
  if (!start.hasDate || !end.hasDate) {
    const secs = end.tod - end.offset - (start.tod - start.offset);
    return formatDuration(0, 0, secs);
  }

  // Whole months on the local calendar, backing off if the end's
  // day/time-of-day is before the start's.
  let months = (end.y - start.y) * 12 + (end.mo - start.mo);
  const endKey = end.d * 86400 + end.tod;
  const startKey = start.d * 86400 + start.tod;
  if (months > 0 && endKey < startKey) months--;
  else if (months < 0 && endKey > startKey) months++;

  const totalMo = start.y * 12 + (start.mo - 1) + months;
  const ay = Math.floor(totalMo / 12);
  const am = (totalMo % 12) + 1;
  const ad = Math.min(start.d, daysInMonth(ay, am));
  const remaining = instant(end) - instant(start, ay, am, ad);
  const days = Math.trunc(remaining / 86400);
  const seconds = remaining - days * 86400;
  return formatDuration(months, days, seconds);
}
