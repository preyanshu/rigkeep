import {
  completeInstance,
  componentMap,
  computeNextDue,
  isTripReady,
  rigHealth,
  taskStatus,
} from './schedule';
import type { ISODate } from './dates';
import type { StoragePeriod } from './storage';
import type {
  Component,
  ComponentKind,
  NextDue,
  OdometerReading,
  Rig,
  TaskInstance,
  TaskStatus,
  TaskTemplate,
} from './types';

export type EvaluatedTask = {
  instance: TaskInstance;
  template: TaskTemplate;
  due: NextDue;
  status: TaskStatus;
};

export type RigEvaluation = {
  tasks: EvaluatedTask[];
  /**
   * Active, non-inactive tasks, most urgent first. Parts are asked about one
   * at a time, so only the top date question appears here; the rest stay in
   * `tasks` (and in Rig Health) until it's answered.
   */
  queue: EvaluatedTask[];
  health: number;
  tripReady: boolean;
};

const STATE_RANK = { overdue: 0, soon: 1, ok: 2, inactive: 3 } as const;
const TIER_RANK = { critical: 0, seasonal: 1, routine: 2 } as const;

/** Waiting-for-a-date jobs sit after real due jobs but before ones far off. */
const rank = (t: EvaluatedTask) => (t.due.awaitingDate ? 1.5 : STATE_RANK[t.status.state]);

/** Which missing date to ask about first: gas before alarms before tires. */
const ASK_ORDER: readonly ComponentKind[] = ['propane_tanks', 'lp_detector', 'smoke_co_alarm', 'tires'];
const askRank = (t: EvaluatedTask) => {
  const i = t.due.needsAnswer ? ASK_ORDER.indexOf(t.due.needsAnswer) : -1;
  return i === -1 ? ASK_ORDER.length : i;
};

/**
 * Most urgent first: overdue (longest first), then soonest, critical before
 * others. Jobs only waiting for a date go after every real due job.
 */
export function compareUrgency(a: EvaluatedTask, b: EvaluatedTask): number {
  const s = rank(a) - rank(b);
  if (s !== 0) return s;
  if (a.due.awaitingDate && b.due.awaitingDate) return askRank(a) - askRank(b);
  if (a.status.state === 'overdue' && a.status.daysOverdue !== b.status.daysOverdue) {
    return b.status.daysOverdue - a.status.daysOverdue;
  }
  const t = TIER_RANK[a.template.tier] - TIER_RANK[b.template.tier];
  if (a.status.state === 'overdue' && t !== 0) return t;
  const da = a.status.daysUntil ?? Number.MAX_SAFE_INTEGER;
  const db = b.status.daysUntil ?? Number.MAX_SAFE_INTEGER;
  if (da !== db) return da - db;
  return t;
}

/** Keeps the first job waiting for a date and drops the others from the queue. */
function oneQuestionAtATime(sorted: EvaluatedTask[]): EvaluatedTask[] {
  let asked = false;
  return sorted.filter((t) => {
    if (!t.due.awaitingDate) return true;
    if (asked) return false;
    asked = true;
    return true;
  });
}

export type EvaluateInput = {
  rig: Rig;
  components: readonly Component[];
  instances: readonly TaskInstance[];
  templates: ReadonlyMap<string, TaskTemplate>;
  today: ISODate;
  readings?: readonly OdometerReading[];
  /** When the rig was in storage (use-based jobs pause). */
  storage?: readonly StoragePeriod[];
};

/** Due dates, statuses, Rig Health and Trip Ready for one rig. */
export function evaluateRig(input: EvaluateInput): RigEvaluation {
  const parts = componentMap(input.components);
  const tasks: EvaluatedTask[] = [];
  for (const instance of input.instances) {
    if (instance.status !== 'active') continue;
    const template = input.templates.get(instance.templateId);
    if (!template) continue;
    const due = computeNextDue(template, instance, { parts, today: input.today, storage: input.storage });
    const status = taskStatus(due, { today: input.today, miles: input.rig.miles, readings: input.readings });
    tasks.push({ instance, template, due, status });
  }
  const scored = tasks.map((t) => ({ tier: t.template.tier, status: t.status }));
  return {
    tasks,
    queue: oneQuestionAtATime(tasks.filter((t) => t.status.state !== 'inactive').sort(compareUrgency)),
    health: rigHealth(scored),
    tripReady: isTripReady(scored),
  };
}

/**
 * The rig as it would be once this job is logged (for "72% to 78%" before
 * saving). Uses the same rules as the real save, so the numbers match.
 */
export function previewCompletion(
  input: EvaluateInput,
  instanceId: string,
  done: { date: ISODate; miles: number | null },
): RigEvaluation {
  const instances = input.instances.map((i) => {
    const t = input.templates.get(i.templateId);
    return i.id === instanceId && t ? completeInstance(t, i, done) : i;
  });
  const miles = done.miles != null && done.miles > input.rig.miles ? done.miles : input.rig.miles;
  const readings = done.miles != null ? [...(input.readings ?? []), { date: done.date, miles: done.miles }] : input.readings;
  return evaluateRig({ ...input, instances, rig: { ...input.rig, miles }, readings });
}
