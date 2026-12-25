import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Confetti } from '@/components/Confetti';
import { RoadGauge } from '@/components/RoadGauge';
import { Roamy } from '@/components/Roamy';
import { Scene } from '@/components/scene/Scene';
import { todayISO } from '@/engine/dates';
import { formatMiles, longDate } from '@/format';
import { easings, useLoop, useLoopsActive } from '@/motion/motion';
import { Rise } from '@/motion/Rise';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const t = strings.logged;

type Params = {
  logId: string;
  templateId: string;
  from: string;
  to: string;
  nextDate?: string;
  nextMiles?: string;
  inactive?: string;
};

/** Job logged: the gauge travels to the new health, confetti falls once, Undo is one tap. */
export default function JobLogged() {
  const p = useLocalSearchParams<Params>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const remindersOn = useRig((s) => s.remindersOn);
  const undo = useRig((s) => s.undo);
  const [busy, setBusy] = useState(false);
  const G = height - 210;
  const top = insets.top - 47;
  const today = todayISO();

  const { active } = useLoopsActive();
  const hop = useSharedValue(0);
  useLoop(hop, active, () =>
    withRepeat(
      withSequence(
        withTiming(1, { duration: 400, easing: easings.inOut }),
        withTiming(0, { duration: 240, easing: easings.inOut }),
        withTiming(-1, { duration: 120 }),
        withTiming(0, { duration: 120 }),
        withTiming(0, { duration: 720 }),
      ),
      -1,
    ),
  );
  const hopStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -16 * Math.max(0, hop.value) },
      { rotate: `${-4 * Math.max(0, hop.value)}deg` },
      { scaleY: 1 - 0.06 * Math.max(0, -hop.value) },
    ],
  }));

  const next =
    p.inactive === '1'
      ? t.lastOne
      : p.nextDate
        ? t.next(longDate(p.nextDate, today), remindersOn)
        : p.nextMiles
          ? t.nextMiles(formatMiles(Number(p.nextMiles)), remindersOn)
          : '';

  const onUndo = async () => {
    if (busy) return;
    setBusy(true);
    await undo(p.logId);
    router.back();
  };

  return (
    <View style={styles.screen}>
      <Scene
        time="gold"
        height={height}
        groundY={G}
        scale={0.575}
        horizonY={G - 285}
        sun={{ cx: 326, cy: G - 101, r: 44 }}
        driving
        style={StyleSheet.absoluteFill}
      >
        <View style={[styles.gauge, { top: 150 + top, left: width / 2 - 150 }]}>
          <RoadGauge value={Math.round(Number(p.to))} from={Math.round(Number(p.from))} width={300} />
        </View>
        <Animated.View style={[styles.roamy, { left: width / 2 - 110, top: G - 106, transformOrigin: '50% 100%' }, hopStyle]}>
          <Roamy size={220} mood="cheer" />
        </Animated.View>
      </Scene>
      <Confetti width={width} top={top + 20} />

      <View style={[styles.titles, { top: 356 + top }]} accessibilityLiveRegion="polite">
        <Rise index={8}>
          <Text style={[type.h1, styles.title]} accessibilityRole="header">
            {t.titles[p.templateId] ?? t.fallback}
          </Text>
        </Rise>
        {!!next && (
          <Rise index={10}>
            <Text style={[type.body, styles.next]}>{next}</Text>
          </Rise>
        )}
      </View>

      <Rise index={12} style={[styles.actions, { bottom: Math.max(insets.bottom, 12) - 12 }]}>
        <Button label={t.done} onPress={() => router.back()} />
        <Button label={t.undo} variant="ghost" ghostColor={colors.cream} onPress={onUndo} disabled={busy} />
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  gauge: { position: 'absolute' },
  roamy: { position: 'absolute' },
  titles: { position: 'absolute', left: 24, right: 24, alignItems: 'center', gap: 6 },
  title: { fontSize: 40, lineHeight: 41.6, letterSpacing: 40 * -0.025, textAlign: 'center' },
  next: { fontSize: 16, fontFamily: fonts.medium, textAlign: 'center' },
  actions: { position: 'absolute', left: 24, right: 24, paddingBottom: 22 },
});
