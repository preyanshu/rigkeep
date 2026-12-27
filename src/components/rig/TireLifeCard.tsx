import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { todayISO } from '@/engine/dates';
import { TIRE_INSPECT_FROM_YEARS, TIRE_REPLACE_AT_YEARS, tireAge } from '@/engine/tire';
import type { Component } from '@/engine/types';
import { monthYear } from '@/format';
import { easings } from '@/motion/motion';
import { strings } from '@/strings';
import { colors, radii, shadows } from '@/theme/tokens';
import { type } from '@/theme/typography';

const s = strings.rig;

/** Tire life bar: age against 7 years, with the year-5 mark. Tap to change the date. */
export function TireLifeCard({ tires, oldest, onPress }: { tires: Component | undefined; oldest?: string | null; onPress: () => void }) {
  const reduced = useReducedMotion();
  const age = tires?.date ? tireAge(tires.date, todayISO(), tires.dateIsEstimate) : null;
  const fill = useSharedValue(reduced ? (age?.lifeFraction ?? 0) : 0);

  useEffect(() => {
    const target = age?.lifeFraction ?? 0;
    fill.value = reduced ? target : withDelay(400, withTiming(target, { duration: 1100, easing: easings.gauge }));
  }, [age?.lifeFraction, fill, reduced]);

  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));

  const right = !tires?.date
    ? s.addTireDate
    : tires.dateCode
      ? s.dateCode(tires.dateCode)
      : s.installed(monthYear(tires.date));
  const ageText = age ? s.age(age.years, age.months) : '';
  const note = age ? s.tireNote[age.stage] : '';
  const where = oldest ? strings.tires.oldest(oldest) : null;

  return (
    <Pressable
      onPress={onPress}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={age ? `${s.tireA11y(ageText, note)}${where ? ` ${where}.` : ''}` : `${s.tireLife}. ${s.addTireDate}`}
    >
      <View style={styles.row}>
        <Text style={type.label}>{s.tireLife}</Text>
        <Text style={[type.captionStrong, styles.muted]}>{right}</Text>
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, bar]} />
        <View style={[styles.mark, { left: `${(TIRE_INSPECT_FROM_YEARS / TIRE_REPLACE_AT_YEARS) * 100}%` }]} />
      </View>
      {age && (
        <View style={styles.row}>
          <Text style={type.caption}>{ageText}</Text>
          <Text style={type.caption}>{note}</Text>
        </View>
      )}
      {where && <Text style={[type.caption, styles.muted]}>{where}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    boxShadow: shadows.card,
    paddingVertical: 14,
    paddingHorizontal: 18,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  muted: { color: colors.muted },
  track: { height: 16, borderRadius: 8, backgroundColor: colors.closeFill, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, right: 0, borderRadius: 8, backgroundColor: colors.pineDeep, transformOrigin: [0, 0, 0] },
  mark: { position: 'absolute', top: 0, width: 3, height: 16, backgroundColor: colors.coral },
});
