import { addDays, addMonths, diffDays, type ISODate } from '@/engine/dates';

export type GeneratorKind = 'onboard' | 'portable';

export type Generator = {
  id: string;
  rigId: string;
  kind: GeneratorKind;
  /** Hour meter reading, as last entered. */
  hours: number;
  hoursUpdatedOn: ISODate;
  oilEveryHours: number;
  oilEveryMonths: number;
  /** Null until the first oil change is logged (a new generator's break-in change comes first). */
  lastOilHours: number | null;
  lastOilOn: ISODate | null;
  exerciseMonthly: boolean;
  lastExerciseOn: ISODate | null;
};

/**
 * Starting points only, editable per generator: onboard units (Onan-style)
 * every 150 hours or yearly; portable inverters sooner. The first change
 * comes after 20 hours of break-in.
 */
export const GENERATOR_DEFAULTS: Record<GeneratorKind, { oilEveryHours: number; oilEveryMonths: number; exerciseMonthly: boolean }> = {
  onboard: { oilEveryHours: 150, oilEveryMonths: 12, exerciseMonthly: true },
  portable: { oilEveryHours: 50, oilEveryMonths: 6, exerciseMonthly: false },
};
export const BREAK_IN_HOURS = 20;
/** Run it under load about once a month to keep fuel and seals healthy. */
export const EXERCISE_DAYS = 30;
const SOON_DAYS = 14;

export type DueState = 'ok' | 'soon' | 'due';

export type OilDue = {
  /** Meter reading the next change is due at. */
  atHours: number;
  hoursLeft: number;
  /** Date it's due by (time-based limit), when the last change is known. */
  byDate: ISODate | null;
  daysLeft: number | null;
  breakIn: boolean;
  state: DueState;
};

export function oilDue(g: Generator, today: ISODate): OilDue {
  const breakIn = g.lastOilHours == null;
  const atHours = breakIn ? BREAK_IN_HOURS : (g.lastOilHours as number) + g.oilEveryHours;
  const hoursLeft = atHours - g.hours;
  const byDate = g.lastOilOn ? addMonths(g.lastOilOn, g.oilEveryMonths) : null;
  const daysLeft = byDate ? diffDays(today, byDate) : null;
  const soonHours = Math.max(5, Math.round((breakIn ? BREAK_IN_HOURS : g.oilEveryHours) * 0.1));
  const state: DueState =
    hoursLeft <= 0 || (daysLeft != null && daysLeft <= 0)
      ? 'due'
      : hoursLeft <= soonHours || (daysLeft != null && daysLeft <= SOON_DAYS)
        ? 'soon'
        : 'ok';
  return { atHours, hoursLeft, byDate, daysLeft, breakIn, state };
}

export type ExerciseDue = { dueOn: ISODate; daysLeft: number; state: DueState };

/** Monthly run under load, counted from the last run (or the last meter update). */
export function exerciseDue(g: Generator, today: ISODate): ExerciseDue | null {
  if (!g.exerciseMonthly) return null;
  const dueOn = addDays(g.lastExerciseOn ?? g.hoursUpdatedOn, EXERCISE_DAYS);
  const daysLeft = diffDays(today, dueOn);
  return { dueOn, daysLeft, state: daysLeft <= 0 ? 'due' : daysLeft <= 3 ? 'soon' : 'ok' };
}

/** The most pressing state, for the part tile. */
export function generatorState(g: Generator, today: ISODate): DueState {
  const order: DueState[] = ['due', 'soon', 'ok'];
  const states = [oilDue(g, today).state, exerciseDue(g, today)?.state ?? 'ok'];
  return order.find((s) => states.includes(s)) ?? 'ok';
}
