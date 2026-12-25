import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Roamy } from '@/components/Roamy';
import { Scene } from '@/components/scene/Scene';
import { monthYear } from '@/format';
import { easings } from '@/motion/motion';
import { Rise } from '@/motion/Rise';
import { saveRigFromDraft, type BuildStep } from '@/onboarding/saveRig';
import { flushDraft, useOnboarding } from '@/onboarding/store';
import { useStep } from '@/onboarding/useStep';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.plan;
/** Never flash past: the screen stays at least this long, but never fakes progress. */
const MIN_MS = 1500;
const STEPS: (BuildStep | 'plan')[] = ['rig', 'tires', 'tasks', 'plan'];

export default function Building() {
  useStep('building');
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const draft = useOnboarding((s) => s.draft);
  const update = useOnboarding((s) => s.update);
  const load = useRig((s) => s.load);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const bar = useSharedValue(0);
  const G = height - 230;

  const mark = useCallback((step: string) => setDone((prev) => new Set(prev).add(step)), []);

  // The bar follows finished steps (never ahead of them).
  useEffect(() => {
    bar.value = withTiming(done.size / STEPS.length, { duration: reduced ? 0 : 350, easing: easings.gauge });
  }, [bar, done.size, reduced]);

  const build = useCallback(async () => {
    setFailed(false);
    const started = Date.now();
    try {
      // A resumed setup may already have saved the rig.
      let rigId = draft.rigId;
      if (rigId) ['rig', 'tires', 'tasks'].forEach(mark);
      else rigId = await saveRigFromDraft(draft, mark);
      update({ rigId });
      await flushDraft();
      await load();
      mark('plan');
      const wait = MIN_MS - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/onboarding/plan');
    } catch {
      setFailed(true);
    }
    // Run once on entry; retry calls build again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    build();
  }, [build]);

  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: bar.value }] }));
  const tire = draft.tire;
  const lines: Record<(typeof STEPS)[number], string> = {
    rig: t.rigLine[draft.rigType](draft.modelYear),
    tires:
      tire?.kind === 'code' ? t.tiresMade(monthYear(tire.date)) : tire?.kind === 'installed' ? t.tiresInstalled(monthYear(tire.date)) : t.tiresLater,
    tasks: t.tasksLine,
    plan: t.datesLine,
  };

  return (
    <View style={styles.screen}>
      <Scene
        time="gold"
        height={height}
        groundY={G}
        scale={0.523}
        horizonY={G - 276}
        sun={{ cx: 316, cy: G - 86, r: 56 }}
        driving
        style={StyleSheet.absoluteFill}
      >
        <Roamy size={240} driveIn style={{ position: 'absolute', left: width / 2 - 120, top: G - 119 }} />
      </Scene>

      <View style={[styles.body, { paddingTop: insets.top + 65 }]}>
        <Rise index={1}>
          <Text style={[type.h1, styles.title]} accessibilityRole="header">
            {t.building}
          </Text>
        </Rise>
        <View style={styles.list} accessibilityLiveRegion="polite">
          {STEPS.map((step, i) => {
            const ok = done.has(step);
            return (
              <Rise key={step} index={3 + i * 2}>
                <View style={styles.row} accessible accessibilityLabel={lines[step]} accessibilityState={{ checked: ok }}>
                  <View style={[styles.tick, !ok && styles.tickPending]}>
                    {ok && <Icon name="check" size={19} color={colors.sun} />}
                  </View>
                  <Text style={[type.labelLarge, styles.line, !ok && styles.pending]}>{lines[step]}</Text>
                </View>
              </Rise>
            );
          })}
        </View>
      </View>

      {failed ? (
        <View style={[styles.retry, { bottom: Math.max(insets.bottom, 20) }]}>
          <Text style={[type.label, styles.error]}>{t.saveError}</Text>
          <Button label={t.retry} onPress={build} />
        </View>
      ) : (
        <View
          style={[styles.track, { bottom: Math.max(insets.bottom, 20) + 42 }]}
          accessibilityRole="progressbar"
          accessibilityLabel={t.buildingA11y}
          accessibilityValue={{ min: 0, max: STEPS.length, now: done.size }}
        >
          <Animated.View style={[styles.fill, barStyle]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { paddingHorizontal: 32 },
  title: { fontSize: 40, lineHeight: 41.6, letterSpacing: 40 * -0.025 },
  list: { marginTop: 40, gap: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  tick: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.pine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickPending: { backgroundColor: 'rgba(14,59,50,0.18)' },
  line: { fontSize: 18, lineHeight: 22.5, flex: 1 },
  pending: { color: colors.muted },
  track: {
    position: 'absolute',
    left: 32,
    right: 32,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,246,226,0.2)',
    overflow: 'hidden',
  },
  fill: { flex: 1, borderRadius: 5, backgroundColor: colors.sun, transformOrigin: [0, 0, 0] },
  retry: { position: 'absolute', left: 24, right: 24, gap: 12 },
  error: { color: colors.cream, textAlign: 'center' },
});
