import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Card, SelectCard } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { FifthWheelArt, Roamy } from '@/components/Roamy';
import { Stepper } from '@/components/Stepper';
import { todayISO, year } from '@/engine/dates';
import type { RigType } from '@/engine/types';
import { saveRigFromDraft } from '@/onboarding/saveRig';
import { defaultRigName, type OnboardingDraft } from '@/onboarding/store';
import { useIsPro } from '@/state/pro';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const t = strings.onboarding;

/** Add another rig (Pro): type, year and name; its plan is built like the first one. */
export default function AddRig() {
  const insets = useSafeAreaInsets();
  const isPro = useIsPro();
  const load = useRig((x) => x.load);
  const [rigType, setRigType] = useState<RigType>('travel_trailer');
  const [modelYear, setModelYear] = useState(year(todayISO()) - 5);
  const [name, setName] = useState<string>(defaultRigName('travel_trailer'));
  const [edited, setEdited] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!isPro) return <Redirect href={{ pathname: '/paywall', params: { from: 'addRig' } }} />;

  const pick = (type: RigType) => {
    setRigType(type);
    if (!edited) setName(defaultRigName(type));
  };

  const save = async () => {
    if (saving || !name.trim()) return;
    setSaving(true);
    try {
      const draft: OnboardingDraft = {
        route: 'last-done',
        goals: [],
        rigType,
        modelYear,
        name: name.trim(),
        nameEdited: true,
        tire: null,
        lastDone: {},
        rigId: null,
      };
      await saveRigFromDraft(draft);
      await load();
      router.back();
    } catch {
      setSaving(false);
      Alert.alert(strings.rigs.saveError);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top > 30 ? 16 : insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={type.h1} accessibilityRole="header">
          {strings.rigs.addTitle}
        </Text>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={strings.common.close} style={styles.close}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 100 }]} keyboardShouldPersistTaps="handled">
        <SelectCard selected={rigType === 'travel_trailer'} borderWidth={3} onPress={() => pick('travel_trailer')} accessibilityLabel={t.rigType.travel_trailer} style={styles.type}>
          <View style={styles.art}>
            <Roamy size={96} still accessibilityLabel="" />
          </View>
          <View style={styles.flex}>
            <Text style={type.title}>{t.rigType.travel_trailer}</Text>
            <Text style={[type.caption, styles.muted]}>{t.rigType.travel_trailerSub}</Text>
          </View>
        </SelectCard>
        <SelectCard selected={rigType === 'fifth_wheel'} borderWidth={3} onPress={() => pick('fifth_wheel')} accessibilityLabel={t.rigType.fifth_wheel} style={styles.type}>
          <View style={styles.art}>
            <FifthWheelArt width={104} />
          </View>
          <View style={styles.flex}>
            <Text style={type.title}>{t.rigType.fifth_wheel}</Text>
            <Text style={[type.caption, styles.muted]}>{t.rigType.fifth_wheelSub}</Text>
          </View>
        </SelectCard>
        <Card padding={18} gap={12}>
          <Text style={type.label}>{t.details.year}</Text>
          <Stepper
            value={modelYear}
            min={1970}
            max={year(todayISO()) + 1}
            onChange={setModelYear}
            a11yLabel={t.details.yearA11y}
            decrementLabel={t.details.earlier}
            incrementLabel={t.details.later}
          />
        </Card>
        <Card padding={18} gap={6}>
          <Text style={type.label}>{t.details.name}</Text>
          <TextInput
            value={name}
            onChangeText={(v) => {
              setName(v);
              setEdited(true);
            }}
            maxLength={40}
            accessibilityLabel={t.details.name}
            style={styles.input}
          />
        </Card>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Button label={strings.rigs.save} onPress={save} disabled={saving || !name.trim()} variant={name.trim() ? 'primary' : 'muted'} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 12 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.closeFill, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 24, gap: 12 },
  type: { height: 104, paddingVertical: 0, paddingHorizontal: 16 },
  art: { width: 112, alignItems: 'center' },
  flex: { flex: 1, gap: 3 },
  muted: { color: colors.muted },
  input: {
    height: 44,
    borderBottomWidth: 2,
    borderBottomColor: colors.pine,
    fontFamily: fonts.headingBold,
    fontSize: 22,
    color: colors.ink,
    padding: 0,
  },
  footer: { position: 'absolute', left: 24, right: 24, bottom: 0 },
});
