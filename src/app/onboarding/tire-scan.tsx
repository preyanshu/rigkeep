import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { GlassGroup, GlassSurface } from '@/components/glass/Glass';
import { GlassIconButton } from '@/components/glass/GlassPill';
import { Icon } from '@/components/Icon';
import { goBack } from '@/components/onboarding/OnboardingLayout';
import { TireCodeEntry } from '@/components/onboarding/TireCodeEntry';
import { todayISO } from '@/engine/dates';
import { easings, useLoop, useLoopsActive } from '@/motion/motion';
import { Rise } from '@/motion/Rise';
import { ConsecutiveReads, ocrAvailable, readTireCodeFromImage } from '@/ocr/tireScan';
import { useOnboarding, type TireAnswer } from '@/onboarding/store';
import { useStep } from '@/onboarding/useStep';
import { strings } from '@/strings';
import { colors, radii } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.onboarding.scan;

/** Give up on the camera and offer typing after this long. */
const SCAN_TIMEOUT_MS = 10_000;
const FRAME_INTERVAL_MS = 900;

type Found = { code: string; week: number; year: number; date: string };

export default function TireScan() {
  useStep('tire-scan');
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const update = useOnboarding((s) => s.update);
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [found, setFound] = useState<Found | null>(null);
  const [manual, setManual] = useState(false);

  const granted = permission?.granted === true;
  const denied = permission != null && !permission.granted && !permission.canAskAgain;
  const scanning = focused && granted && ocrAvailable && ready && !found && !manual;

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) requestPermission();
  }, [permission, requestPermission]);

  // Read frames until two in a row agree; after 10 s, switch to typing.
  useEffect(() => {
    if (!scanning) return;
    const reads = new ConsecutiveReads(2);
    const today = todayISO();
    let alive = true;
    const timeout = setTimeout(() => alive && setManual(true), SCAN_TIMEOUT_MS);
    (async () => {
      while (alive) {
        try {
          const shot = await camera.current?.takePictureAsync({ quality: 0.4, skipProcessing: true, shutterSound: false });
          if (!alive || !shot) break;
          const confirmed = reads.push(await readTireCodeFromImage(shot.uri, today));
          if (confirmed && alive) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setFound(confirmed);
            break;
          }
        } catch {
          // A dropped frame is fine; try the next one.
        }
        await new Promise((r) => setTimeout(r, FRAME_INTERVAL_MS));
      }
    })();
    return () => {
      alive = false;
      clearTimeout(timeout);
    };
  }, [scanning]);

  const finish = useCallback(
    (answer: TireAnswer) => {
      update({ tire: answer });
      setManual(false);
      // Skipping goes straight to Last done.
      router.push(answer.kind === 'skipped' ? '/onboarding/last-done' : '/onboarding/tire-age');
    },
    [update],
  );

  return (
    <View style={styles.screen}>
      {granted && (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          active={focused}
          animateShutter={false}
          mute
          onCameraReady={() => setReady(true)}
          accessibilityLabel={t.viewfinderA11y}
        />
      )}
      <Viewfinder top={insets.top + 214} active={scanning} />

      <GlassGroup style={[styles.controls, { top: insets.top + 5 }]}>
        <GlassIconButton icon="close" tone="dark" accessibilityLabel={strings.common.close} onPress={() => goBack('tire-scan')} />
        <GlassSurface tone="dark" radius={22} shadow={false} style={styles.pill}>
          <Text style={styles.pillText}>{t.pill}</Text>
        </GlassSurface>
        {granted ? (
          <GlassIconButton
            icon="flash"
            tone="dark"
            accessibilityLabel={torch ? t.flashOff : t.flashOn}
            onPress={() => setTorch((v) => !v)}
          />
        ) : (
          <View style={styles.spacer} />
        )}
      </GlassGroup>

      <View style={[styles.titles, { top: insets.top + 89 }]}>
        <Rise index={2}>
          <Text style={styles.title} accessibilityRole="header">
            {t.title}
          </Text>
        </Rise>
        <Rise index={3}>
          <Text style={styles.hint}>{t.hint}</Text>
        </Rise>
      </View>

      <Rise index={4} style={[styles.result, { bottom: Math.max(insets.bottom - 22, 12) }]}>
        <ResultCard
          found={found}
          denied={denied}
          unavailable={!ocrAvailable}
          needsPermission={permission != null && !granted && !denied}
          onAllow={requestPermission}
          onUse={() => found && finish({ kind: 'code', code: found.code, date: found.date })}
          onType={() => setManual(true)}
          onSkip={() => finish({ kind: 'skipped' })}
        />
      </Rise>

      <BottomSheet visible={manual} onClose={() => setManual(false)}>
        <TireCodeEntry onDone={finish} />
      </BottomSheet>
    </View>
  );
}

