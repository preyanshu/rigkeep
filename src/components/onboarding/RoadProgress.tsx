import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { easings } from '@/motion/motion';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { Roamy } from '../Roamy';

const WIDTH = 220;
const ROAMY = 34;

type Props = {
  step: number;
  total: number;
  /** Night screens use a sun-yellow road on a light trough. */
  tone?: 'day' | 'night';
};

/** Road progress bar with a tiny Roamy that drives from the last step to this one. */
export function RoadProgress({ step, total, tone = 'day' }: Props) {
  const reduced = useReducedMotion();
  const target = step / total;
  const p = useSharedValue(reduced ? target : Math.max(0, (step - 1) / total));

  useEffect(() => {
    p.value = reduced ? target : withTiming(target, { duration: 1100, easing: easings.gauge });
  }, [p, reduced, target]);

  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: p.value }] }));
  const car = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * WIDTH - ROAMY }] }));

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={strings.onboarding.progress(step, total)}
      accessibilityValue={{ min: 0, max: total, now: step }}
    >
      <View style={[styles.trough, { backgroundColor: tone === 'night' ? 'rgba(255,246,226,0.25)' : colors.trackTrough }]} />
      <Animated.View
        style={[styles.trough, styles.fill, { backgroundColor: tone === 'night' ? colors.sun : colors.pine }, fill]}
      />
      <Animated.View style={[styles.car, car]}>
        <Roamy size={ROAMY} still accessibilityLabel="" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: WIDTH, height: 28 },
  trough: { position: 'absolute', left: 0, right: 0, top: 18, height: 5, borderRadius: 3 },
  fill: { transformOrigin: [0, 0, 0] },
  car: { position: 'absolute', left: 0, top: -1 },
});
