import type { TimeOfDay } from '@/theme/tokens';

/** Onboarding screens in order. The paywall (Phase 9) follows reminders. */
export const ONBOARDING_ROUTES = [
  'splash',
  'welcome',
  'how-it-works',
  'goals',
  'rig-type',
  'rig-details',
  'tire-scan',
  'tire-age',
  'last-done',
  'building',
  'plan',
  'first-job',
  'reminders',
] as const;

export type OnboardingRoute = (typeof ONBOARDING_ROUTES)[number];

export const routeHref = (r: OnboardingRoute) => `/onboarding/${r}` as const;

export function previousRoute(r: OnboardingRoute): OnboardingRoute | null {
  const i = ONBOARDING_ROUTES.indexOf(r);
  return i > 0 ? (ONBOARDING_ROUTES[i - 1] as OnboardingRoute) : null;
}

/** The road progress bar covers 7 question steps. */
export const QUESTION_STEPS = 7;

type StepLook = {
  /** 1-based question step on the road bar, or null when the bar is hidden. */
  step: number | null;
  time: TimeOfDay;
  /** Roamy's left edge on a 390-wide frame (he drives further at each step). */
  roamyX: number;
};

export const stepLook: Record<OnboardingRoute, StepLook> = {
  splash: { step: null, time: 'dawn', roamyX: 85 },
  welcome: { step: null, time: 'dawn', roamyX: 120 },
  'how-it-works': { step: null, time: 'dawn', roamyX: 135 },
  goals: { step: 1, time: 'dawn', roamyX: 40 },
  'rig-type': { step: 2, time: 'day', roamyX: 75 },
  'rig-details': { step: 3, time: 'day', roamyX: 112 },
  'tire-scan': { step: 4, time: 'day', roamyX: 150 },
  'tire-age': { step: 4, time: 'gold', roamyX: 150 },
  'last-done': { step: 5, time: 'gold', roamyX: 188 },
  building: { step: null, time: 'gold', roamyX: 75 },
  plan: { step: null, time: 'dusk', roamyX: 135 },
  'first-job': { step: 6, time: 'dusk', roamyX: 214 },
  reminders: { step: 7, time: 'night', roamyX: 236 },
};
