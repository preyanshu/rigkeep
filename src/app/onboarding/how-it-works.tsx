import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Tag } from '@/components/Chip';
import { IconBubble } from '@/components/IconBubble';
import { BackButton } from '@/components/onboarding/OnboardingLayout';
import { RoadGauge } from '@/components/RoadGauge';
import { Roamy } from '@/components/Roamy';
import { Scene } from '@/components/scene/Scene';
import { useLoop, useLoopsActive } from '@/motion/motion';
import { Rise } from '@/motion/Rise';
import { useStep } from '@/onboarding/useStep';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.onboarding.how;

export default function HowItWorks() {
  useStep('how-it-works');
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const G = height - 190;
  const [demo, setDemo] = useState(0);
  const { active } = useLoopsActive();
  const pulse = useSharedValue(0);
  useLoop(pulse, active && demo === 0, () => withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.ease) }), -1, false));

  const ring = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - pulse.value),
    transform: [{ scale: 1 + 0.9 * pulse.value }],
  }));

  const tapDemo = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setDemo((d) => d + 1);
  };

  return (
    <View style={styles.screen}>
      <Scene
        time="dawn"
        height={height}
        groundY={G}
        scale={0.322}
        horizonY={G - 294}
        sun={{ cx: 306, cy: G - 85, r: 40 }}
        driving
        style={StyleSheet.absoluteFill}
      >
        <View style={[styles.gauge, { top: G - 234, left: width / 2 - 120 }]}>
          <RoadGauge key={demo} value={84} from={demo === 0 ? 78 : 72} width={240} />
        </View>
        <Roamy size={120} mood="cheer" driveIn style={{ position: 'absolute', left: width / 2 - 60, top: G - 44 }} />
      </Scene>

      <View style={[styles.header, { marginTop: insets.top + 5 }]}>
        <BackButton route="how-it-works" />
      </View>

      <View style={styles.titles}>
        <Rise index={1}>
          <Text style={type.h1} accessibilityRole="header">
            {t.title}
          </Text>
        </Rise>
        <Rise index={2}>
          <Text style={type.body}>{t.body}</Text>
        </Rise>
      </View>

      <Rise index={3} style={styles.cardWrap}>
        <Card padding={18}>
          <View style={styles.row}>
            <IconBubble icon="roof" tone="critical" size="md" />
            <View style={styles.flex}>
              <Text style={type.label}>{t.task}</Text>
              <Text style={[type.caption, styles.muted]}>{t.cadence}</Text>
            </View>
            <Tag tone="critical" label={t.due} />
          </View>
          <View>
            <Button
              label={strings.common.markDone}
              variant="dark"
              icon="check"
              compact
              onPress={tapDemo}
              accessibilityHint={t.demoHint}
              style={styles.demoBtn}
            />
            {demo === 0 && (
              <View pointerEvents="none" style={styles.tapSpot}>
                <Animated.View style={[styles.ring, ring]} />
                <View style={styles.dot} />
              </View>
            )}
          </View>
        </Card>
      </Rise>

      <Rise index={8} style={[styles.cta, { bottom: Math.max(insets.bottom, 20) }]}>
        <Button label={strings.common.continue} onPress={() => router.push('/onboarding/goals')} />
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  muted: { color: colors.muted },
  header: { height: 44, marginHorizontal: 12, flexDirection: 'row' },
  titles: { paddingHorizontal: 24, paddingTop: 16, gap: 8 },
  cardWrap: { marginHorizontal: 32, marginTop: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  demoBtn: { height: 48, borderRadius: 24 },
  tapSpot: { position: 'absolute', right: 58, top: 6, width: 36, height: 36 },
  ring: { position: 'absolute', width: 36, height: 36, borderRadius: 18, backgroundColor: colors.sun },
  dot: {
    position: 'absolute',
    left: 4,
    top: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.sun,
    borderWidth: 3,
    borderColor: colors.white,
  },
  gauge: { position: 'absolute' },
  cta: { position: 'absolute', left: 24, right: 24 },
});
