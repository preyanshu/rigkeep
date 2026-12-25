import { create } from 'zustand';
import { getDatabase } from '@/db/database';
import { getSetting, setSetting } from '@/db/repo';
import { todayISO, type ISODate } from '@/engine/dates';
import { fetchStatus, loadOffer, purchase, restore, type PurchaseOutcome } from '@/purchases/purchases';
import { PLACEHOLDER_OFFER, type Offer } from '@/purchases/offer';

const CACHE_KEY = 'pro.cache';
/** Dev builds only: pretend Pro to try the gated features. */
export const DEV_OVERRIDE_KEY = 'pro.devOverride';

type Cached = { isPro: boolean; trialEndsOn: ISODate | null };

type State = Cached & {
  offer: Offer;
  devOverride: boolean;
  /** Reads the cached state (works offline), then refreshes from RevenueCat. */
  load: () => Promise<void>;
  buy: (plan: 'annual' | 'monthly') => Promise<PurchaseOutcome>;
  restorePurchases: () => ReturnType<typeof restore>;
  setDevOverride: (on: boolean) => Promise<void>;
};

async function save(c: Cached) {
  await setSetting(await getDatabase(), CACHE_KEY, JSON.stringify(c));
}

/** Pro state. Free = 1 rig, core loop, date reminders, widgets. Pro adds rigs, mileage reminders, PDF. */
export const usePro = create<State>((set) => ({
  isPro: false,
  trialEndsOn: null,
  offer: PLACEHOLDER_OFFER,
  devOverride: false,

  load: async () => {
    const db = await getDatabase();
    const raw = await getSetting(db, CACHE_KEY);
    const cached: Cached = raw ? (JSON.parse(raw) as Cached) : { isPro: false, trialEndsOn: null };
    const devOverride = __DEV__ && (await getSetting(db, DEV_OVERRIDE_KEY)) === '1';
    set({ ...cached, devOverride });
    const [status, offer] = await Promise.all([fetchStatus(), loadOffer()]);
    set({ offer });
    if (status) {
      const next = { isPro: status.isPro, trialEndsOn: status.trialEndsOn ? todayISO(status.trialEndsOn) : null };
      set(next);
      await save(next);
    }
  },

  buy: async (plan) => {
    const r = await purchase(plan);
    if (r.status) {
      const next = { isPro: r.status.isPro, trialEndsOn: r.status.trialEndsOn ? todayISO(r.status.trialEndsOn) : null };
      set(next);
      await save(next);
    }
    return r.outcome;
  },

  restorePurchases: async () => {
    const r = await restore();
    if (r.status) {
      const next = { isPro: r.status.isPro, trialEndsOn: r.status.trialEndsOn ? todayISO(r.status.trialEndsOn) : null };
      set(next);
      await save(next);
    }
    return r;
  },

  setDevOverride: async (on) => {
    await setSetting(await getDatabase(), DEV_OVERRIDE_KEY, on ? '1' : '0');
    set({ devOverride: on });
  },
}));

/** Whether Pro features are unlocked right now. */
export const useIsPro = () => usePro((s) => s.isPro || s.devOverride);
export const isProNow = () => {
  const s = usePro.getState();
  return s.isPro || s.devOverride;
};

/** Trial end day for the Day 5 reminder (null when not in a trial). */
export const currentTrialEnd = () => usePro.getState().trialEndsOn;
