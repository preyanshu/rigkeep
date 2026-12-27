import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APPLIANCE_KINDS, type Appliance, type ApplianceKind } from '@/binder/binder';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PhotoStrip } from '@/components/PhotoStrip';
import { form } from '@/components/warranty/form';
import { useBinder } from '@/state/binder';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const b = strings.binder;
const t = b.appliances;

export type ApplianceTarget = { appliance: Appliance | null };

/** An appliance or part: brand, model, serial and a photo of its data plate. */
export function ApplianceSheet({ target, onClose }: { target: ApplianceTarget | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <BottomSheet visible={target != null} onClose={onClose} height={Math.min(700, height - insets.top - 24)}>
      {target && <ApplianceForm key={target.appliance?.id ?? 'new'} appliance={target.appliance} onDone={onClose} />}
    </BottomSheet>
  );
}

function ApplianceForm({ appliance, onDone }: { appliance: Appliance | null; onDone: () => void }) {
  const save = useBinder((x) => x.saveAppliance);
  const remove = useBinder((x) => x.deleteAppliance);
  const [kind, setKind] = useState<ApplianceKind>(appliance?.kind ?? 'fridge');
  const [brand, setBrand] = useState(appliance?.brand ?? '');
  const [model, setModel] = useState(appliance?.model ?? '');
  const [serial, setSerial] = useState(appliance?.serial ?? '');
  const [note, setNote] = useState(appliance?.note ?? '');
  const [photos, setPhotos] = useState<string[]>(appliance?.photos ?? []);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      await save({
        id: appliance?.id,
        kind,
        brand: brand.trim() || null,
        model: model.trim() || null,
        serial: serial.trim() || null,
        note: note.trim() || null,
        photos,
      });
      onDone();
    } catch {
      setSaving(false);
      Alert.alert(b.saveError);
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
        autoCorrect={false}
        accessibilityLabel={label}
        maxLength={50}
        style={form.input}
      />
    </View>
  );

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={form.wrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={form.header}>
          <Text style={type.title} accessibilityRole="header">
            {appliance ? t.sheetEdit : t.sheetAdd}
          </Text>
          <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel={strings.common.close} style={form.close}>
            <Icon name="close" size={20} />
          </Pressable>
        </View>
        <View style={form.chips} accessibilityRole="radiogroup">
          {APPLIANCE_KINDS.map((k) => (
            <Chip key={k} kind="filter" label={t.kinds[k]} selected={k === kind} onPress={() => setKind(k)} />
          ))}
        </View>
        <View style={form.card}>
          {field(t.brand, brand, setBrand, t.brandPlaceholder)}
          {field(t.model, model, setModel, '', false, 'characters')}
          {field(t.serial, serial, setSerial, '', true, 'characters')}
        </View>
        <Text style={type.captionStrong}>{t.photos}</Text>
        <PhotoStrip photos={photos} onChange={setPhotos} max={2} labels={{ add: b.addPhoto, remove: b.removePhoto, photo: b.photoA11y }} />
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={t.notePlaceholder}
          placeholderTextColor={colors.muted}
          multiline
          accessibilityLabel={t.notePlaceholder}
          style={form.note}
        />
        {appliance && (
          <Button
            label={t.delete}
            variant="ghost"
            ghostColor="#9A2E10"
            onPress={() =>
              Alert.alert(t.deleteTitle, t.deleteBody, [
                { text: b.cancel, style: 'cancel' },
                {
                  text: b.confirmDelete,
                  style: 'destructive',
                  onPress: async () => {
                    await remove(appliance.id);
                    onDone();
                  },
                },
              ])
            }
          />
        )}
      </ScrollView>
      <Button label={t.save} onPress={submit} disabled={saving} style={styles.save} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  save: { marginTop: 8, marginBottom: 12 },
});
