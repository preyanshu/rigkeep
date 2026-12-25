import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { Icon, type IconName } from '@/components/Icon';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { ReminderSettings } from '@/components/ReminderSettings';
import { Roamy } from '@/components/Roamy';
import { getDatabase } from '@/db/database';
import { setNotificationPermission, setSetting } from '@/db/repo';
import { dueLine } from '@/format';
import { Rise } from '@/motion/Rise';
import { ONBOARDING_DONE_KEY } from '@/onboarding/saveRig';
import { stepLook } from '@/onboarding/steps';
import { useStep } from '@/onboarding/useStep';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const t = strings.reminders;
const BULLETS: { icon: IconName; text: string }[] = [
  { icon: 'bell', text: t.bullet1 },
  { icon: 'clock', text: t.bullet2 },
  { icon: 'check', text: t.bullet3 },
];

/**
 * Explains reminders first. Only "Turn on reminders" triggers the iOS
 * permission prompt. Also opened from the Home bell (mode=settings).
 */
export default function Reminders() {
  const { done, mode } = useLocalSearchParams<{ done?: string; mode?: string }>();
  const settings = mode === 'settings';
  useStep('reminders', !settings);
  const evaluation = useRig((s) => s.evaluation);
  const load = useRig((s) => s.load);
  const [permission, setPermission] = useState<Notifications.NotificationPermissionsStatus | null>(null);

  useEffect(() => {
    Notifications.getPermissionsAsync().then(setPermission);
    if (!evaluation) load();
  }, [evaluation, load]);

  const granted = permission?.granted === true;
  const blocked = permission != null && !permission.granted && !permission.canAskAgain;

  const finish = async () => {
    if (settings) {
      router.back();
      return;
    }
    await setSetting(await getDatabase(), ONBOARDING_DONE_KEY, '1');
    // The paywall shows once at the end of onboarding; closing it lands on Home.
    router.replace({ pathname: '/paywall', params: { from: 'onboarding' } });
  };

  const turnOn = async () => {
    if (blocked) {
      Linking.openSettings();
      return;
    }
    const status = granted ? permission : await Notifications.requestPermissionsAsync();
    setPermission(status);
    await setNotificationPermission(await getDatabase(), status?.granted === true);
    await load();
    finish();
  };

  // A real preview: jobs due within the week, or the next one up.
  const week = (evaluation?.queue ?? []).filter((x) => x.status.state === 'overdue' || (x.status.daysUntil ?? 99) <= 7);
  const next = evaluation?.queue[0];
  const preview =
    week.length > 0
      ? { title: t.weekTitle(week.length), body: t.weekBody(week.slice(0, 3).map((x) => x.template.title)) }
      : next
        ? { title: t.nextTitle(next.template.title), body: t.nextBody(dueLine(next).rest) }
        : null;

  const title = settings ? t.settingsTitle : done ? t.titleDone : t.title;
  const ctaLabel = blocked ? t.openSettings : granted ? (settings ? strings.common.close : strings.common.continue) : t.turnOn;

  return (
    <OnboardingLayout
      route="reminders"
      title={title}
      subtitle={blocked ? t.deniedBody : granted && settings ? t.on : undefined}
      tone="light"
      roamyFromX={stepLook['first-job'].roamyX}
      cta={{ label: ctaLabel, onPress: turnOn }}
      secondary={granted ? undefined : { label: t.notNow, onPress: finish }}
    >
      {preview && (
        <Rise index={5}>
          <View style={styles.preview} accessible accessibilityLabel={t.previewA11y(preview.title, preview.body)}>
            <View style={styles.previewHead}>
              <View style={styles.appIcon}>
                <Roamy size={28} still accessibilityLabel="" />
              </View>
              <Text style={[type.captionStrong, styles.app]}>{t.previewApp}</Text>
              <Text style={[type.caption, styles.muted]}>{t.previewTime}</Text>
            </View>
            <View style={styles.previewText}>
              <Text style={[type.labelLarge]}>{preview.title}</Text>
              <Text style={type.body}>{preview.body}</Text>
            </View>
          </View>
        </Rise>
      )}
      {settings && granted && (
        <Rise index={6} style={styles.settings}>
          <ReminderSettings />
        </Rise>
      )}
      <Rise index={7}>
        <View style={styles.bullets}>
          {BULLETS.map((b) => (
            <View key={b.text} style={styles.bullet}>
              <Icon name={b.icon} size={22} color={colors.sun} />
              <Text style={[type.body, styles.bulletText]}>{b.text}</Text>
            </View>
          ))}
        </View>
      </Rise>
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  muted: { color: colors.muted },
  preview: {
    marginTop: 40,
    borderRadius: 26,
    padding: 16,
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  previewHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  appIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.sun,
    alignItems: 'center',
    justifyContent: 'center',
  },
  app: { flex: 1, fontFamily: fonts.bold },
  previewText: { gap: 3 },
  bullets: { marginTop: 40, gap: 14, paddingLeft: 4 },
  settings: { marginTop: 24 },
  bullet: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bulletText: { flex: 1, color: colors.cream, fontFamily: fonts.medium },
});
