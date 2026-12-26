import { addDays, addMonths, addYears, diffDays, maxDate, toISO, year, type ISODate } from './dates';
import { extendForStorage, type StoragePeriod } from './storage';
import type {
  Component,
  ComponentKind,
  NextDue,
  OdometerReading,
  Rig,
  TaskInstance,
  TaskStatus,
  TaskTemplate,
  Tier,
} from './types';

export const TIER_WEIGHT: Record<Tier, number> = { critical: 3, seasonal: 2, routine: 1 };

/** Due within this many days scores 0.7. */
export const SOON_DAYS = 14;
/** Mileage tasks are "soon" within this share of their interval. */
export const SOON_MILES_SHARE = 0.1;
/** Overdue score falls from 0.5 to 0 over this many days. */
export const OVERDUE_DECAY_DAYS = 30;
export const TRIP_READY_MIN_HEALTH = 90;

/** First due date for a job that was neither asked about nor done: spread by tier. */
const FIRST_DUE_DAYS: Record<Tier, number> = { critical: 30, seasonal: 60, routine: 90 };

export type ComponentMap = Partial<Record<ComponentKind, Component>>;

export function componentMap(components: readonly Component[]): ComponentMap {
  const map: ComponentMap = {};
  for (const c of components) map[c.kind] = c;
  return map;
}

/** Whether a template applies to this rig. Unknown parts count as present (asked later). */
export function isApplicable(t: TaskTemplate, rig: Pick<Rig, 'type'>, parts: ComponentMap): boolean {
  if (t.rigTypes && !t.rigTypes.includes(rig.type)) return false;
  if (t.requires && parts[t.requires]?.state === 'no') return false;
  return true;
}

/** Interval in effect, and whether the owner edited the generic default. */
export function effectiveInterval(t: TaskTemplate, i: Pick<TaskInstance, 'overrideMonths' | 'overrideMiles'>) {
  const tr = t.trigger;
  const defMonths =
    tr.type === 'calendar' ? ('everyMonths' in tr ? tr.everyMonths : null) : tr.type === 'mileage' ? (tr.orEveryMonths ?? null) : null;
  const defMiles = tr.type === 'mileage' ? tr.everyMiles : null;
  const months = i.overrideMonths ?? defMonths;
  const miles = i.overrideMiles ?? defMiles;
  const edited =
    (i.overrideMonths != null && i.overrideMonths !== defMonths) ||
    (i.overrideMiles != null && i.overrideMiles !== defMiles);
  return { months, miles, defaultMonths: defMonths, defaultMiles: defMiles, edited };
}

/** First due date for a brand-new instance with no history and no "last done" answer. */
export function firstDueDate(t: TaskTemplate, today: ISODate): ISODate {
  const tr = t.trigger;
  const spread = addDays(today, FIRST_DUE_DAYS[t.tier]);
  if (tr.type === 'calendar' && 'everyMonths' in tr) {
    const oneInterval = addMonths(today, tr.everyMonths);
    return diffDays(spread, oneInterval) < 0 ? oneInterval : spread;
  }
  if (tr.type === 'mileage' && tr.orEveryMonths) {
    const oneInterval = addMonths(today, tr.orEveryMonths);
    return diffDays(spread, oneInterval) < 0 ? oneInterval : spread;
  }
  return spread;
}

type NewInstance = Omit<TaskInstance, 'id'>;

export type GenerateInput = {
  rig: Rig;
  components: readonly Component[];
  templates: readonly TaskTemplate[];
  existing: readonly TaskInstance[];
  today: ISODate;
  /** Last-done answers from setup: a date, or "due now" for "Not sure" / "Before that". */
  lastDone?: Readonly<Record<string, { doneOn: ISODate } | 'due_now'>>;
};

export type GenerateResult = {
  add: NewInstance[];
  /** Instances whose part is now "No": retired, never deleted (history stays). */
  retire: string[];
  /** Retired instances whose part came back. */
  reactivate: string[];
};

/**
 * Works out which task instances a rig should have. Pure: the caller writes
 * the result. History is never deleted; inapplicable tasks are retired.
 */
export function generateTasksForRig(input: GenerateInput): GenerateResult {
  const { rig, templates, existing, today, lastDone = {} } = input;
  const parts = componentMap(input.components);
  const byTemplate = new Map(existing.map((i) => [i.templateId, i]));
  const result: GenerateResult = { add: [], retire: [], reactivate: [] };

  for (const t of templates) {
    const applies = isApplicable(t, rig, parts);
    const current = byTemplate.get(t.id);

    if (current) {
      if (!applies && current.status === 'active') result.retire.push(current.id);
      if (applies && current.status === 'retired') result.reactivate.push(current.id);
      continue;
    }
    if (!applies) continue;

    const answer = lastDone[t.id];
    const base: NewInstance = {
      rigId: rig.id,
      templateId: t.id,
      lastDoneOn: null,
      lastDoneMiles: null,
      dueAnchorOn: null,
      eventAnchorMiles: null,
      eventStage: 0,
      overrideMonths: null,
      overrideMiles: null,
      status: 'active',
    };
    if (answer === 'due_now') {
      base.dueAnchorOn = today;
    } else if (answer) {
      base.lastDoneOn = answer.doneOn;
    } else if (needsFirstDue(t)) {
      base.dueAnchorOn = firstDueDate(t, today);
    }
    result.add.push(base);
  }
  return result;
}

