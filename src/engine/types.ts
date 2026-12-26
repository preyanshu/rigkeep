import type { IconName } from '@/components/Icon';
import type { Tier } from '@/theme/tokens';
import type { ISODate } from './dates';

export type { Tier };

/** v1 rig types. Motorhomes are shown as "Soon" and never reach the engine. */
export type RigType = 'travel_trailer' | 'fifth_wheel';

/** Parts asked about lazily, one at a time, when a task needs them. */
export type ComponentKind =
  | 'tires'
  | 'electric_brakes'
  | 'water_heater'
  | 'anode_rod'
  | 'rooftop_ac'
  | 'slide_outs'
  | 'propane_tanks'
  | 'lp_detector'
  | 'smoke_co_alarm'
  | 'king_pin_hitch';

/** "unknown" = not asked yet: the task still shows (safer) and asks later. */
export type ComponentState = 'yes' | 'no' | 'unknown';

export type Component = {
  kind: ComponentKind;
  state: ComponentState;
  count?: number | null;
  /**
   * Manufacture date for tires, tanks and the LP detector; the printed
   * expiry date for smoke/CO alarms.
   */
  date?: ISODate | null;
  /** True when the date is the "installed on" fallback, not a code. */
  dateIsEstimate?: boolean;
  /** Raw four-digit tire date code (WWYY), kept for display. */
  dateCode?: string | null;
};

export type HistoryCategory = 'tires' | 'roof' | 'brakes' | 'water' | 'propane' | 'power' | 'hitch' | 'body';

export type Trigger =
  /** Every N months from the last time it was done. */
  | { type: 'calendar'; everyMonths: number }
  /** Once a year around a date (winterize in fall, de-winterize in spring). */
  | { type: 'calendar'; annual: { month: number; day: number } }
  /** Every N miles, or N months if that comes first. */
  | { type: 'mileage'; everyMiles: number; orEveryMonths?: number }
  /** Checkpoints after an event, e.g. re-torque 10, 25 and 50 miles after mounting a wheel. */
  | { type: 'event'; event: 'wheel_mounted'; atMiles: readonly number[] }
  /**
   * Counted from a component's date. Optional yearly inspections start at
   * `inspectFromYears`; replacement is due at `replaceAtYears`
   * (0 = the component date is itself the expiry date).
   */
  | {
      type: 'manufacture_date';
      component: ComponentKind;
      replaceAtYears: number;
      inspectFromYears?: number;
      inspectEveryMonths?: number;
    };

export type TaskTemplate = {
  id: string;
  title: string;
  tier: Tier;
  category: HistoryCategory;
  icon: IconName;
  trigger: Trigger;
  /** Shown only if this part is present (or not asked yet). */
  requires?: ComponentKind;
  /** Limits the task to these rig types; all types when omitted. */
  rigTypes?: readonly RigType[];
  /** Where the generic default comes from. Always ends with the owner's-manual reminder. */
  sourceNote: string;
  /** Use-based (lube, filters): its interval stops counting while the rig is in storage. */
  pausesInStorage?: true;
};

export type Rig = {
  id: string;
  name: string;
  type: RigType;
  modelYear: number;
  miles: number;
  milesUpdatedOn: ISODate;
  /** The owner's wheel manufacturer torque spec, as they typed it. Never a default. */
  lugTorqueSpec?: string | null;
};

export type InstanceStatus = 'active' | 'retired';

export type TaskInstance = {
  id: string;
  rigId: string;
  templateId: string;
  lastDoneOn: ISODate | null;
  lastDoneMiles: number | null;
  /** "Not sure" or never done: the job is due on this date (normally setup day). */
  dueAnchorOn: ISODate | null;
  /** Odometer at the event (wheel mounted) that started an event task. */
  eventAnchorMiles: number | null;
  /** How many event checkpoints are done. */
  eventStage: number;
  /** User-edited interval; null keeps the "Default (generic)" value. */
  overrideMonths: number | null;
  overrideMiles: number | null;
  status: InstanceStatus;
};

export type OdometerReading = { date: ISODate; miles: number };

export type DueKind = 'service' | 'inspect' | 'replace';

export type NextDue = {
  /** Calendar due date, if the task has one. */
  date: ISODate | null;
  /** Odometer due reading, if the task has one. */
  miles: number | null;
  /** Interval the "due soon" 10% window is measured against. */
  milesInterval: number | null;
  kind: DueKind;
  /** Nothing to do right now (event task with no event, all checkpoints done). */
  inactive: boolean;
  /** Ask the owner about this part the first time the task is shown. */
  needsAnswer: ComponentKind | null;
  /**
   * The date this task counts from is unknown, so it is held as due now
   * until the owner adds it (shown as "Add date", sorted after real due jobs).
   */
  awaitingDate: boolean;
};

export type TaskState = 'ok' | 'soon' | 'overdue' | 'inactive';

export type TaskStatus = {
  state: TaskState;
  /** 1 on time, 0.7 due soon, 0.5 -> 0 over 30 days overdue. */
  score: number;
  daysUntil: number | null;
  milesUntil: number | null;
  daysOverdue: number;
};
