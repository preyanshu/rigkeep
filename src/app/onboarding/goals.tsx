import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SelectCard } from '@/components/Card';
import { Icon, type IconName } from '@/components/Icon';
import { IconBubble } from '@/components/IconBubble';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { Rise } from '@/motion/Rise';
import { useOnboarding, type Goal } from '@/onboarding/store';
import { useStep } from '@/onboarding/useStep';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.onboarding.goals;

const GOALS: { id: Goal; icon: IconName }[] = [
  { id: 'remember_due', icon: 'clock' },
  { id: 'trips_faster', icon: 'flag' },
  { id: 'resale_records', icon: 'document' },
  { id: 'learn_basics', icon: 'book' },
];

/** Multi-select. Goals only reorder tips; they never change maintenance data. */
export default function Goals() {
  useStep('goals');
  const goals = useOnboarding((s) => s.draft.goals);
  const update = useOnboarding((s) => s.update);

  const toggle = (g: Goal) => {
    Haptics.selectionAsync();
    update({ goals: goals.includes(g) ? goals.filter((x) => x !== g) : [...goals, g] });
  };

  return (
    <OnboardingLayout
      route="goals"
      title={t.title}
      subtitle={t.body}
      cta={{ label: strings.common.continue, onPress: () => router.push('/onboarding/rig-type') }}
    >
      {GOALS.map((g, i) => {
        const on = goals.includes(g.id);
        return (
          <Rise key={g.id} index={3 + i}>
            <SelectCard selected={on} multi onPress={() => toggle(g.id)} accessibilityLabel={t.options[g.id]}>
              <IconBubble icon={g.icon} size="md" />
              <Text style={[type.labelLarge, styles.flex]}>{t.options[g.id]}</Text>
              <View style={[styles.dot, { backgroundColor: on ? colors.pine : colors.line }]}>
                <Icon name="check" size={16} color={colors.white} />
              </View>
            </SelectCard>
          </Rise>
        );
      })}
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
