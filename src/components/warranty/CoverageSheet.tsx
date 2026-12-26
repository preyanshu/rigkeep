import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { DateField } from '@/components/DateField';
import { Icon } from '@/components/Icon';
import { Stepper } from '@/components/Stepper';
import { addYears, monthsBetween, todayISO, type ISODate } from '@/engine/dates';
import { fullDate } from '@/format';
import { useWarranty } from '@/state/warranty';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { COVERAGE_KINDS, DEFAULT_MONTHS, endsOnFor, type Coverage, type CoverageKind } from '@/warranty/warranty';
import { form } from './form';

const t = strings.warranty.coverage;

/** Lengths the stepper moves through, in months. */
const LENGTHS = [1, 3, 6, 9, 12, 18, 24, 30, 36, 42, 48, 60, 72, 84, 96, 108, 120];

const nearestLength = (months: number) =>
  LENGTHS.reduce((best, m, i) => (Math.abs(m - months) < Math.abs((LENGTHS[best] ?? 0) - months) ? i : best), 0);

export type CoverageTarget = { coverage: Coverage | null; defaultStart: ISODate };

/** Add or edit one warranty: type, who covers it, start date and length. */
export function CoverageSheet({ target, onClose }: { target: CoverageTarget | null; onClose: () => void }) {
  return (
    <BottomSheet visible={target != null} onClose={onClose}>
      {target && <CoverageForm key={target.coverage?.id ?? 'new'} target={target} onDone={onClose} />}
    </BottomSheet>
  );
}

function CoverageForm({ target, onDone }: { target: CoverageTarget; onDone: () => void }) {
  const save = useWarranty((x) => x.saveCoverage);
  const remove = useWarranty((x) => x.deleteCoverage);
  const editing = target.coverage;
  const [kind, setKind] = useState<CoverageKind>(editing?.kind ?? 'base');
  const [title, setTitle] = useState(editing?.title ?? t.kinds.base);
  const [titleEdited, setTitleEdited] = useState(editing != null);
  const [provider, setProvider] = useState(editing?.provider ?? '');
  const [startsOn, setStartsOn] = useState<ISODate>(editing?.startsOn ?? target.defaultStart);
  const [lengthIndex, setLengthIndex] = useState(
    nearestLength(editing ? monthsBetween(editing.startsOn, editing.endsOn) : DEFAULT_MONTHS.base),
  );
  const [saving, setSaving] = useState(false);
  const months = LENGTHS[lengthIndex] ?? 12;
  const endsOn = endsOnFor(startsOn, months);

  const pickKind = (k: CoverageKind) => {
    setKind(k);
    if (!titleEdited) setTitle(t.kinds[k]);
    if (!editing) setLengthIndex(nearestLength(DEFAULT_MONTHS[k]));
  };

  const submit = async () => {
    setSaving(true);
    try {
      await save({ id: editing?.id, kind, title: title.trim() || t.kinds[kind], provider: provider.trim() || null, startsOn, endsOn });
      onDone();
    } catch {
      setSaving(false);
      Alert.alert(strings.backup.errors.failed.title, strings.backup.errors.failed.body);
    }
  };

  const confirmDelete = () =>
    Alert.alert(t.deleteTitle, t.deleteBody, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.confirmDelete,
        style: 'destructive',
        onPress: async () => {
          if (editing) await remove(editing.id);
          onDone();
        },
      },
    ]);

  return (
    <View style={form.wrap}>
      <View style={form.header}>
        <Text style={type.title} accessibilityRole="header">
          {editing ? t.sheetEdit : t.sheetAdd}
        </Text>
        <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel={strings.common.close} style={form.close}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>

      <View style={form.chips} accessibilityRole="radiogroup" accessibilityLabel={t.kind}>
        {COVERAGE_KINDS.map((k) => (
          <Chip key={k} kind="filter" label={t.kinds[k]} selected={k === kind} onPress={() => pickKind(k)} />
        ))}
      </View>

      <TextInput
        value={title}
        onChangeText={(v) => {
          setTitle(v);
          setTitleEdited(true);
        }}
        placeholder={t.namePlaceholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={t.name}
        maxLength={50}
        style={form.title}
      />

      <View style={form.card}>
        <View style={form.row}>
          <Text style={[type.body, form.muted]}>{t.provider}</Text>
          <TextInput
            value={provider}
            onChangeText={setProvider}
            placeholder={t.providerPlaceholder}
            placeholderTextColor={colors.muted}
            accessibilityLabel={t.provider}
            maxLength={60}
            style={form.input}
          />
        </View>
        <DateField label={t.starts} value={startsOn} onChange={setStartsOn} max={addYears(todayISO(), 1)} />
        <View style={[form.row, form.last]}>
          <Text style={[type.body, form.muted]}>{t.length}</Text>
          <Stepper
            value={lengthIndex}
            min={0}
            max={LENGTHS.length - 1}
            onChange={setLengthIndex}
            format={(i) => t.lengthValue(LENGTHS[i] ?? 12)}
            a11yLabel={(i) => t.lengthA11y(t.lengthValue(LENGTHS[i] ?? 12))}
            decrementLabel={t.shorter}
            incrementLabel={t.longer}
          />
        </View>
      </View>
      <Text style={[type.captionStrong]}>{t.ends(fullDate(endsOn))}</Text>
      <Text style={[type.caption, form.muted]}>{t.typical}</Text>

      <Button label={t.save} onPress={submit} disabled={saving} />
      {editing && <Button label={t.delete} variant="ghost" ghostColor="#9A2E10" onPress={confirmDelete} />}
    </View>
  );
}
