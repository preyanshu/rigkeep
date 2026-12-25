import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Card } from '@/components/Card';
import { Tag, type TagTone } from '@/components/Chip';
import { IconBubble } from '@/components/IconBubble';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { TireLifeRoad } from '@/components/TireLifeRoad';
import { todayISO } from '@/engine/dates';
import { tireAge, type TireStage } from '@/engine/tire';
import { Rise } from '@/motion/Rise';
import { stepLook } from '@/onboarding/steps';
import { useOnboarding } from '@/onboarding/store';
import { useStep } from '@/onboarding/useStep';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.onboarding.tireAge;
const STAGE_TONE: Record<TireStage, TagTone> = { good: 'routine', inspect: 'seasonal', replace: 'critical' };

export default function TireAgeScreen() {
  useStep('tire-age');
  const tire = useOnboarding((s) => s.draft.tire);
  const age = useMemo(
    () => (tire && tire.kind !== 'skipped' ? tireAge(tire.date, todayISO(), tire.kind === 'installed') : null),
    [tire],
  );

  // Reached without a date (e.g. resumed after skipping): nothing to show.
  if (!age) return <Redirect href="/onboarding/last-done" />;

  return (
    <OnboardingLayout
      route="tire-age"
      title={t.title(age.years, age.months)}
      subtitle={age.isEstimate ? `${t.body} ${t.estimate}` : t.body}
      roamyFromX={stepLook['rig-details'].roamyX}
      cta={{ label: strings.common.continue, onPress: () => router.push('/onboarding/last-done') }}
    >
      <Rise index={3}>
        <Card padding={18} gap={6} style={styles.lifeCard}>
          <View style={styles.row}>
            <Text style={type.label}>{t.life}</Text>
            <Tag tone={STAGE_TONE[age.stage]} label={t.stage[age.stage]} style={styles.center} />
          </View>
          <TireLifeRoad years={age.years} months={age.months} lifeFraction={age.lifeFraction} />
        </Card>
      </Rise>
      <Rise index={5}>
        <Card padding={16} style={styles.noteCard}>
          <View style={styles.noteRow}>
            <IconBubble icon="bell" size="md" />
            <Text style={[type.body, styles.flex]}>{t.note[age.stage]}</Text>
          </View>
        </Card>
      </Rise>
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, color: colors.ink },
  center: { alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lifeCard: { paddingVertical: 20 },
  noteCard: { marginTop: 22, paddingVertical: 14 },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
