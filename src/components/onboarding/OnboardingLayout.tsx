import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Rise } from '@/motion/Rise';
import { previousRoute, QUESTION_STEPS, routeHref, stepLook, type OnboardingRoute } from '@/onboarding/steps';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Roamy } from '../Roamy';
import { Scene } from '../scene/Scene';
import { RoadProgress } from './RoadProgress';

/** Goes back in the stack, or to the previous setup step after a resume. */
export function goBack(route: OnboardingRoute) {
  if (router.canGoBack()) router.back();
  else {
    const prev = previousRoute(route);
    if (prev) router.replace(routeHref(prev) as Href);
  }
}

export function BackButton({ route, color = colors.ink }: { route: OnboardingRoute; color?: string }) {
  return (
    <Pressable
      onPress={() => goBack(route)}
      accessibilityRole="button"
      accessibilityLabel={strings.common.back}
      style={styles.back}
      hitSlop={4}
    >
      <Icon name="back" size={24} color={color} />
    </Pressable>
  );
}

type Props = {
  route: OnboardingRoute;
  title: string;
  subtitle?: string;
  cta: { label: string; onPress: () => void; disabled?: boolean; ghost?: boolean };
  /** Second action under the button ("Not now"). */
  secondary?: { label: string; onPress: () => void };
  /** Light text and controls for dark (night) scenes. */
  tone?: 'dark' | 'light';
  /** Previous step's Roamy x (390 frame), so he drives on from there. */
  roamyFromX?: number;
  children?: ReactNode;
};

/**
 * Question-step frame: landscape behind, back button and road progress on
 * top, title, scrollable content and a pinned primary button.
 */
export function OnboardingLayout({ route, title, subtitle, cta, secondary, tone = 'dark', roamyFromX, children }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const look = stepLook[route];
  const G = height - 150;
  const x = (look.roamyX * width) / 390;
  const from = roamyFromX == null ? -330 : ((roamyFromX - look.roamyX) * width) / 390;
  const bottom = Math.max(insets.bottom, 20);
  const ink = tone === 'light' ? colors.cream : colors.ink;
  const extra = (secondary ? 46 : 0) + (cta.ghost ? -12 : 0);

  return (
    <View style={styles.screen}>
      <Scene
        time={look.time}
        height={height}
        groundY={G}
        scale={0.322}
        horizonY={G - 312}
        sun={{ cx: 306, cy: G - 90, r: 40 }}
        driving
        style={StyleSheet.absoluteFill}
      >
        <Roamy size={120} driveIn driveFrom={from} style={[styles.abs, { left: x, top: G - 44 }]} />
      </Scene>

      <View style={[styles.header, { marginTop: insets.top + 5 }]}>
        <BackButton route={route} color={ink} />
        {look.step != null && (
          <RoadProgress step={look.step} total={QUESTION_STEPS} tone={tone === 'light' ? 'night' : 'day'} />
        )}
        <View style={styles.spacer} />
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingBottom: 56 + bottom + 24 + extra }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titles}>
          <Rise index={1}>
            <Text style={[type.h1, { color: ink }]} accessibilityRole="header">
              {title}
            </Text>
          </Rise>
          {subtitle && (
            <Rise index={2}>
              <Text style={[type.body, { color: ink }]}>{subtitle}</Text>
            </Rise>
          )}
        </View>
        {children}
      </ScrollView>

      <Rise index={8} style={[styles.cta, { bottom }]}>
        <Button
          label={cta.label}
          onPress={cta.onPress}
          disabled={cta.disabled}
          variant={cta.ghost ? 'ghost' : cta.disabled ? 'muted' : 'primary'}
          ghostColor={colors.cream}
        />
        {secondary && <Button label={secondary.label} variant="ghost" ghostColor={colors.cream} onPress={secondary.onPress} />}
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  abs: { position: 'absolute' },
  header: {
    height: 44,
    marginHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  spacer: { width: 48 },
  content: { paddingHorizontal: 24, paddingTop: 16, gap: 10 },
  titles: { gap: 8, marginBottom: 22 },
  cta: { position: 'absolute', left: 24, right: 24, gap: 2 },
});
