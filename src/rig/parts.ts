import { addYears, year } from '@/engine/dates';
import type { EvaluatedTask } from '@/engine/evaluate';
import { effectiveInterval } from '@/engine/schedule';
import { templatesById } from '@/engine/seeds';
import type { Component, ComponentKind, RigType } from '@/engine/types';
import type { IconName } from '@/components/Icon';
import { cadence, monthYear } from '@/format';
import { strings } from '@/strings';

const s = strings.rig;

export type PartSpec = {
  kind: ComponentKind;
  icon: IconName;
  /** Ask "how many?" (tanks, slide-outs, A/C units). */
  counted?: boolean;
  /** The date this part's jobs count from. */
  date?: 'made' | 'expiry' | 'tire';
  rigTypes?: readonly RigType[];
  /** The job whose interval describes this part in the list. */
  mainTask?: string;
};

/** Parts asked about lazily, in list order. */
export const PARTS: readonly PartSpec[] = [
  { kind: 'electric_brakes', icon: 'bearing', mainTask: 'brake_inspection' },
  { kind: 'water_heater', icon: 'water', mainTask: 'water_heater_flush' },
  { kind: 'anode_rod', icon: 'water', mainTask: 'anode_rod_check' },
  { kind: 'propane_tanks', icon: 'propane', counted: true, date: 'made', mainTask: 'propane_tank_replace' },
  { kind: 'lp_detector', icon: 'propane', date: 'made', mainTask: 'lp_detector_replace' },
  { kind: 'smoke_co_alarm', icon: 'bell', date: 'expiry', mainTask: 'smoke_co_alarm_replace' },
  { kind: 'rooftop_ac', icon: 'note', counted: true, mainTask: 'ac_filter' },
  { kind: 'slide_outs', icon: 'rig', counted: true, mainTask: 'slide_lube' },
  { kind: 'king_pin_hitch', icon: 'rig', rigTypes: ['fifth_wheel'], mainTask: 'king_pin_lube' },
];

export const partsFor = (type: RigType) => PARTS.filter((p) => !p.rigTypes || p.rigTypes.includes(type));

/** List row for a part: "2 propane tanks, 2019" / "Replace in 2029, default". */
export function partRow(spec: PartSpec, c: Component | undefined, tasks: readonly EvaluatedTask[]) {
  const state = c?.state ?? 'unknown';
  const name = s.parts[spec.kind] as string;
  if (state === 'unknown') return { title: name, subtitle: s.notSet };
  if (state === 'no') return { title: name, subtitle: s.notOnRig };

  const count = spec.counted && c?.count ? c.count : null;
  const task = tasks.find((t) => t.template.id === spec.mainTask);
  const edited = task ? effectiveInterval(task.template, task.instance).edited : false;
  const tag = edited ? s.edited : s.default;

  if (spec.date && c?.date) {
    const template = templatesById.get(spec.mainTask ?? '');
    const title = s.withYear(count ? s.countOf(count, spec.kind) : name, year(c.date));
    if (spec.date === 'expiry') return { title: name, subtitle: s.expires(monthYear(c.date)) };
    if (template?.trigger.type === 'manufacture_date') {
      return { title, subtitle: s.replaceIn(year(addYears(c.date, template.trigger.replaceAtYears)), tag) };
    }
    return { title, subtitle: tag };
  }
  if (spec.date) return { title: count ? s.countOf(count, spec.kind) : name, subtitle: strings.due.addDate };
  const title = count ? s.countOf(count, spec.kind) : name;
  return { title, subtitle: task ? s.cadenceTag(cadence(task.template, task.instance), tag) : s.onRig };
}

/** What needs attention now, from any system: late jobs, jobs due soon, and the one waiting date. */
export function needsAttention(queue: readonly EvaluatedTask[]): EvaluatedTask[] {
  return queue.filter((t) => t.due.awaitingDate || t.status.state === 'overdue' || t.status.state === 'soon');
}

export type PartTag = { label: string; tone: 'neutral' | 'seasonal' } | null;

/** Tile tag, shown only when the part needs attention or differs from the default. */
export function partTag(spec: PartSpec, c: Component | undefined, tasks: readonly EvaluatedTask[]): PartTag {
  const state = c?.state ?? 'unknown';
  if (state === 'unknown') return { label: s.tags.notSet, tone: 'neutral' };
  if (state === 'no') return null;
  if (spec.date && !c?.date) return { label: s.tags.addDate, tone: 'seasonal' };
  const task = tasks.find((t) => t.template.id === spec.mainTask);
  return task && effectiveInterval(task.template, task.instance).edited ? { label: s.tags.edited, tone: 'seasonal' } : null;
}
