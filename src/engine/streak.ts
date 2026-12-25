import type { ISODate } from './dates';

export type WeekResult = {
  /** Monday of the week. */
  week: ISODate;
  /** Any critical task overdue at any point that week. */
  criticalOverdue: boolean;
};

/**
 * Forgiving streak: every week with nothing critical overdue adds one.
 * A missed week adds nothing and never resets the count.
 * Pass only finished weeks; duplicates are counted once.
 */
export function streak(weeks: readonly WeekResult[]): number {
  const good = new Set<ISODate>();
  for (const w of weeks) if (!w.criticalOverdue) good.add(w.week);
  return good.size;
}
