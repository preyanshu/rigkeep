import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { checkVin, cleanVin, type RigIds } from '@/binder/binder';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { form } from '@/components/warranty/form';
import { useBinder } from '@/state/binder';
import { strings } from '@/strings';
import { colors, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.binder.ids;

/** VIN (checked as typed), make, model and plate. */
export function IdsSheet({ ids, onClose }: { ids: RigIds | null; onClose: () => void }) {
  return (
    <BottomSheet visible={ids != null} onClose={onClose}>
      {ids && <IdsForm ids={ids} onDone={onClose} />}
    </BottomSheet>
  );
}

function IdsForm({ ids, onDone }: { ids: RigIds; onDone: () => void }) {
  const save = useBinder((x) => x.setIds);
  const [vin, setVin] = useState(ids.vin ?? '');
  const [make, setMake] = useState(ids.make ?? '');
  const [model, setModel] = useState(ids.model ?? '');
  const [plate, setPlate] = useState(ids.plate ?? '');
  const [saving, setSaving] = useState(false);

  const clean = cleanVin(vin);
  const check = clean ? checkVin(clean) : null;
  const hint = !check
    ? null
    : !check.ok
      ? check.error === 'length'
        ? { text: t.vinLength(clean.length), bad: false }
        : { text: t.vinLetters, bad: true }
      : check.checkDigitOk
        ? { text: t.vinOk, bad: false }
        : { text: t.vinCheck, bad: true };
  // A partial VIN can't be saved; a check-digit mismatch can (some older or imported VINs don't use one).
  const blocked = clean.length > 0 && !check?.ok;

  const submit = async () => {
    setSaving(true);
    try {
      await save({ vin: clean || null, make: make.trim() || null, model: model.trim() || null, plate: plate.trim().toUpperCase() || null });
      onDone();
    } catch {
      setSaving(false);
      Alert.alert(strings.binder.saveError);
    }
  };

  const field = (label: string, value: string, set: (v: string) => void, placeholder: string, last = false, caps: 'words' | 'characters' = 'words') => (
    <View style={[form.row, last && form.last]}>
      <Text style={[type.body, form.muted]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={set}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        autoCapitalize={caps}
        accessibilityLabel={label}
        maxLength={40}
        style={form.input}
      />
    </View>
  );

  return (
    <View style={form.wrap}>
      <View style={form.header}>
        <Text style={type.title} accessibilityRole="header">
          {t.sheetTitle}
        </Text>
        <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel={strings.common.close} style={form.close}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      <Text style={[type.body, form.muted]}>{t.sheetBody}</Text>
      <TextInput
        value={vin}
        onChangeText={(v) => setVin(v.toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 21))}
        placeholder={t.vinPlaceholder}
        placeholderTextColor={colors.muted}
        autoCapitalize="characters"
        autoCorrect={false}
        accessibilityLabel={t.vin}
        style={[form.title, { letterSpacing: 1.5 }]}
      />
      {hint && (
        <Text style={[type.captionStrong, { color: hint.bad ? tierColors.critical.fg : colors.muted }]} accessibilityLiveRegion="polite">
          {hint.text}
        </Text>
      )}
      <View style={form.card}>
        {field(t.make, make, setMake, t.makePlaceholder)}
        {field(t.model, model, setModel, t.modelPlaceholder)}
        {field(t.plate, plate, setPlate, t.platePlaceholder, true, 'characters')}
      </View>
      <Button label={t.save} onPress={submit} disabled={saving || blocked} variant={blocked ? 'muted' : 'primary'} />
    </View>
  );
}
