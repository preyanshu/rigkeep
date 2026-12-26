import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DOC_KINDS, REMIND_OPTIONS, type Doc, type DocKind } from '@/binder/binder';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { DateField } from '@/components/DateField';
import { Icon } from '@/components/Icon';
import { PhotoStrip } from '@/components/PhotoStrip';
import { form } from '@/components/warranty/form';
import { addMonths, addYears, todayISO, type ISODate } from '@/engine/dates';
import { useBinder } from '@/state/binder';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const b = strings.binder;
const t = b.docs;

export type DocTarget = { doc: Doc | null };

/** A paper: registration, insurance, roadside help or an inspection, with its renewal. */
export function DocSheet({ target, onClose }: { target: DocTarget | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <BottomSheet visible={target != null} onClose={onClose} height={Math.min(720, height - insets.top - 24)}>
      {target && <DocForm key={target.doc?.id ?? 'new'} doc={target.doc} onDone={onClose} />}
    </BottomSheet>
  );
}

function DocForm({ doc, onDone }: { doc: Doc | null; onDone: () => void }) {
  const save = useBinder((x) => x.saveDoc);
  const remove = useBinder((x) => x.deleteDoc);
  const today = todayISO();
  const [kind, setKind] = useState<DocKind>(doc?.kind ?? 'registration');
  const [title, setTitle] = useState(doc?.title ?? t.kinds.registration);
  const [titleEdited, setTitleEdited] = useState(doc != null);
  const [provider, setProvider] = useState(doc?.provider ?? '');
  const [number, setNumber] = useState(doc?.number ?? '');
  const [phone, setPhone] = useState(doc?.phone ?? '');
  const [expiresOn, setExpiresOn] = useState<ISODate | null>(doc ? doc.expiresOn : addYears(today, 1));
  const [permanent, setPermanent] = useState(doc?.permanent ?? false);
  const [remindDays, setRemindDays] = useState(doc?.remindDays ?? 30);
  const [note, setNote] = useState(doc?.note ?? '');
  const [photos, setPhotos] = useState<string[]>(doc?.photos ?? []);
  const [saving, setSaving] = useState(false);

  const pickKind = (k: DocKind) => {
    setKind(k);
    if (!titleEdited) setTitle(t.kinds[k]);
  };

  const submit = async () => {
    setSaving(true);
    try {
      await save({
        id: doc?.id,
        kind,
        title: title.trim() || t.kinds[kind],
        provider: provider.trim() || null,
        number: number.trim() || null,
        phone: phone.trim() || null,
        expiresOn: permanent ? null : expiresOn,
        permanent,
        remindDays,
        note: note.trim() || null,
        photos,
      });
      onDone();
    } catch {
      setSaving(false);
      Alert.alert(b.saveError);
    }
  };

  const field = (label: string, value: string, set: (v: string) => void, placeholder: string, opts: { phone?: boolean; last?: boolean } = {}) => (
    <View style={[form.row, opts.last && form.last]}>
      <Text style={[type.body, form.muted]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={set}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={opts.phone ? 'phone-pad' : 'default'}
        accessibilityLabel={label}
        maxLength={60}
        style={form.input}
      />
    </View>
  );

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={form.wrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={form.header}>
          <Text style={type.title} accessibilityRole="header">
            {doc ? t.sheetEdit : t.sheetAdd}
          </Text>
          <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel={strings.common.close} style={form.close}>
            <Icon name="close" size={20} />
          </Pressable>
        </View>
        <View style={form.chips} accessibilityRole="radiogroup">
          {DOC_KINDS.map((k) => (
            <Chip key={k} kind="filter" label={t.kinds[k]} selected={k === kind} onPress={() => pickKind(k)} />
          ))}
        </View>
        <TextInput
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            setTitleEdited(true);
          }}
          placeholder={t.kinds[kind]}
          placeholderTextColor={colors.muted}
          accessibilityLabel={t.name}
          maxLength={50}
          style={form.title}
        />
        <View style={form.card}>
          {field(t.provider, provider, setProvider, t.providerPlaceholder)}
          {field(t.number, number, setNumber, t.numberPlaceholder)}
          {field(t.phone, phone, setPhone, t.phonePlaceholder, { phone: true, last: true })}
        </View>

        <View style={form.card}>
          <View style={[form.row, permanent && form.last]}>
            <View style={styles.flex}>
              <Text style={[type.body, form.muted]}>{t.permanent}</Text>
              {kind === 'registration' && <Text style={[type.caption, form.muted]}>{t.permanentSub}</Text>}
            </View>
            <Switch value={permanent} onValueChange={setPermanent} trackColor={{ true: colors.pine, false: colors.line }} accessibilityLabel={t.permanent} />
          </View>
          {!permanent &&
            (expiresOn ? (
              <DateField label={t.renews} value={expiresOn} onChange={setExpiresOn} min={addMonths(today, -24)} max={addYears(today, 10)} last />
            ) : (
              <View style={[form.row, form.last]}>
                <Button label={t.addDate} variant="ghost" compact onPress={() => setExpiresOn(addYears(today, 1))} />
              </View>
            ))}
        </View>
        {!permanent && expiresOn && (
          <>
            <Text style={type.captionStrong}>{t.remind}</Text>
            <View style={form.chips} accessibilityRole="radiogroup" accessibilityLabel={t.remind}>
              {REMIND_OPTIONS.map((d) => (
                <Chip key={d} kind="filter" label={t.remindValue(d)} selected={d === remindDays} onPress={() => setRemindDays(d)} />
              ))}
            </View>
          </>
        )}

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
        {doc && (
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
                    await remove(doc.id);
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
