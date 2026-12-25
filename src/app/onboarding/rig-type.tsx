import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SelectCard } from '@/components/Card';
import { Tag } from '@/components/Chip';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { FifthWheelArt, MotorhomeArt, Roamy } from '@/components/Roamy';
import type { RigType } from '@/engine/types';
import { Rise } from '@/motion/Rise';
import { stepLook } from '@/onboarding/steps';
import { defaultRigName, useOnboarding } from '@/onboarding/store';
import { useStep } from '@/onboarding/useStep';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.onboarding.rigType;

export default function RigTypeScreen() {
  useStep('rig-type');
  const draft = useOnboarding((s) => s.draft);
  const update = useOnboarding((s) => s.update);

  const pick = (rigType: RigType) => {
    Haptics.selectionAsync();
    update({ rigType, name: draft.nameEdited ? draft.name : defaultRigName(rigType) });
  };

  const option = (id: RigType, art: ReactNode, index: number) => (
    <Rise index={index}>
      <SelectCard
        selected={draft.rigType === id}
        borderWidth={3}
        onPress={() => pick(id)}
        accessibilityLabel={`${t[id]}. ${t[`${id}Sub`]}`}
        style={styles.big}
      >
        <View style={styles.art}>{art}</View>
        <View style={styles.flex}>
          <Text style={type.title}>{t[id]}</Text>
          <Text style={[type.caption, styles.muted]}>{t[`${id}Sub`]}</Text>
        </View>
      </SelectCard>
    </Rise>
  );

  return (
    <OnboardingLayout
      route="rig-type"
      title={t.title}
      roamyFromX={stepLook.goals.roamyX}
      cta={{ label: strings.common.continue, onPress: () => router.push('/onboarding/rig-details') }}
    >
      <View style={styles.list}>
        {option('travel_trailer', <Roamy size={112} still accessibilityLabel="" />, 3)}
        {option('fifth_wheel', <FifthWheelArt />, 4)}
        <Rise index={5}>
          <View style={styles.soon} accessible accessibilityLabel={t.motorhomeA11y} accessibilityState={{ disabled: true }}>
            <View style={styles.art}>
              <MotorhomeArt />
            </View>
            <Text style={[type.label, styles.flex]}>{t.motorhome}</Text>
            <Tag tone="soon" label={strings.common.soon} style={styles.center} />
          </View>
        </Rise>
      </View>
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, marginTop: 30 },
  flex: { flex: 1, gap: 3 },
  muted: { color: colors.muted },
  big: { height: 124, paddingVertical: 0, paddingHorizontal: 18 },
  art: { width: 128, alignItems: 'center' },
  center: { alignSelf: 'center' },
  soon: {
    height: 76,
    borderRadius: 22,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
});
