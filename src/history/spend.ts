import { addMonths, month, toISO, year, type ISODate } from '@/engine/dates';
import { templatesById } from '@/engine/seeds';
import type { HistoryCategory } from '@/engine/types';
import type { LogEntry } from '@/db/repo';

/** Months shown in the spend chart, ending with the current month. */
export const SPEND_MONTHS = 6;

export type MonthSpend = { key: string; month: number; cents: number };

const monthKey = (d: ISODate) => d.slice(0, 7);

/** First day of the chart window (e.g. July 1 when today is in December). */
export function windowStart(today: ISODate, months = SPEND_MONTHS): ISODate {
  return addMonths(toISO(year(today), month(today), 1), -(months - 1));
}

/** Spend per month over the window, plus the total and how many jobs were logged in it. */
export function monthlySpend(logs: readonly LogEntry[], today: ISODate, months = SPEND_MONTHS) {
  const start = windowStart(today, months);
  const bars: MonthSpend[] = Array.from({ length: months }, (_, i) => {
    const d = addMonths(start, i);
    return { key: monthKey(d), month: month(d), cents: 0 };
  });
  const byKey = new Map(bars.map((b) => [b.key, b]));
  let count = 0;
  for (const log of logs) {
    const bar = byKey.get(monthKey(log.doneOn));
    if (!bar) continue;
    count += 1;
    bar.cents += log.costCents ?? 0;
  }
  const total = bars.reduce((sum, b) => sum + b.cents, 0);
  return { start, bars, total, count };
}

export const categoryOf = (log: LogEntry): HistoryCategory | null =>
  (log.templateId === 'generator_oil' ? 'power' : log.templateId && templatesById.get(log.templateId)?.category) || null;

/** Categories that actually appear in the log, in a stable order. */
const ORDER: readonly HistoryCategory[] = ['tires', 'roof', 'brakes', 'water', 'propane', 'power', 'hitch', 'body'];
export function categoriesIn(logs: readonly LogEntry[]): HistoryCategory[] {
  const present = new Set(logs.map(categoryOf).filter((c): c is HistoryCategory => c != null));
  return ORDER.filter((c) => present.has(c));
}
