import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Tag } from '@/components/Chip';
import { IconBubble } from '@/components/IconBubble';
import { RoadGauge } from '@/components/RoadGauge';
import { Roamy } from '@/components/Roamy';
import { Scene } from '@/components/scene/Scene';
import { todayISO } from '@/engine/dates';
import { cadence, planTag } from '@/format';
import { durations, easings } from '@/motion/motion';
import { Rise } from '@/motion/Rise';
import { useStep } from '@/onboarding/useStep';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, radii } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.plan;
const G = 366;

export default function Plan() {
  useStep('plan');
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const evaluation = useRig((s) => s.evaluation);
  const load = useRig((s) => s.load);
  const sheetY = useSharedValue(reduced ? 0 : 400);
  const top = insets.top - 47;
  const today = todayISO();

  useEffect(() => {
    if (!evaluation) load();
  }, [evaluation, load]);

  useEffect(() => {
    sheetY.value = withTiming(0, { duration: reduced ? 0 : durations.sheet, easing: easings.sheet });
  }, [reduced, sheetY]);

  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: sheetY.value }] }));
  const first = evaluation?.queue.slice(0, 3) ?? [];

  return (
    <View style={styles.screen}>
      <Scene
        time="dusk"
        height={G + top + 80}
        groundY={G + top}
        scale={0.416}
        horizonY={201 + top}
        sun={{ cx: 195, cy: 183 + top, r: 60 }}
        driving
      >
        <Rise index={1} style={[styles.titleWrap, { top: 62 + top }]}>
          <Text style={[type.h1, styles.center]} accessibilityRole="header">
            {t.ready}
          </Text>
        </Rise>
        {evaluation && (
          <View style={[styles.gauge, { top: 118 + top, left: width / 2 - 132 }]}>
            <RoadGauge value={Math.round(evaluation.health)} width={264} />
          </View>
        )}
        <Roamy size={120} mood="cheer" driveIn style={{ position: 'absolute', left: width / 2 - 60, top: G + top - 44 }} />
      </Scene>

      <Animated.View style={[styles.sheet, { top: G + top + 38 }, sheet]}>
        <ScrollView contentContainerStyle={[styles.sheetBody, { paddingBottom: Math.max(insets.bottom, 20) + 80 }]}>
          <Rise index={3}>
            <Text style={[type.title, styles.heading]} accessibilityRole="header">
              {t.firstOnList}
            </Text>
          </Rise>
          {first.map((task, i) => (
            <Rise key={task.instance.id} index={4 + i}>
              <View style={styles.row} accessible accessibilityLabel={`${task.template.title}, ${cadence(task.template, task.instance)}, ${planTag(task, today)}`}>
                <IconBubble icon={task.template.icon} tone={task.template.tier} size="md" />
                <View style={styles.flex}>
                  <Text style={type.label}>{task.template.title}</Text>
                  <Text style={[type.caption, styles.muted]}>{cadence(task.template, task.instance)}</Text>
                </View>
                <Tag tone={task.template.tier} label={planTag(task, today)} style={styles.tag} />
              </View>
            </Rise>
          ))}
          <Rise index={7}>
            <Text style={[type.caption, styles.muted]}>{t.generic}</Text>
          </Rise>
        </ScrollView>
      </Animated.View>

      <Rise index={8} style={[styles.cta, { bottom: Math.max(insets.bottom, 20) }]}>
        <Button label={t.cta} onPress={() => router.push('/onboarding/first-job')} disabled={!evaluation} />
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1, gap: 2 },
  muted: { color: colors.muted },
  center: { textAlign: 'center' },
  titleWrap: { position: 'absolute', left: 24, right: 24 },
  gauge: { position: 'absolute' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.paper,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
  },
  sheetBody: { paddingTop: 24, paddingHorizontal: 24, gap: 6 },
  heading: { marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  tag: { alignSelf: 'center' },
  cta: { position: 'absolute', left: 24, right: 24 },
});
