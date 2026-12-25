import { addDays, diffDays, month, year, type ISODate } from '@/engine/dates';
import type { EvaluatedTask } from '@/engine/evaluate';
import { effectiveInterval } from '@/engine/schedule';
import type { TaskInstance, TaskTemplate } from '@/engine/types';
import { strings } from '@/strings';

const d = strings.dates;
const due = strings.due;

const dayOf = (iso: ISODate) => Number(iso.slice(8, 10));

/** 18420 -> "18,420" (no Intl dependency). */
export function formatMiles(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Cents -> "$130" or "$12.50". */
export function formatMoney(cents: number): string {
  const whole = Math.floor(cents / 100);
  const rest = cents % 100;
  return `$${formatMiles(whole)}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

/** "Apr 9". */
export const shortDate = (iso: ISODate) => `${d.monthsShort[month(iso) - 1]} ${dayOf(iso)}`;

/** "June 25", with the year when it isn't this year's. */
export function longDate(iso: ISODate, today: ISODate): string {
  const base = `${d.monthsFull[month(iso) - 1]} ${dayOf(iso)}`;
  return year(iso) === year(today) || diffDays(today, iso) < 300 ? base : `${base}, ${year(iso)}`;
}

/** "December 25, 2026". */
export const fullDate = (iso: ISODate) => `${d.monthsFull[month(iso) - 1]} ${dayOf(iso)}, ${year(iso)}`;

/** "March 2023". */
export const monthYear = (iso: ISODate) => `${d.monthsFull[month(iso) - 1]} ${year(iso)}`;

/** "Today, Dec 25" / "Yesterday, Dec 24" / "Dec 20". */
export function relativeDay(iso: ISODate, today: ISODate): string {
  if (iso === today) return d.today(shortDate(iso));
  if (iso === addDays(today, -1)) return d.yesterday(shortDate(iso));
  return shortDate(iso);
}

/** Interval wording for a task ("Every 6 months", "Each season"). */
export function cadence(t: TaskTemplate, i: TaskInstance): string {
  const tr = t.trigger;
  const iv = effectiveInterval(t, i);
  switch (tr.type) {
    case 'calendar':
      return 'annual' in tr && iv.months == null ? strings.cadence.annual : strings.cadence.months(iv.months ?? 12);
    case 'mileage':
      return strings.cadence.mileage(formatMiles(iv.miles ?? tr.everyMiles), iv.months);
    case 'event':
      return strings.cadence.event;
    case 'manufacture_date':
      if (tr.inspectFromYears != null) return strings.cadence.inspectFrom(tr.inspectFromYears);
      return tr.replaceAtYears === 0 ? strings.cadence.expiry : strings.cadence.replaceAt(tr.replaceAtYears);
  }
}

/** Short tag for lists: "12 days late", "Due now", "9 days", "3 weeks", "Apr 9", "In 1,200 mi". */
export function dueTag(task: EvaluatedTask): string {
  if (task.due.awaitingDate) return due.addDate;
  const s = task.status;
  if (s.state === 'overdue') {
    return s.daysUntil != null && s.daysUntil < 0
      ? due.late(-s.daysUntil)
      : due.milesOver(formatMiles(-(s.milesUntil ?? 0)));
  }
  if (s.daysUntil != null) {
    const n = s.daysUntil;
    if (n <= 0) return due.dueNow;
    if (n === 1) return due.tomorrow;
    if (n <= 13) return due.days(n);
    if (n <= 41) return due.weeks(Math.round(n / 7));
    return task.due.date ? shortDate(task.due.date) : due.dueNow;
  }
  if (s.milesUntil != null) return s.milesUntil <= 0 ? due.dueNow : due.inMiles(formatMiles(s.milesUntil));
  return due.dueNow;
}

/** Plan-screen tag: "Due now", "This month", "Next month", or the month name. */
export function planTag(task: EvaluatedTask, today: ISODate): string {
  if (task.due.awaitingDate) return due.addDate;
  const s = task.status;
  if (s.state === 'overdue') return due.overdue;
  const date = task.due.date;
  if (!date || (s.daysUntil ?? 0) <= 0) return due.dueNow;
  const monthsAhead = (year(date) - year(today)) * 12 + (month(date) - month(today));
  if (monthsAhead <= 0) return due.thisMonth;
  if (monthsAhead === 1) return due.nextMonth;
  return d.monthsFull[month(date) - 1] as string;
}

/** Home card line: bold lead ("12 days late.") plus the rest (" Last done in June."). */
export function dueLine(task: EvaluatedTask): { lead: string | null; rest: string } {
  if (task.due.awaitingDate) return { lead: null, rest: due.needsDate };
  const s = task.status;
  const lastDone = task.instance.lastDoneOn;
  if (s.state === 'overdue' && s.daysUntil != null && s.daysUntil < 0) {
    return { lead: due.lateLead(-s.daysUntil), rest: lastDone ? due.lastDoneIn(d.monthsFull[month(lastDone) - 1] as string) : '' };
  }
  if (s.state === 'overdue') return { lead: due.milesOver(formatMiles(-(s.milesUntil ?? 0))) + '.', rest: '' };
  if (s.daysUntil != null) {
    if (s.daysUntil <= 0) return { lead: null, rest: due.dueToday };
    if (s.daysUntil <= 13) return { lead: null, rest: due.dueInDays(s.daysUntil) };
    return { lead: null, rest: due.dueOn(shortDate(task.due.date as ISODate)) };
  }
  return { lead: null, rest: due.dueAtMiles(formatMiles(task.due.miles ?? 0)) };
}

/** Sheet subtitle: "Critical, 12 days late". */
export function sheetLine(task: EvaluatedTask): string {
  const tier = strings.tiers[task.template.tier];
  if (task.due.awaitingDate) return due.sheetLine(tier, due.addDate.toLowerCase());
  const s = task.status;
  if (s.state === 'overdue') return due.sheetLine(tier, dueTag(task));
  if (s.daysUntil != null) {
    return s.daysUntil <= 13
      ? due.sheetLine(tier, due.sheetSoon(Math.max(0, s.daysUntil)))
      : due.sheetLine(tier, due.sheetOk(shortDate(task.due.date as ISODate)));
  }
  return due.sheetLine(tier, dueTag(task).toLowerCase());
}