/** Event and date-of-manufacture tasks get their timing elsewhere; annual ones use their date. */
function needsFirstDue(t: TaskTemplate): boolean {
  const tr = t.trigger;
  return (tr.type === 'calendar' && 'everyMonths' in tr) || tr.type === 'mileage';
}

export type DueContext = {
  parts: ComponentMap;
  today: ISODate;
  /** Storage stretches: use-based jobs don't count them toward their interval. */
  storage?: readonly StoragePeriod[];
};

/** Next due date and/or odometer reading for one instance. */
export function computeNextDue(t: TaskTemplate, i: TaskInstance, ctx: DueContext): NextDue {
  const needsAnswer = t.requires && (ctx.parts[t.requires]?.state ?? 'unknown') === 'unknown' ? t.requires : null;
  const out: NextDue = {
    date: null,
    miles: null,
    milesInterval: null,
    kind: 'service',
    inactive: false,
    needsAnswer,
    awaitingDate: false,
  };
  const tr = t.trigger;
  const iv = effectiveInterval(t, i);
  const fallback = i.dueAnchorOn ?? ctx.today;

  switch (tr.type) {
    case 'calendar': {
      if ('annual' in tr && iv.months == null) {
        if (!i.lastDoneOn && i.dueAnchorOn) return { ...out, date: i.dueAnchorOn };
        // Done this season: next occurrence at least half a year later.
        const from = i.lastDoneOn ? addDays(i.lastDoneOn, 182) : ctx.today;
        return { ...out, date: nextAnnual(tr.annual.month, tr.annual.day, from) };
      }
      const months = iv.months ?? 12;
      const due = i.lastDoneOn ? addMonths(i.lastDoneOn, months) : fallback;
      if (!t.pausesInStorage || !ctx.storage?.length) return { ...out, date: due };
      const start = i.lastDoneOn ?? addMonths(fallback, -months);
      return { ...out, date: extendForStorage(start, due, ctx.storage, ctx.today) };
    }

    case 'mileage': {
      const date = iv.months == null ? null : i.lastDoneOn ? addMonths(i.lastDoneOn, iv.months) : fallback;
      const everyMiles = iv.miles ?? tr.everyMiles;
      const miles = i.lastDoneMiles != null ? i.lastDoneMiles + everyMiles : null;
      return { ...out, date: date ?? (miles == null ? fallback : null), miles, milesInterval: everyMiles };
    }

    case 'event': {
      const stage = i.eventStage;
      if (i.eventAnchorMiles == null || stage >= tr.atMiles.length) return { ...out, inactive: true };
      const at = tr.atMiles[stage] as number;
      const prev = stage > 0 ? (tr.atMiles[stage - 1] as number) : 0;
      return { ...out, miles: i.eventAnchorMiles + at, milesInterval: at - prev };
    }

    case 'manufacture_date': {
      const part = ctx.parts[tr.component];
      if (!part?.date) {
        // Date unknown: ask for it now (scan, type it, or "installed on").
        return { ...out, date: fallback, kind: 'inspect', needsAnswer: tr.component, awaitingDate: true };
      }
      let made = part.date;
      const replaceAt = addYears(made, tr.replaceAtYears);
      // A logged replacement within a year of the due date restarts the clock.
      if (tr.inspectFromYears == null && i.lastDoneOn && diffDays(addDays(replaceAt, -365), i.lastDoneOn) >= 0) {
        if (tr.replaceAtYears === 0) return { ...out, inactive: true, needsAnswer: tr.component };
        made = i.lastDoneOn;
      }
      const replaceBy = addYears(made, tr.replaceAtYears);
      if (tr.inspectFromYears != null) {
        const start = addYears(made, tr.inspectFromYears);
        const every = tr.inspectEveryMonths ?? 12;
        const nextInspect = i.lastDoneOn ? maxDate(start, addMonths(i.lastDoneOn, every)) : start;
        if (diffDays(nextInspect, replaceBy) > 0) return { ...out, date: nextInspect, kind: 'inspect' };
      }
      return { ...out, date: replaceBy, kind: 'replace' };
    }
  }
}

