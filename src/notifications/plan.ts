import { addDays, addYears, dayNumber, diffDays, month, type ISODate } from '@/engine/dates';
import { evaluateRig, type EvaluateInput } from '@/engine/evaluate';
import { currentStorage } from '@/engine/storage';
import { strings } from '@/strings';
import { registerBy, reportBy, type WarrantyInput } from '@/warranty/warranty';
import { renewalReminderDays, type Doc } from '@/binder/binder';
import { exerciseDue, oilDue, type Generator } from '@/rig/generator';

/** Days ahead we keep scheduled (iOS allows 64 pending; we stay far below). */
export const PLAN_DAYS = 14;
/** Quiet hours: nothing from 21:00 to 08:00. */
export const EARLIEST_MINUTES = 8 * 60;
export const LATEST_MINUTES = 21 * 60 - 30;
/** Trip-season prompts run in these months (April to October). */
const TRIP_MONTHS = new Set([4, 5, 6, 7, 8, 9, 10]);
const TRIP_WEEKDAY = 5; // Friday
/** Tire heads-up this many days before each tire birthday. */
const TIRE_LEAD_DAYS = 30;
/** Jobs due within this many days go in the summary. */
const SUMMARY_HORIZON = 7;
/** The trial reminder goes out this many days before the trial ends (Day 5 of 7). */
const TRIAL_LEAD_DAYS = 2;

export type NotifyPrefs = {
  enabled: boolean;
  /** "HH:MM", 24-hour. */
  dailyTime: string;
  tripPrompts: boolean;
  tireMilestones: boolean;
};

export type NotifyData =
  | { kind: 'jobs'; instanceIds: string[] }
  | { kind: 'trip' }
  | { kind: 'tire' }
  | { kind: 'trial' }
  | { kind: 'backup' }
  | { kind: 'warranty' }
  | { kind: 'binder' }
  | { kind: 'generator' };

export type PlannedNotification = {
  /** Stable identifier: the same plan always produces the same ids (no duplicates). */
  id: string;
  date: ISODate;
  hour: number;
  minute: number;
  title: string;
  body: string;
  category: 'jobs' | 'trip' | 'tire' | 'trial' | 'backup' | 'warranty' | 'binder' | 'generator';
  data: NotifyData;
};

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 9) * 60 + (m ?? 0);
};

