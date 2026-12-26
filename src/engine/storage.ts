import { addDays, diffDays, maxDate, minDate, type ISODate } from './dates';

/** A stretch the rig sat in storage. `to` is null while it's still stored. */
export type StoragePeriod = { from: ISODate; to: ISODate | null };

/** The period covering `today`, if the rig is stored now. */
export function currentStorage(periods: readonly StoragePeriod[], today: ISODate): StoragePeriod | null {
  return periods.find((p) => diffDays(p.from, today) >= 0 && (p.to == null || diffDays(today, p.to) >= 0)) ?? null;
}

/** Days stored strictly after `start` and up to `end` (open periods run to `today`). */
export function storedDaysBetween(periods: readonly StoragePeriod[], start: ISODate, end: ISODate, today: ISODate): number {
  let days = 0;
  for (const p of periods) {
    const to = p.to ?? today;
    const from = maxDate(p.from, addDays(start, 1));
    const until = minDate(to, end);
    const n = diffDays(from, until) + 1;
    if (n > 0) days += n;
  }
  return days;
}

/**
 * Pushes a due date out by the days stored since the job was last done, so
 * use-based jobs (lube, filters) don't come due while the rig sits. Repeats
 * until stable, since the later date can take in more stored days.
 */
export function extendForStorage(start: ISODate, due: ISODate, periods: readonly StoragePeriod[], today: ISODate): ISODate {
  if (periods.length === 0) return due;
  let current = due;
  for (let i = 0; i < 12; i++) {
    const next = addDays(due, storedDaysBetween(periods, start, current, today));
    if (next === current) return next;
    current = next;
  }
  return current;
}
