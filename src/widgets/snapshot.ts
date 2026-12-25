import type { ComponentProps } from 'react';
import type { Image } from '@expo/ui/swift-ui';
import { addDays, type ISODate } from '@/engine/dates';
import { evaluateRig, type EvaluateInput, type EvaluatedTask } from '@/engine/evaluate';
import type { IconName } from '@/components/Icon';
import { dueTag } from '@/format';
import { strings } from '@/strings';
import { tireAge } from '@/engine/tire';
import { tierColors, type Tier } from '@/theme/tokens';

/** Days of timeline pushed to widgets, so day rollovers work without the app. */
export const TIMELINE_DAYS = 14;

type SFName = NonNullable<ComponentProps<typeof Image>['systemName']>;

/** SF Symbol stand-ins for the app's stroke icons (widgets can't render SVG). */
const SF: Partial<Record<IconName, SFName>> = {
  roof: 'house',
  tire: 'circle.circle',
  battery: 'battery.100',
  propane: 'flame',
  water: 'drop',
  snow: 'snowflake',
  bearing: 'gearshape',
  rig: 'car.side',
  note: 'doc.text',
  bell: 'bell',
};

export type WidgetJob = {
  title: string;
  /** "12 days late", "In 9 days", "Add date". */
  line: string;
  symbol: SFName;
  bg: string;
  fg: string;
  late: boolean;
  /** Deep link that opens this job (Log sheet, or its date question). */
  url: string;
};

/** Everything a widget shows; plain values only (widgets run in an isolated runtime). */
export type WidgetProps = {
  state: 'setup' | 'ready';
  rigName: string;
  health: number;
  tripReady: boolean;
  next: WidgetJob | null;
  upcoming: WidgetJob[];
  overdueDays: number;
  tireLine: string | null;
  /** "78% · Roof seal, 12 days late" for the inline Lock Screen widget. */
  inline: string;
  url: string;
  /** Display text (widget code can't import the strings file). */
  labels: { rigHealth: string; tripReady: string; caughtUp: string; nextUp: string; setupTitle: string; setupBody: string };
};

const LABELS: WidgetProps['labels'] = {
  rigHealth: strings.widgets.rigHealth,
  tripReady: strings.widgets.tripReady,
  caughtUp: strings.widgets.caughtUp,
  nextUp: strings.widgets.nextUp,
  setupTitle: strings.widgets.setupTitle,
  setupBody: strings.widgets.setupBody,
};

export const HOME_URL = 'rigkeep:///home';
const jobUrl = (instanceId: string) => `rigkeep:///home?log=${encodeURIComponent(instanceId)}`;

/** Empty widget before setup is finished. */
export const SETUP_PROPS: WidgetProps = {
  state: 'setup',
  rigName: '',
  health: 0,
  tripReady: false,
  next: null,
  upcoming: [],
  overdueDays: 0,
  tireLine: null,
  inline: strings.widgets.setupInline,
  url: 'rigkeep:///',
  labels: LABELS,
};

const shortTitle = (t: EvaluatedTask) => strings.widgets.short[t.template.id] ?? t.template.title;

function widgetLine(t: EvaluatedTask): string {
  if (t.due.awaitingDate) return strings.due.addDate;
  const tag = dueTag(t);
  if (t.status.state === 'overdue') return tag;
  if (tag === strings.due.dueNow) return strings.widgets.today;
  if (tag === strings.due.tomorrow) return tag;
  return strings.widgets.inTag(tag);
}

function job(t: EvaluatedTask): WidgetJob {
  const tone: Tier = t.template.tier;
  return {
    title: shortTitle(t),
    line: widgetLine(t),
    symbol: SF[t.template.icon] ?? 'wrench.and.screwdriver',
    bg: tierColors[tone].bg,
    fg: tierColors[tone].fg,
    late: t.status.state === 'overdue',
    url: jobUrl(t.instance.id),
  };
}

/** The widget's view of the rig on one day. */
export function widgetSnapshot(input: EvaluateInput, day: ISODate): WidgetProps {
  const ev = evaluateRig({ ...input, today: day });
  const [first, ...rest] = ev.queue;
  const health = Math.round(ev.health);
  const next = first ? job(first) : null;
  const tires = input.components.find((c) => c.kind === 'tires');
  const age = tires?.date ? tireAge(tires.date, day, tires.dateIsEstimate) : null;
  return {
    state: 'ready',
    rigName: input.rig.name,
    health,
    tripReady: ev.tripReady,
    next,
    upcoming: [first, ...rest].filter((t): t is EvaluatedTask => t != null).slice(0, 3).map(job),
    overdueDays: first?.status.daysOverdue ?? 0,
    tireLine: age ? strings.rig.age(age.years, age.months) : null,
    inline: next ? strings.widgets.inline(health, next.title, next.line) : strings.widgets.inlineCaughtUp(health),
    url: HOME_URL,
    labels: LABELS,
  };
}

/** One entry per day from today, so the widget rolls over without the app. */
export function widgetTimeline(input: EvaluateInput | null, today: ISODate): { date: ISODate; props: WidgetProps }[] {
  if (!input) return [{ date: today, props: SETUP_PROPS }];
  return Array.from({ length: TIMELINE_DAYS }, (_, i) => {
    const day = addDays(today, i);
    return { date: day, props: widgetSnapshot(input, day) };
  });
}
