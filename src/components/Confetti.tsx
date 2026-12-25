import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { durations, easings } from '@/motion/motion';
import { colors } from '@/theme/tokens';

/** Rest positions from the Job logged design (390-wide frame): x, y, w, h, color, delay slot. */
const PIECES: readonly [number, number, number, number, string, number][] = [
  [163, 33, 11, 13, colors.pine, 4],
  [54, 28, 7, 13, colors.white, 3],
  [38, 48, 11, 16, colors.white, 13],
  [96, 125, 7, 13, colors.coral, 5],
  [336, 123, 9, 13, colors.coral, 1],
  [166, 57, 11, 16, colors.white, 3],
  [318, 63, 11, 13, colors.coral, 2],
  [134, 80, 9, 7, colors.white, 3],
  [157, 93, 11, 13, colors.coral, 1],
  [224, 96, 9, 13, colors.pine, 7],
  [127, 59, 9, 7, colors.sun, 3],
  [244, 100, 9, 16, colors.pine, 1],
  [183, 38, 11, 7, colors.sun, 12],
  [111, 101, 11, 13, colors.white, 7],
  [190, 75, 11, 16, colors.white, 3],
  [293, 45, 9, 7, colors.sun, 11],
  [125, 55, 11, 16, colors.coral, 12],
  [177, 139, 7, 13, colors.pine, 2],
  [29, 65, 11, 7, colors.white, 1],
  [353, 61, 7, 13, colors.white, 12],
  [86, 119, 11, 13, colors.sun, 6],
  [324, 44, 9, 13, colors.coral, 5],
  [203, 96, 7, 13, colors.sun, 5],
  [30, 78, 7, 13, colors.white, 6],
  [300, 32, 9, 7, colors.pine, 5],
  [66, 27, 7, 7, colors.coral, 4],
];

/** Falls once and settles (transform + opacity only). Hidden under Reduce Motion. */
export function Confetti({ width, top = 0 }: { width: number; top?: number }) {
  const reduced = useReducedMotion();
  if (reduced) return null;
  const sx = width / 390;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top }]} accessible={false} importantForAccessibility="no-hide-descendants">
      {PIECES.map(([x, y, w, h, color, slot], i) => (
        <Piece key={i} x={x * sx} y={y} w={w} h={h} color={color} delay={slot * durations.stagger} />
      ))}
    </View>
  );
}

function Piece({ x, y, w, h, color, delay }: { x: number; y: number; w: number; h: number; color: string; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration: 1500, easing: easings.gauge }));
  }, [delay, p]);
  const style = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * -420 }, { rotate: `${(1 - p.value) * -200}deg` }],
  }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 2, backgroundColor: color }, style]} />;
}
