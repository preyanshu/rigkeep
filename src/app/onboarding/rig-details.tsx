import { StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { Stepper } from '@/components/Stepper';
import { todayISO, year } from '@/engine/dates';
import { Rise } from '@/motion/Rise';
import { stepLook } from '@/onboarding/steps';
import { useOnboarding } from '@/onboarding/store';
import { useStep } from '@/onboarding/useStep';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const t = strings.onboarding.details;
const MIN_YEAR = 1970;

export default function RigDetails() {
  useStep('rig-details');
  const draft = useOnboarding((s) => s.draft);
  const update = useOnboarding((s) => s.update);
  const maxYear = year(todayISO()) + 1;
  const nameOk = draft.name.trim().length > 0;

  return (
    <OnboardingLayout
      route="rig-details"
      title={t.title}
      subtitle={t.body}
      roamyFromX={stepLook['rig-type'].roamyX}
      cta={{ label: strings.common.continue, onPress: () => router.push('/onboarding/tire-scan'), disabled: !nameOk }}
    >
      <Rise index={3}>
        <Card padding={18} gap={12}>
          <Text style={type.label}>{t.year}</Text>
          <Stepper
            value={draft.modelYear}
            min={MIN_YEAR}
            max={maxYear}
            onChange={(modelYear) => update({ modelYear })}
            a11yLabel={t.yearA11y}
            decrementLabel={t.earlier}
            incrementLabel={t.later}
          />
        </Card>
      </Rise>
      <Rise index={4}>
        <Card padding={18} gap={6} style={styles.nameCard}>
          <Text style={type.label} nativeID="rigNameLabel">
            {t.name}
          </Text>
          <TextInput
            value={draft.name}
            onChangeText={(name) => update({ name, nameEdited: true })}
            placeholder={t.namePlaceholder}
            placeholderTextColor={colors.muted}
            accessibilityLabelledBy="rigNameLabel"
            accessibilityLabel={t.name}
            maxLength={40}
            returnKeyType="done"
            autoCapitalize="words"
            style={styles.input}
          />
        </Card>
      </Rise>
      <Rise index={5}>
        <View style={styles.privacy}>
          <Icon name="lock" size={17} color={colors.ink} />
          <Text style={type.captionStrong}>{t.privacy}</Text>
        </View>
      </Rise>
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  nameCard: { marginTop: 10 },
  input: {
    height: 44,
    borderBottomWidth: 2,
    borderBottomColor: colors.pine,
    fontFamily: fonts.headingBold,
    fontSize: 22,
    color: colors.ink,
    padding: 0,
  },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, marginTop: 18 },
});
