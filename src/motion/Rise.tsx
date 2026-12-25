import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { durations, easings, RISE_DISTANCE } from './motion';

type Props = {
  /** Stagger slot: delay = index * 90 ms. */
  index?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Screen entrance: content rises 24 px and fades in (transform + opacity only). */
export function Rise({ index = 0, style, children }: Props) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      progress.value = 1;
      return;
    }
    progress.value = withDelay(
      index * durations.stagger,
      withTiming(1, { duration: durations.rise, easing: easings.rise }),
    );
  }, [index, progress, reduced]);

  const animated = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * RISE_DISTANCE }],
  }));

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
