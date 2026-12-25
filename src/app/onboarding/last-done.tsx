import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon, type IconName } from '@/components/Icon';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { Rise } from '@/motion/Rise';
import { stepLook } from '@/onboarding/steps';
import {
  LAST_DONE_TASKS,
  useOnboarding,
  type LastDoneAnswer,
  type LastDoneTask,
} from '@/onboarding/store';
import { useStep } from '@/onboarding/useStep';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.onboarding.lastDone;
const ANSWERS: LastDoneAnswer[] = ['this_year', 'before_that', 'not_sure'];
const ICONS: Record<LastDoneTask, IconName> = {
  roof_inspection: 'roof',
  wheel_bearings: 'bearing',
  brake_inspection: 'tire',
};

/** "Not sure" (and "Before that") makes the job due now. */
export default function LastDone() {
  useStep('last-done');
  const draft = useOnboarding((s) => s.draft);
  const update = useOnboarding((s) => s.update);
  const cameFromTireAge = draft.tire != null && draft.tire.kind !== 'skipped';

  const answer = (task: LastDoneTask, a: LastDoneAnswer) => {
    Haptics.selectionAsync();
    update({ lastDone: { ...draft.lastDone, [task]: a } });
  };

  return (
    <OnboardingLayout
      route="last-done"
      title={t.title}
      roamyFromX={stepLook[cameFromTireAge ? 'tire-age' : 'rig-details'].roamyX}
      cta={{ label: t.cta, onPress: () => router.push('/onboarding/building') }}
    >
      {LAST_DONE_TASKS.map((task, i) => (
        <Rise key={task} index={3 + i}>
          <Card padding={14} gap={10} style={styles.card}>
            <View style={styles.head} accessibilityRole="header">
              <Icon name={ICONS[task]} size={22} color={colors.pineDeep} />
              <Text style={type.labelLarge}>{t.tasks[task]}</Text>
            </View>
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t.tasks[task]}>
              {ANSWERS.map((a) => (
                <Chip key={a} label={t.answers[a]} selected={draft.lastDone[task] === a} onPress={() => answer(task, a)} />
              ))}
            </View>
          </Card>
        </Rise>
      ))}
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  card: { paddingLeft: 16, marginBottom: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chips: { flexDirection: 'row', gap: 6 },
});
