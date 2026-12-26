import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import { Button } from '@/components/Button';
import { Confetti } from '@/components/Confetti';
import { GlassIconButton } from '@/components/glass/GlassPill';
import { Roamy } from '@/components/Roamy';
import { Scene } from '@/components/scene/Scene';
import { getDatabase } from '@/db/database';
import { getRigStartDay, listReplayLogs } from '@/db/repo';
import { todayISO } from '@/engine/dates';
import { templatesById } from '@/engine/seeds';
import { streak } from '@/engine/streak';
import { criticalWeeks } from '@/engine/weeks';
import { fullDate } from '@/format';
import { Rise } from '@/motion/Rise';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const t = strings.tripReady;
/** Poster frame from the design: 334 x 528, scene window 310 x 420. */
const PW = 334;
const PH = 528;

/** Trip Ready poster: shown once per crossing; shares an image with only the rig's nickname. */
export default function TripReady() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const input = useRig((x) => x.input);
  const evaluation = useRig((x) => x.evaluation);
  const poster = useRef<ComponentRef<typeof View>>(null);
  const [weeks, setWeeks] = useState<number | null>(null);
  const [sharing, setSharing] = useState(false);
  const today = todayISO();
  const k = Math.min(1, (width - 56) / PW);
  const top = insets.top - 47;

  useEffect(() => {
    if (!input) return;
    (async () => {
      const db = await getDatabase();
      const start = (await getRigStartDay(db, input.rig.id)) ?? today;
      const history = criticalWeeks({
        instances: input.instances,
        templates: templatesById,
        components: input.components,
        logs: await listReplayLogs(db, input.rig.id),
        start,
        today,
        storage: input.storage,
      });
      setWeeks(streak(history));
    })();
  }, [input, today]);

  if (!input || !evaluation) return <View style={styles.screen} />;
  const name = input.rig.name;
  const pct = Math.round(evaluation.health);
  const date = fullDate(today);

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const uri = await captureRef(poster, { format: 'png', quality: 1, result: 'tmpfile' });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t.shareDialog });
      }
    } catch {
      Alert.alert(t.shareError);
    } finally {
      setSharing(false);
    }
  };

  return (
    <View style={styles.screen}>
      <Confetti width={width} top={top + 40} />

      <Rise index={1} style={[styles.posterWrap, { top: 112 + top, width: PW * k, height: PH * k }]}>
        <View style={{ width: PW, height: PH, transform: [{ scale: k }], transformOrigin: [0, 0, 0] }}>
          <View
            ref={poster}
            collapsable={false}
            style={styles.poster}
            accessible
            accessibilityRole="image"
            accessibilityLabel={t.posterA11y(name, pct, date)}
          >
            <View style={styles.window}>
              <Scene time="dusk" width={310} height={420} groundY={336} scale={0.789} horizonY={185} sun={{ cx: 155, cy: 175, r: 78 }} parallax={false}>
                <Roamy size={210} mood="cheer" driveIn style={{ position: 'absolute', left: 50, top: 236 }} accessibilityLabel="" />
                <Text style={styles.title}>{t.title}</Text>
              </Scene>
            </View>
            <View style={styles.footer}>
              <View style={styles.flex}>
                <Text style={type.title} numberOfLines={1}>
                  {name}
                </Text>
                <Text style={[type.caption, styles.muted]}>{date}</Text>
              </View>
              <View style={styles.score}>
                <Text style={styles.pct}>{pct}%</Text>
                <Text style={[type.caption, styles.muted, styles.brand]}>{t.brand}</Text>
              </View>
            </View>
          </View>
        </View>
      </Rise>

      <GlassIconButton
        icon="close"
        tone="dark"
        accessibilityLabel={strings.common.close}
        onPress={() => router.back()}
        style={[styles.close, { top: insets.top + 5 }]}
      />

      <Rise index={8} style={[styles.actions, { top: 112 + top + PH * k + 22 }]}>
        <Text style={[type.labelLarge, styles.streak]} accessibilityLiveRegion="polite">
          {weeks == null ? ' ' : weeks > 0 ? t.streak(weeks) : t.streakNone}
        </Text>
        <Button label={t.share} icon="share" onPress={share} disabled={sharing} style={styles.full} />
        <Button label={t.notNow} variant="ghost" ghostColor={colors.cream} onPress={() => router.back()} />
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.pine },
  flex: { flex: 1, gap: 2 },
  muted: { color: colors.muted },
  posterWrap: { position: 'absolute', alignSelf: 'center' },
  poster: {
    width: PW,
    height: PH,
    borderRadius: 28,
    backgroundColor: colors.cream,
    overflow: 'hidden',
    boxShadow: '0px 24px 60px rgba(0,0,0,0.4)',
  },
  window: { position: 'absolute', left: 12, top: 12, width: 310, height: 420, borderRadius: 18, overflow: 'hidden' },
  title: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 22,
    textAlign: 'center',
    fontFamily: fonts.headingHeavy,
    fontSize: 58,
    lineHeight: 58,
    letterSpacing: 58 * -0.045,
    color: colors.ink,
  },
  footer: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 16,
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  score: { alignItems: 'center' },
  pct: { fontFamily: fonts.headingHeavy, fontSize: 28, lineHeight: 30, color: colors.ink },
  brand: { fontSize: 12 },
  close: { position: 'absolute', right: 16 },
  actions: { position: 'absolute', left: 28, right: 28, alignItems: 'center', gap: 6 },
  streak: { color: colors.cream, textAlign: 'center', marginBottom: 10 },
  full: { alignSelf: 'stretch' },
});
