import { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { IconBubble } from '@/components/IconBubble';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { todayISO } from '@/engine/dates';
import { Rise } from '@/motion/Rise';
import { stepLook } from '@/onboarding/steps';
import { useStep } from '@/onboarding/useStep';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, tierColors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const t = strings.firstJob;
const FIRST_TEMPLATE = 'tire_pressure';

/** Quick win: checking tire pressure logs a real entry. */
export default function FirstJob() {
  useStep('first-job');
  const evaluation = useRig((s) => s.evaluation);
  const load = useRig((s) => s.load);
  const preview = useRig((s) => s.preview);
  const logDone = useRig((s) => s.logDone);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!evaluation) load();
  }, [evaluation, load]);

  const task = evaluation?.tasks.find((x) => x.template.id === FIRST_TEMPLATE) ?? null;
  const gain = useMemo(() => {
    if (!evaluation || !task) return null;
    const after = preview(task.instance.id, { date: todayISO(), miles: null });
    return after ? { from: Math.round(evaluation.health), to: Math.round(after.health) } : null;
  }, [evaluation, preview, task]);

  const markDone = async () => {
    if (!task || saving) return;
    setSaving(true);
    try {
      await logDone({ instanceId: task.instance.id, date: todayISO(), miles: null });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push({ pathname: '/onboarding/reminders', params: { done: '1' } });
    } catch {
      setSaving(false);
      Alert.alert(strings.log.saveError);
    }
  };

  return (
    <OnboardingLayout
      route="first-job"
      title={t.title}
      subtitle={t.body}
      roamyFromX={stepLook.plan.roamyX}
      cta={{ label: t.later, ghost: true, onPress: () => router.push('/onboarding/reminders') }}
    >
      <Rise index={3}>
        <Card padding={20} gap={16}>
          <View style={styles.row}>
            <IconBubble icon="tire" tone="critical" size="xl" />
            <View style={styles.flex}>
              <Text style={type.title}>{t.task}</Text>
              <Text style={[type.caption, styles.muted]}>{t.sub}</Text>
            </View>
          </View>
          <View style={styles.steps}>
            {[t.step1, t.step2].map((step, i) => (
              <View key={step} style={styles.step}>
                <View style={styles.num}>
                  <Text style={[type.tag, { color: tierColors.routine.fg }]}>{i + 1}</Text>
                </View>
                <Text style={[type.body, styles.flex]}>{step}</Text>
              </View>
            ))}
          </View>
          <Button label={strings.common.markDone} variant="dark" icon="check" onPress={markDone} disabled={!task || saving} />
        </Card>
      </Rise>
      {gain && gain.to > gain.from && (
        <Rise index={8} style={styles.center}>
          <View style={styles.gain}>
            <Text style={[type.label, styles.gainText]}>{t.gain(gain.from, gain.to)}</Text>
          </View>
        </Rise>
      )}
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 3 },
  muted: { color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  steps: { gap: 10 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  num: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: tierColors.routine.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { alignItems: 'center', marginTop: 24 },
  gain: { height: 36, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.pine, justifyContent: 'center' },
  gainText: { fontFamily: fonts.bold, color: colors.sun },
});