function nextAnnual(m: number, d: number, from: ISODate): ISODate {
  const thisYear = toISO(year(from), m, d);
  return diffDays(from, thisYear) >= 0 ? thisYear : toISO(year(from) + 1, m, d);
}

export type StatusContext = {
  today: ISODate;
  /** Current trailer odometer. */
  miles: number;
  /** Odometer history, used to date when a mileage task went overdue. */
  readings?: readonly OdometerReading[];
};

const overdueScore = (days: number) => 0.5 * (1 - Math.min(days, OVERDUE_DECAY_DAYS) / OVERDUE_DECAY_DAYS);

/** On time = 1; due within 14 days (or the last 10% of miles) = 0.7; overdue decays 0.5 -> 0 over 30 days. */
export function taskStatus(due: NextDue, ctx: StatusContext): TaskStatus {
  if (due.inactive) return { state: 'inactive', score: 1, daysUntil: null, milesUntil: null, daysOverdue: 0 };

  const parts: TaskStatus[] = [];

  if (due.date) {
    const daysUntil = diffDays(ctx.today, due.date);
    if (daysUntil > SOON_DAYS) parts.push({ state: 'ok', score: 1, daysUntil, milesUntil: null, daysOverdue: 0 });
    else if (daysUntil >= 0) parts.push({ state: 'soon', score: 0.7, daysUntil, milesUntil: null, daysOverdue: 0 });
    else parts.push({ state: 'overdue', score: overdueScore(-daysUntil), daysUntil, milesUntil: null, daysOverdue: -daysUntil });
  }

  if (due.miles != null) {
    const milesUntil = due.miles - ctx.miles;
    const window = (due.milesInterval ?? 0) * SOON_MILES_SHARE;
    if (milesUntil > window) parts.push({ state: 'ok', score: 1, daysUntil: null, milesUntil, daysOverdue: 0 });
    else if (milesUntil >= 0) parts.push({ state: 'soon', score: 0.7, daysUntil: null, milesUntil, daysOverdue: 0 });
    else {
      const crossed = firstReadingPast(due.miles, ctx.readings ?? []) ?? ctx.today;
      const days = Math.max(0, diffDays(crossed, ctx.today));
      parts.push({ state: 'overdue', score: overdueScore(days), daysUntil: null, milesUntil, daysOverdue: days });
    }
  }

  if (parts.length === 0) return { state: 'ok', score: 1, daysUntil: null, milesUntil: null, daysOverdue: 0 };

  // Whichever comes first: the worse of the date and mileage results.
  const worst = parts.reduce((a, b) => (b.score < a.score ? b : a));
  return {
    ...worst,
    daysUntil: parts.find((p) => p.daysUntil != null)?.daysUntil ?? null,
    milesUntil: parts.find((p) => p.milesUntil != null)?.milesUntil ?? null,
    daysOverdue: Math.max(...parts.map((p) => p.daysOverdue)),
  };
}

function firstReadingPast(miles: number, readings: readonly OdometerReading[]): ISODate | null {
  let first: ISODate | null = null;
  for (const r of readings) {
    if (r.miles > miles && (first === null || diffDays(r.date, first) > 0)) first = r.date;
  }
  return first;
}

export type ScoredTask = { tier: Tier; status: TaskStatus };

/** Rig Health 0-100 = sum(weight * score) / sum(weight). Inactive tasks are left out. */
export function rigHealth(tasks: readonly ScoredTask[]): number {
  let weighted = 0;
  let total = 0;
  for (const t of tasks) {
    if (t.status.state === 'inactive') continue;
    const w = TIER_WEIGHT[t.tier];
    weighted += w * t.status.score;
    total += w;
  }
  return total === 0 ? 100 : (weighted / total) * 100;
}

/** Trip Ready = no critical task overdue AND Rig Health >= 90. */
export function isTripReady(tasks: readonly ScoredTask[]): boolean {
  const criticalOverdue = tasks.some((t) => t.tier === 'critical' && t.status.state === 'overdue');
  return !criticalOverdue && rigHealth(tasks) >= TRIP_READY_MIN_HEALTH;
}

/** Instance after the job is logged done (pure; the log keeps the previous state for Undo). */
export function completeInstance(
  t: TaskTemplate,
  i: TaskInstance,
  done: { date: ISODate; miles: number | null },
): TaskInstance {
  const next: TaskInstance = { ...i, lastDoneOn: done.date, lastDoneMiles: done.miles, dueAnchorOn: null };
  if (t.trigger.type === 'event') next.eventStage = i.eventStage + 1;
  return next;
}

/** Starts an event task's checkpoints (e.g. a wheel was mounted at this odometer). */
export function startEvent(i: TaskInstance, miles: number): TaskInstance {
  return { ...i, eventAnchorMiles: miles, eventStage: 0 };
}
