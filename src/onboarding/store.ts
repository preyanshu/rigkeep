import { create } from 'zustand';
import { getDatabase } from '@/db/database';
import { getSetting, setSetting } from '@/db/repo';
import { year as yearOf, todayISO, type ISODate } from '@/engine/dates';
import type { RigType } from '@/engine/types';
import { strings } from '@/strings';
import type { LastDoneAnswer } from './lastDone';
import type { OnboardingRoute } from './steps';

export type Goal = 'remember_due' | 'trips_faster' | 'resale_records' | 'learn_basics';

export type TireAnswer =
  | { kind: 'code'; code: string; date: ISODate }
  | { kind: 'installed'; date: ISODate }
  | { kind: 'skipped' };

export type { LastDoneAnswer } from './lastDone';

/** Jobs asked about on the Last done screen. */
export const LAST_DONE_TASKS = ['roof_inspection', 'wheel_bearings', 'brake_inspection'] as const;
export type LastDoneTask = (typeof LAST_DONE_TASKS)[number];

export type OnboardingDraft = {
  route: OnboardingRoute;
  /** Only reorders tips; never changes maintenance data. */
  goals: Goal[];
  rigType: RigType;
  modelYear: number;
  name: string;
  /** Once edited, the name stops following the rig type. */
  nameEdited: boolean;
  tire: TireAnswer | null;
  lastDone: Partial<Record<LastDoneTask, LastDoneAnswer>>;
  /** Set once "Build my plan" has saved the rig. */
  rigId: string | null;
};

const DRAFT_KEY = 'onboarding.draft';

export const defaultRigName = (t: RigType) => strings.onboarding.details.defaultName[t];

function initialDraft(): OnboardingDraft {
  return {
    route: 'splash',
    goals: [],
    rigType: 'travel_trailer',
    modelYear: yearOf(todayISO()) - 5,
    name: defaultRigName('travel_trailer'),
    nameEdited: false,
    tire: null,
    lastDone: {},
    rigId: null,
  };
}

type State = {
  hydrated: boolean;
  draft: OnboardingDraft;
  hydrate: () => Promise<OnboardingDraft>;
  update: (patch: Partial<OnboardingDraft>) => void;
  /** Forgets the in-memory draft (after a restore replaced the database). */
  reset: () => void;
};

let writeChain: Promise<void> = Promise.resolve();

/** Saves after every change (serialized) so closing the app never restarts setup. */
function persist(draft: OnboardingDraft) {
  writeChain = writeChain
    .then(async () => setSetting(await getDatabase(), DRAFT_KEY, JSON.stringify(draft)))
    .catch(() => undefined);
}

export const useOnboarding = create<State>((set, get) => ({
  hydrated: false,
  draft: initialDraft(),
  hydrate: async () => {
    if (get().hydrated) return get().draft;
    const raw = await getSetting(await getDatabase(), DRAFT_KEY);
    const draft = raw ? { ...initialDraft(), ...(JSON.parse(raw) as Partial<OnboardingDraft>) } : initialDraft();
    set({ hydrated: true, draft });
    return draft;
  },
  update: (patch) => {
    const draft = { ...get().draft, ...patch };
    set({ draft });
    persist(draft);
  },
  reset: () => set({ hydrated: false, draft: initialDraft() }),
}));

/** Waits for pending draft writes (before leaving onboarding). */
export const flushDraft = () => writeChain;
