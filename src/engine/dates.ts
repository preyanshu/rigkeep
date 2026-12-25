/**
 * Calendar-day helpers. Dates are ISO `YYYY-MM-DD` strings with no time or
 * zone, so a due date never shifts with the phone's time zone.
 */

export type ISODate = string;

const DAY_MS = 86_400_000;

function parts(d: ISODate): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) throw new Error(`Invalid ISO date: ${d}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(year: number, month: number, day: number): ISODate {
  const t = new Date(Date.UTC(year, month - 1, day));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** The device's local calendar date. */
export function todayISO(now: Date = new Date()): ISODate {
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** Days since 1970-01-01 for a calendar date. */
export function dayNumber(d: ISODate): number {
  const [y, m, day] = parts(d);
  return Date.UTC(y, m - 1, day) / DAY_MS;
}

export function fromDayNumber(n: number): ISODate {
  const t = new Date(n * DAY_MS);
  return toISO(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** b - a in whole days. */
export function diffDays(a: ISODate, b: ISODate): number {
  return dayNumber(b) - dayNumber(a);
}

export function addDays(d: ISODate, days: number): ISODate {
  return fromDayNumber(dayNumber(d) + days);
}

/** Adds calendar months, clamping to the month's last day (Aug 31 + 6 mo = Feb 28/29). */
export function addMonths(d: ISODate, months: number): ISODate {
  const [y, m, day] = parts(d);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return toISO(ny, nm, Math.min(day, last));
}

export const addYears = (d: ISODate, years: number) => addMonths(d, years * 12);

export function minDate(a: ISODate, b: ISODate): ISODate {
  return dayNumber(a) <= dayNumber(b) ? a : b;
}

export function maxDate(a: ISODate, b: ISODate): ISODate {
  return dayNumber(a) >= dayNumber(b) ? a : b;
}

export const year = (d: ISODate) => parts(d)[0];
export const month = (d: ISODate) => parts(d)[1];

/** Whole months between a and b (b >= a), counting a month only once the day is reached. */
export function monthsBetween(a: ISODate, b: ISODate): number {
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  let months = (by - ay) * 12 + (bm - am);
  if (bd < ad) months -= 1;
  return months;
}

/** Monday of ISO-8601 week `week` in `isoYear`. */
export function isoWeekMonday(isoYear: number, week: number): ISODate {
  // Jan 4 is always in ISO week 1.
  const jan4 = Date.UTC(isoYear, 0, 4) / DAY_MS;
  const jan4Weekday = (new Date(jan4 * DAY_MS).getUTCDay() + 6) % 7; // Mon = 0
  return fromDayNumber(jan4 - jan4Weekday + (week - 1) * 7);
}

/** Number of ISO weeks (52 or 53) in an ISO year. */
export function isoWeeksInYear(isoYear: number): number {
  const dec28 = toISO(isoYear, 12, 28);
  const monday = isoWeekMonday(isoYear, 1);
  return Math.floor(diffDays(monday, dec28) / 7) + 1;
}

/** Monday on or before the given date (week buckets for the streak). */
export function weekStart(d: ISODate): ISODate {
  const n = dayNumber(d);
  const weekday = (new Date(n * DAY_MS).getUTCDay() + 6) % 7;
  return fromDayNumber(n - weekday);
}