function ResultCard(props: {
  found: Found | null;
  denied: boolean;
  unavailable: boolean;
  needsPermission: boolean;
  onAllow: () => void;
  onUse: () => void;
  onType: () => void;
  onSkip: () => void;
}) {
  const { found, denied, unavailable, needsPermission } = props;
  const links = (
    <View style={styles.links}>
      <Button label={t.typeIt} variant="ghost" onPress={props.onType} style={styles.flex} />
      <Button label={t.skip} variant="ghost" onPress={props.onSkip} style={styles.flex} />
    </View>
  );

  if (found) {
    return (
      <View style={styles.card} accessibilityLiveRegion="polite">
        <View style={styles.row}>
          <View style={styles.badge}>
            <Icon name="check" size={28} color={colors.sun} />
          </View>
          <View>
            <Text style={styles.code}>{found.code}</Text>
            <Text style={[type.body, styles.muted]}>{t.weekOf(found.week, found.year)}</Text>
          </View>
        </View>
        <View>
          <Button label={t.useDate} onPress={props.onUse} />
          {links}
        </View>
      </View>
    );
  }

  const [title, body] = denied
    ? [t.deniedTitle, t.deniedBody]
    : unavailable
      ? [t.unavailableTitle, t.unavailableBody]
      : [t.looking, t.lookingSub];

  return (
    <View style={styles.card}>
      <View style={styles.textBlock}>
        <Text style={type.title}>{title}</Text>
        <Text style={[type.caption, styles.muted]}>{body}</Text>
      </View>
      <View>
        {denied ? (
          <Button label={t.openSettings} variant="dark" onPress={() => Linking.openSettings()} />
        ) : needsPermission ? (
          <Button label={t.allowCamera} variant="dark" onPress={props.onAllow} />
        ) : unavailable ? (
          <Button label={t.typeIt} onPress={props.onType} />
        ) : null}
        {unavailable && !denied ? (
          <Button label={t.skip} variant="ghost" onPress={props.onSkip} />
        ) : (
          links
        )}
      </View>
    </View>
  );
}

/** Sun-yellow corner brackets with a sweeping scan line (box 258 x 130 on a 390 frame). */
function Viewfinder({ top, active }: { top: number; active: boolean }) {
  const { reduced } = useLoopsActive();
  const y = useSharedValue(0);
  useLoop(y, active && !reduced, () =>
    withRepeat(
      withSequence(withTiming(1, { duration: 1200, easing: easings.inOut }), withTiming(0, { duration: 1200, easing: easings.inOut })),
      -1,
    ),
  );
  const line = useAnimatedStyle(() => ({ transform: [{ translateY: 84 * y.value }] }));
  const c = { stroke: colors.sun, strokeWidth: 5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

  return (
    <View pointerEvents="none" style={[styles.finder, { top }]}>
      <Svg width={268} height={140} viewBox="61 261 268 140">
        <Path d="M66 300v-22q0-12 12-12h22" {...c} />
        <Path d="M290 266h22q12 0 12 12v22" {...c} />
        <Path d="M66 362v22q0 12 12 12h22" {...c} />
        <Path d="M290 396h22q12 0 12-12v-22" {...c} />
      </Svg>
      {active && <Animated.View style={[styles.scanLine, line]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#161D1A' },
  flex: { flex: 1 },
  muted: { color: colors.muted },
  controls: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pill: { paddingHorizontal: 16, height: 40, justifyContent: 'center' },
  pillText: { ...type.chip, color: colors.white },
  spacer: { width: 44 },
  titles: { position: 'absolute', left: 32, right: 32, alignItems: 'center', gap: 6 },
  title: { ...type.title, fontSize: 24, lineHeight: 27.6, color: colors.white, textAlign: 'center' },
  hint: { ...type.caption, fontSize: 14, color: '#D5DEDA', textAlign: 'center' },
  finder: { position: 'absolute', alignSelf: 'center', width: 268, height: 140 },
  scanLine: {
    position: 'absolute',
    left: 17,
    top: 25,
    width: 234,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.sun,
    boxShadow: '0px 0px 18px 4px rgba(255,185,56,0.55)',
  },
  result: { position: 'absolute', left: 12, right: 12 },
  card: {
    backgroundColor: colors.paper,
    borderRadius: radii.sheet,
    paddingTop: 22,
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 14,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.pine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  code: { ...type.stat, fontSize: 30, lineHeight: 30, letterSpacing: 0.6, color: colors.ink },
  textBlock: { gap: 4 },
  links: { flexDirection: 'row', alignItems: 'center' },
});
