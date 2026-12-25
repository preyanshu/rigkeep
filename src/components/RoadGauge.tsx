import { useEffect } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { durations, easings, useLoop, useLoopsActive, yoyo } from '@/motion/motion';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fontScale, type } from '@/theme/typography';

/** Base artwork: 262 x 159, arc center (131,145), radius 117, 24 pt road. */
const W = 262;
const H = 159;
const CX = 131;
const CY = 145;
const R = 117;
const STROKE = 24;
const ARC = `M${CX - R} ${CY}A${R} ${R} 0 0 1 ${CX + R} ${CY}`;
/** Half-extent of the rotating mask; must exceed R + STROKE / 2. */
const MASK = 140;
/** Offset from the gauge top to the value text, as on Home. */
const VALUE_TOP = 71;
/**
 * The finish flag stands just past the outer edge of the road's end, so the
 * marker reaches it at 100% without ever covering it on the way.
 */
const FLAG_X = CX + R + STROKE / 2 + 8;
const FLAG_BASE = CY;
const FLAG_TOP = FLAG_BASE - 34;

type Props = {
  /** Rig Health 0-100. */
  value: number;
  /** Start the fill here and travel to `value` (defaults to 0 on mount). */
  from?: number;
  /** Rendered width; height follows 262:159. */
  width?: number;
  showValue?: boolean;
  tone?: 'ink' | 'cream';
  style?: StyleProp<ViewStyle>;
};

export function RoadGauge({ value, from, width = W, showValue = true, tone = 'ink', style }: Props) {
  const s = width / W;
  const clamped = Math.max(0, Math.min(100, value));
  const reduced = useReducedMotion();
  const { active } = useLoopsActive();

  const progress = useSharedValue(reduced ? clamped : (from ?? 0));
  const sway = useSharedValue(0);
  const pop = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      progress.value = clamped;
      return;
    }
    progress.value = withDelay(
      300,
      withTiming(clamped, { duration: durations.gauge, easing: easings.gauge }),
    );
  }, [clamped, progress, reduced]);

  useEffect(() => {
    pop.value = reduced ? 1 : withDelay(540, withTiming(1, { duration: 550, easing: easings.rise }));
  }, [pop, reduced]);

  useLoop(sway, active, () => yoyo(durations.sway));

  // Sweep angle in degrees, clockwise from the left end.
  const outer = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 1.8}deg` }] }));
  const inner = useAnimatedStyle(() => ({ transform: [{ rotate: `${-progress.value * 1.8}deg` }] }));
  const knob = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 1.8}deg` }] }));
  const startCap = useAnimatedStyle(() => ({ opacity: progress.value > 0.2 ? 1 : 0 }));
  const flag = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.value * 9}deg` }] }));
  const valueStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.value * 1.4),
    transform: [{ scale: 0.5 + 0.5 * pop.value + 0.07 * Math.sin(pop.value * Math.PI) }],
  }));

  const textColor = tone === 'cream' ? colors.cream : colors.ink;

  return (
    <View
      style={[{ width: W * s, height: H * s }, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={strings.gauge.a11yLabel(Math.round(clamped))}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped), text: strings.gauge.a11yValue(Math.round(clamped)) }}
    >
      <View style={[styles.base, { transform: [{ scale: s }] }]}>
        <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
          <Path d={ARC} fill="none" stroke="rgba(16,37,31,0.82)" strokeWidth={STROKE} strokeLinecap="round" />
          <Path d={ARC} fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={2.2} strokeDasharray={[12, 11]} />
        </Svg>

        <Animated.View style={[StyleSheet.absoluteFill, startCap]}>
          <Svg width={W} height={H}>
            <Circle cx={CX - R} cy={CY} r={STROKE / 2} fill={colors.sun} />
          </Svg>
        </Animated.View>

        <Animated.View style={[styles.mask, outer]}>
          <Animated.View style={[styles.maskInner, inner]}>
            <Svg width={W} height={H}>
              <Path d={ARC} fill="none" stroke={colors.sun} strokeWidth={STROKE} strokeLinecap="butt" />
            </Svg>
          </Animated.View>
        </Animated.View>

        <Animated.View style={[styles.flag, flag]}>
          <Svg width={24} height={40} viewBox={`${FLAG_X - 2} ${FLAG_TOP - 2} 24 40`}>
            <Path d={`M${FLAG_X} ${FLAG_BASE}V${FLAG_TOP}`} stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
            <Path d={`M${FLAG_X} ${FLAG_TOP}h17l-5 6 5 6h-17Z`} fill={colors.coral} />
          </Svg>
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, styles.knob, knob]}>
          <Svg width={W} height={H}>
            <Circle cx={CX - R} cy={CY} r={17.3} fill={colors.white} />
            <Circle cx={CX - R} cy={CY} r={8.2} fill={colors.coral} />
          </Svg>
        </Animated.View>

        {showValue && (
          <View style={styles.valueWrap} pointerEvents="none">
            <Animated.Text style={[type.gaugeValue, { color: textColor }, valueStyle]} maxFontSizeMultiplier={fontScale.display}>
              {Math.round(clamped)}%
            </Animated.Text>
            <Text style={[type.captionStrong, { color: textColor }]} maxFontSizeMultiplier={fontScale.tag}>
              {strings.gauge.label}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    width: W,
    height: H,
    transformOrigin: [0, 0, 0],
  },
  mask: {
    position: 'absolute',
    left: CX - MASK,
    top: CY,
    width: MASK * 2,
    height: MASK,
    overflow: 'hidden',
    transformOrigin: [MASK, 0, 0],
  },
  maskInner: {
    position: 'absolute',
    left: MASK - CX,
    top: -CY,
    width: W,
    height: H,
    transformOrigin: [CX, CY, 0],
  },
  knob: { transformOrigin: [CX, CY, 0] },
  flag: {
    position: 'absolute',
    left: FLAG_X - 2,
    top: FLAG_TOP - 2,
    width: 24,
    height: 40,
    transformOrigin: [2, 36, 0],
  },
  valueWrap: {
    position: 'absolute',
    left: -40,
    right: -40,
    top: VALUE_TOP,
    alignItems: 'center',
    gap: 2,
  },
});
