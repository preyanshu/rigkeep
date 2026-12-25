import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Roamy } from '@/components/Roamy';
import { Scene } from '@/components/scene/Scene';
import { easings } from '@/motion/motion';
import { Rise } from '@/motion/Rise';
import { useStep } from '@/onboarding/useStep';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const LOAD_MS = 2400;

export default function Splash() {
  useStep('splash');
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const k = Math.min(1, height / 844);
  const G = height - 190;
  const bar = useSharedValue(0);
  const pop = useSharedValue(reduced ? 1 : 0);

  const next = () => router.replace('/onboarding/welcome');

  useEffect(() => {
    pop.value = withTiming(1, { duration: reduced ? 0 : 550, easing: easings.rise });
    bar.value = withTiming(1, { duration: reduced ? 600 : LOAD_MS, easing: easings.gauge }, (done) => {
      if (done) scheduleOnRN(next);
    });
  }, [bar, pop, reduced]);

  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: bar.value }] }));
  const wordmark = useAnimatedStyle(() => ({
    opacity: pop.value,
    transform: [{ scale: 0.5 + 0.5 * pop.value }],
  }));

  return (
    <Pressable
      style={styles.screen}
      onPress={next}
      accessibilityRole="button"
      accessibilityLabel={strings.onboarding.splash.start}
    >
      <Scene
        time="dawn"
        height={height}
        groundY={G}
        scale={k}
        horizonY={G - 294}
        sun={{ cx: 195, cy: G - 327 * k, r: 92 * k }}
        sunRise
        driving
        style={StyleSheet.absoluteFill}
      >
        <Roamy size={220 * k} driveIn style={{ position: 'absolute', left: width / 2 - 110 * k, top: G - 106 * k }} />
      </Scene>

      <View style={styles.titles}>
        <Animated.Text style={[type.display, styles.ink, wordmark]} accessibilityRole="header">
          {strings.appName}
        </Animated.Text>
        <Rise index={5}>
          <Text style={[type.bodyStrong, styles.ink]}>{strings.tagline}</Text>
        </Rise>
      </View>

      <View style={styles.track} accessibilityLabel={strings.onboarding.splash.loading} accessibilityRole="progressbar">
        <Animated.View style={[styles.fill, barStyle]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  titles: { position: 'absolute', left: 0, right: 0, top: 128, alignItems: 'center', gap: 10 },
  ink: { color: colors.ink, textAlign: 'center' },
  track: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 56,
    width: 120,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,246,226,0.25)',
    overflow: 'hidden',
  },
  fill: { flex: 1, borderRadius: 3, backgroundColor: colors.sun, transformOrigin: [0, 0, 0] },
});
