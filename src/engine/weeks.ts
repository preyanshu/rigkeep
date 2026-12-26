import { addDays, diffDays, weekStart, type ISODate } from './dates';
import type { StoragePeriod } from './storage';
import { completeInstance, componentMap, computeNextDue } from './schedule';
import type { WeekResult } from './streak';
import type { Component, TaskInstance, TaskTemplate } from './types';

/** A logged job as the replay needs it: when, and the task's state just before. */
export type ReplayLog = { instanceId: string; doneOn: ISODate; miles: number | null; prev: TaskInstance };

type Timeline = { template: TaskTemplate; states: { from: ISODate; state: TaskInstance }[] };

/** Each critical task's schedule over time, rebuilt from its log. */
function timelines(
  instances: readonly TaskInstance[],
  templates: ReadonlyMap<string, TaskTemplate>,
  logs: readonly ReplayLog[],
  start: ISODate,
): Timeline[] {
  const out: Timeline[] = [];
  for (const instance of instances) {
    const template = templates.get(instance.templateId);
    if (!template || template.tier !== 'critical' || instance.status !== 'active') continue;
    const mine = logs.filter((l) => l.instanceId === instance.id).sort((a, b) => diffDays(b.doneOn, a.doneOn));
    // Before its first log the task was as it was then; otherwise as it is now.
    let state = mine[0]?.prev ?? instance;
    const states = [{ from: start, state }];
    for (const log of mine) {
      state = completeInstance(template, state, { date: log.doneOn, miles: log.miles });
      states.push({ from: log.doneOn, state });
    }
    out.push({ template, states });
  }
  return out;
}

const stateOn = (t: Timeline, day: ISODate) => {
  let current = t.states[0]!.state;
  for (const s of t.states) if (diffDays(s.from, day) >= 0) current = s.state;
  return current;
};

/**
 * Whether anything critical was overdue (by date) at any point in each
 * finished week since `start`. Mileage can't be replayed, so it is left out.
 */
export function criticalWeeks(args: {
  instances: readonly TaskInstance[];
  templates: ReadonlyMap<string, TaskTemplate>;
  components: readonly Component[];
  logs: readonly ReplayLog[];
  start: ISODate;
  today: ISODate;
  storage?: readonly StoragePeriod[];
}): WeekResult[] {
  const parts = componentMap(args.components);
  const lines = timelines(args.instances, args.templates, args.logs, args.start);
  const results: WeekResult[] = [];
  const thisWeek = weekStart(args.today);
  for (let week = weekStart(args.start); diffDays(week, thisWeek) > 0; week = addDays(week, 7)) {
    let overdue = false;
    for (let i = 0; i < 7 && !overdue; i++) {
      const day = addDays(week, i);
      if (diffDays(args.start, day) < 0) continue;
      overdue = lines.some((line) => {
        const due = computeNextDue(line.template, stateOn(line, day), { parts, today: day, storage: args.storage });
        return !due.inactive && !due.awaitingDate && due.date != null && diffDays(due.date, day) > 0;
      });
    }
    results.push({ week, criticalOverdue: overdue });
  }
  return results;
}
