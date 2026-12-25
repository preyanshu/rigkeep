import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { formatMoney } from '@/format';
import type { MonthSpend } from '@/history/spend';
import { durations, easings } from '@/motion/motion';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fonts } from '@/theme/typography';

/** Chart frame from the History design: 160 tall, bars sit on y = 132, tallest 104. */
const H = 160;
const BASE = 132;
const TALLEST = 104;
const BAR_W = 38;

/** Monthly spend bars: the biggest month in coral, the rest pine, empty months as a flat grey stub. */
export function SpendChart({ bars }: { bars: MonthSpend[] }) {
  const [width, setWidth] = useState(330);
  const max = Math.max(0, ...bars.map((b) => b.cents));
  const step = width / bars.length;
  const months = strings.dates.monthsShort;
  const spoken = bars.filter((b) => b.cents > 0).map((b) => `${strings.dates.monthsFull[b.month - 1]} ${formatMoney(b.cents)}`);

  return (
    <View
      style={{ height: H }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={strings.history.chartA11y(spoken)}
    >
      {bars.map((b, i) => {
        const cx = step * i + step / 2;
        const h = b.cents > 0 && max > 0 ? Math.max(12, (b.cents / max) * TALLEST) : 4;
        return (
          <Bar
            key={b.key}
            index={i}
            left={cx - BAR_W / 2}
            height={h}
            color={b.cents === 0 ? '#C9D6CD' : b.cents === max ? colors.coral : colors.pineDeep}
          />
        );
      })}
      <Svg width={width} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
        {bars.map((b, i) => {
          const cx = step * i + step / 2;
          return (
            <SvgText key={b.key} x={cx} y={152} textAnchor="middle" fontFamily={fonts.semibold} fontSize={13} fill={colors.muted}>
              {months[b.month - 1]}
            </SvgText>
          );
        })}
        {bars.map((b, i) => {
          if (b.cents === 0) return null;
          const cx = step * i + step / 2;
          const h = Math.max(12, (b.cents / max) * TALLEST);
          return (
            <SvgText key={`v${b.key}`} x={cx} y={BASE - h - 8} textAnchor="middle" fontFamily={fonts.bold} fontSize={13} fill={colors.ink}>
              {formatMoney(b.cents)}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}

/** One bar growing up from the baseline (transform only). */
function Bar({ index, left, height, color }: { index: number; left: number; height: number; color: string }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    p.value = reduced ? 1 : withDelay(180 + index * durations.stagger, withTiming(1, { duration: 800, easing: easings.rise }));
  }, [index, p, reduced]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: p.value }] }));
  const r = height >= 40 ? 10 : height > 4 ? 6 : 2;
  return (
    <Animated.View style={[styles.bar, { left, top: BASE - height, height, transformOrigin: 'bottom' }, style]}>
      <Svg width={BAR_W} height={height}>
        <Rect width={BAR_W} height={height} rx={r} fill={color} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', width: BAR_W },
});
