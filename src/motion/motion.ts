import { useEffect } from 'react';
import { useIsFocused } from 'expo-router';
import {
  cancelAnimation,
  Easing,
  useReducedMotion,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

/** Curves and durations copied from the design keyframes. */
export const easings = {
  rise: Easing.bezier(0.2, 0.8, 0.2, 1),
  driveIn: Easing.bezier(0.15, 0.75, 0.25, 1),
  sheet: Easing.bezier(0.2, 0.85, 0.2, 1),
  gauge: Easing.bezier(0.3, 0.7, 0.2, 1),
  inOut: Easing.inOut(Easing.ease),
  linear: Easing.linear,
} as const;

export const durations = {
  rise: 650,
  stagger: 90,
  driveIn: 1500,
  sheet: 700,
  gauge: 1500,
  bob: 900,
  spin: 1100,
  blink: 4200,
  sway: 2400,
  dash: 900,
} as const;

/** Rise distance for screen entrance. */
export const RISE_DISTANCE = 24;

/**
 * Whether looping animation should run: off when Reduce Motion is on or the
 * screen hosting the component is not focused.
 */
export function useLoopsActive(): { reduced: boolean; active: boolean } {
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  return { reduced, active: focused && !reduced };
}

/** Run `start` while active; cancel and reset to `rest` otherwise. */
export function useLoop(
  value: SharedValue<number>,
  active: boolean,
  start: () => number,
  rest = 0,
) {
  useEffect(() => {
    if (active) {
      value.value = start();
    } else {
      cancelAnimation(value);
      value.value = rest;
    }
    return () => cancelAnimation(value);
    // start is a stable factory per call site; re-run only on activity change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
}

/** 0 -> 1 -> 0 forever (yoyo), used for bob and sway. */
export const yoyo = (duration: number) =>
  withRepeat(
    withSequence(
      withTiming(1, { duration: duration / 2, easing: easings.inOut }),
      withTiming(0, { duration: duration / 2, easing: easings.inOut }),
    ),
    -1,
  );

/** 0 -> 1 linearly forever, restarting at 0. */
export const cycle = (duration: number) =>
  withRepeat(withTiming(1, { duration, easing: easings.linear }), -1, false);
