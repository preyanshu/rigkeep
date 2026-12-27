import { useEffect } from 'react';
import { Alert, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Roamy } from '@/components/Roamy';
import { Scene } from '@/components/scene/Scene';
import { durations, easings } from '@/motion/motion';
import { Rise } from '@/motion/Rise';
import { useStep } from '@/onboarding/useStep';
import { strings } from '@/strings';
import { colors, radii } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.onboarding.welcome;

export default function Welcome() {
  useStep('welcome');
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const sheetTop = height - 334;
  const G = sheetTop - 60;
  const sheetY = useSharedValue(reduced ? 0 : 334);

  useEffect(() => {
    sheetY.value = withTiming(0, { duration: reduced ? 0 : durations.sheet, easing: easings.sheet });
  }, [reduced, sheetY]);

  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: sheetY.value }] }));

  return (
    <View style={styles.screen}>
      <Scene
        time="dawn"
        height={sheetTop + 40}
        groundY={G}
        scale={0.653}
        horizonY={G - 202}
        sun={{ cx: 86, cy: G - 261, r: 52 }}
        sunRise
        driving
      >
        <Roamy size={232} driveIn style={{ position: 'absolute', left: width / 2 - 75, top: G - 114 }} />
      </Scene>

      <Animated.View style={[styles.sheet, { top: sheetTop }, sheet]}>
        <Rise index={3}>
          <Text style={[type.h1, styles.title]} accessibilityRole="header">
            {t.title}
          </Text>
        </Rise>
        <Rise index={4}>
          <Text style={[type.body, styles.body]}>{t.body}</Text>
        </Rise>
      </Animated.View>

      <Rise index={8} style={[styles.actions, { bottom: Math.max(insets.bottom, 12) - 12 }]}>
        <Button label={t.cta} onPress={() => router.push('/onboarding/how-it-works')} />
        <Button
          label={t.restore}
          variant="ghost"
          onPress={() =>
            Alert.alert(t.restoreChoose, undefined, [
              { text: t.restoreBackup, onPress: () => router.push('/backup') },
              { text: t.restorePurchase, onPress: () => Alert.alert(t.restoreTitle, t.restoreBody) },
              { text: t.restoreCancel, style: 'cancel' },
            ])
          }
        />
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.paper,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingTop: 30,
    paddingHorizontal: 24,
    gap: 10,
  },
  title: { fontSize: 38, lineHeight: 39.5, letterSpacing: 38 * -0.025 },
  body: { fontSize: 16, lineHeight: 22.7, color: colors.muted },
  actions: { position: 'absolute', left: 24, right: 24, gap: 2, paddingBottom: 22 },
});