/** Keeps the daily time inside 08:00 to 20:30, in 30-minute steps. */
export function clampDailyTime(hhmm: string): string {
  const raw = toMinutes(hhmm);
  const stepped = Math.round(raw / 30) * 30;
  const m = Math.max(EARLIEST_MINUTES, Math.min(LATEST_MINUTES, stepped));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

const weekday = (d: ISODate) => (((dayNumber(d) % 7) + 7 + 4) % 7); // 1970-01-01 was a Thursday (4)

/**
 * Everything to schedule for the next 14 days. Pure: the caller cancels what
 * it scheduled before and schedules exactly this list.
 */
export function planNotifications(args: {
  input: EvaluateInput;
  prefs: NotifyPrefs;
  /** Job snoozed until (exclusive) this day. */
  snoozed: Readonly<Record<string, ISODate>>;
  today: ISODate;
  /** Minutes since local midnight right now. */
  nowMinutes: number;
  /** Pro: reminders by mileage too. Free reminders go by date only. */
  mileageReminders?: boolean;
  /** Last day of a free trial: the paywall promises a Day 5 reminder. */
  trialEndsOn?: ISODate | null;
  /** Day a backup becomes due (one nudge, on that day or the next open slot). */
  backupDueOn?: ISODate | null;
  /** Purchase, coverage and issues: registration, reporting and coverage-ending heads-ups. */
  warranty?: WarrantyInput | null;
  /** Papers with renewal dates: registration, insurance, roadside, inspections. */
  docs?: readonly Doc[] | null;
  /** Optional generator: oil change by date, and the monthly run. */
  generator?: Generator | null;
}): PlannedNotification[] {
  const { input, prefs, snoozed, today, nowMinutes, mileageReminders = true, trialEndsOn = null, backupDueOn = null, warranty = null, docs = null, generator = null } = args;
  if (!prefs.enabled) return [];
  const time = clampDailyTime(prefs.dailyTime);
  const at = toMinutes(time);
  const hour = Math.floor(at / 60);
  const minute = at % 60;
  const plan: PlannedNotification[] = [];
  const n = strings.notify;

  for (let i = 0; i < PLAN_DAYS; i++) {
    const day = addDays(today, i);
    if (i === 0 && nowMinutes >= at) continue;

    // Daily summary: late jobs and jobs due within a week, as of that day.
    const jobs = evaluateRig({ ...input, today: day }).queue.filter((t) => {
      if (t.due.awaitingDate) return false;
      const until = snoozed[t.instance.id];
      if (until && diffDays(day, until) > 0) return false;
      // Free: date-based only. A job counts if its date is late or within the week.
      if (!mileageReminders) return t.status.daysUntil != null && t.status.daysUntil <= SUMMARY_HORIZON;
      return t.status.state === 'overdue' || (t.status.daysUntil != null && t.status.daysUntil <= SUMMARY_HORIZON);
    });
    if (jobs.length > 0) {
      plan.push({
        id: `jobs-${day}`,
        date: day,
        hour,
        minute,
        title: strings.reminders.weekTitle(jobs.length),
        body: strings.reminders.weekBody(jobs.slice(0, 3).map((j) => j.template.title)),
        category: 'jobs',
        data: { kind: 'jobs', instanceIds: jobs.map((j) => j.instance.id) },
      });
    }

    // Trip-season prompt on Fridays.
    // No trip prompts while the rig is in storage.
    const stored = currentStorage(input.storage ?? [], day) != null;
    if (prefs.tripPrompts && !stored && TRIP_MONTHS.has(month(day)) && weekday(day) === TRIP_WEEKDAY) {
      plan.push({ id: `trip-${day}`, date: day, hour, minute, title: n.tripTitle, body: n.tripBody, category: 'trip', data: { kind: 'trip' } });
    }
  }

  // Tire-age heads-up before each birthday.
  const tires = input.components.find((c) => c.kind === 'tires');
  if (prefs.tireMilestones && tires?.date) {
    for (let years = 1; years <= 10; years++) {
      const birthday = addYears(tires.date, years);
      const day = addDays(birthday, -TIRE_LEAD_DAYS);
      const offset = diffDays(today, day);
      if (offset < 0 || offset >= PLAN_DAYS || (offset === 0 && nowMinutes >= at)) continue;
      plan.push({
        id: `tire-${years}`,
        date: day,
        hour,
        minute,
        title: n.tireTitle(years, strings.dates.monthsFull[month(birthday) - 1] as string),
        body: years < 5 ? n.tireBodyEarly : years < 7 ? n.tireBodyInspect : n.tireBodyReplace,
        category: 'tire',
        data: { kind: 'tire' },
      });
    }
  }

  // Day 5 of 7: remind that the trial ends in two days.
  if (trialEndsOn) {
    const day = addDays(trialEndsOn, -TRIAL_LEAD_DAYS);
    const offset = diffDays(today, day);
    if (offset >= 0 && offset < PLAN_DAYS && !(offset === 0 && nowMinutes >= at)) {
      plan.push({
        id: `trial-${trialEndsOn}`,
        date: day,
        hour,
        minute,
        title: n.trialTitle,
        body: n.trialBody(strings.dates.monthsFull[month(trialEndsOn) - 1] as string, Number(trialEndsOn.slice(8, 10))),
        category: 'trial',
        data: { kind: 'trial' },
      });
    }
  }

  // One backup nudge: on the due day, or the first slot left if that has passed.
  if (backupDueOn) {
    let day = diffDays(today, backupDueOn) > 0 ? backupDueOn : today;
    if (day === today && nowMinutes >= at) day = addDays(today, 1);
    if (diffDays(today, day) < PLAN_DAYS) {
      plan.push({ id: 'backup', date: day, hour, minute, title: strings.backup.notifyTitle, body: strings.backup.notifyBody, category: 'backup', data: { kind: 'backup' } });
    }
  }

  if (warranty) {
    const w = strings.warranty.notify;
    const fmt = (d: ISODate) => `${strings.dates.monthsFull[month(d) - 1] as string} ${Number(d.slice(8, 10))}`;
    const on = (day: ISODate, id: string, title: string, body: string) => {
      const offset = diffDays(today, day);
      if (offset < 0 || offset >= PLAN_DAYS || (offset === 0 && nowMinutes >= at)) return;
      plan.push({ id, date: day, hour, minute, title, body, category: 'warranty', data: { kind: 'warranty' } });
    };
    const reg = registerBy(warranty.purchase);
    if (reg) {
      on(addDays(reg, -7), `warranty-register-7-${reg}`, w.registerTitle(fmt(reg)), w.registerBody);
      on(reg, `warranty-register-0-${reg}`, w.registerTitle(fmt(reg)), w.registerBody);
    }
    for (const issue of warranty.issues) {
      const by = reportBy(issue);
      if (!by) continue;
      on(addDays(by, -6), `warranty-report-6-${issue.id}`, w.reportTitle(issue.title), w.reportBody(fmt(by)));
      on(by, `warranty-report-0-${issue.id}`, w.reportTitle(issue.title), w.reportBody(fmt(by)));
    }
    for (const c of warranty.coverages) {
      on(addDays(c.endsOn, -30), `warranty-ending-${c.id}-${c.endsOn}`, w.endingTitle(c.title), w.endingBody);
    }
  }

  for (const d of docs ?? []) {
    for (const day of renewalReminderDays(d)) {
      const offset = diffDays(today, day);
      if (offset < 0 || offset >= PLAN_DAYS || (offset === 0 && nowMinutes >= at)) continue;
      plan.push({
        id: `binder-${d.id}-${day}`,
        date: day,
        hour,
        minute,
        title: strings.binder.notify.soonTitle(d.title, diffDays(day, d.expiresOn as string)),
        body: strings.binder.notify.soonBody,
        category: 'binder',
        data: { kind: 'binder' },
      });
    }
  }

  if (generator) {
    const g = strings.generator;
    const slot = (day: ISODate) => {
      // Already past: the first slot left (today if before the summary time, else tomorrow).
      let d = diffDays(today, day) > 0 ? day : today;
      if (d === today && nowMinutes >= at) d = addDays(today, 1);
      return diffDays(today, d) < PLAN_DAYS ? d : null;
    };
    const oil = oilDue(generator, today);
    const oilDay = oil.byDate ? slot(oil.byDate) : null;
    if (oilDay) {
      plan.push({ id: `generator-oil-${oil.byDate}`, date: oilDay, hour, minute, title: g.notifyOil, body: g.notifyOilBody, category: 'generator', data: { kind: 'generator' } });
    }
    const run = exerciseDue(generator, today);
    const runDay = run ? slot(run.dueOn) : null;
    if (run && runDay) {
      plan.push({ id: `generator-run-${run.dueOn}`, date: runDay, hour, minute, title: g.notifyRun, body: g.notifyRunBody, category: 'generator', data: { kind: 'generator' } });
    }
  }

  return plan;
}
