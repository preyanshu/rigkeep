import { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, diffDays, todayISO, type ISODate } from '@/engine/dates';
import type { EvaluatedTask } from '@/engine/evaluate';
import { formatMiles, relativeDay, sheetLine } from '@/format';
import { Rise } from '@/motion/Rise';
import type { LogResult } from '@/state/rig';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, radii, shadows } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { Icon } from './Icon';
import { IconBubble } from './IconBubble';
import { Roamy } from './Roamy';
import { Scene } from './scene/Scene';

const t = strings.log;
/** How far back a job can be dated. */
const MAX_BACKDATE_DAYS = 365 * 5;

type Props = {
  task: EvaluatedTask | null;
  onClose: () => void;
  onSaved: (result: LogResult) => void;
};

/** Log a job: date and trailer miles prefilled; cost, photo and note optional. */
export function LogSheet({ task, onClose, onSaved }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const sheetHeight = Math.min(662, height - insets.top - 24);
  return (
    <BottomSheet visible={task != null} onClose={onClose} height={sheetHeight}>
      {task && <LogForm key={task.instance.id} task={task} onClose={onClose} onSaved={onSaved} />}
    </BottomSheet>
  );
}

function LogForm({ task, onClose, onSaved }: { task: EvaluatedTask; onClose: () => void; onSaved: (r: LogResult) => void }) {
  const { width } = useWindowDimensions();
  const rig = useRig((s) => s.input?.rig ?? null);
  const preview = useRig((s) => s.preview);
  const logDone = useRig((s) => s.logDone);
  const before = useRig((s) => s.evaluation?.health ?? 0);
  const today = todayISO();

  const [date, setDate] = useState<ISODate>(today);
  const [miles, setMiles] = useState(rig && rig.miles > 0 ? formatMiles(rig.miles) : '');
  const [cost, setCost] = useState('');
  const [note, setNote] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const milesValue = miles.trim() ? Number(miles.replace(/[^\d]/g, '')) : null;
  const costCents = cost.trim() ? Math.round(Number(cost.replace(/[^\d.]/g, '')) * 100) : null;
  const after = useMemo(
    () => preview(task.instance.id, { date, miles: milesValue })?.health ?? before,
    [before, date, milesValue, preview, task.instance.id],
  );
  const from = Math.round(before);
  const to = Math.round(after);

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const result = await logDone({
        instanceId: task.instance.id,
        date,
        miles: milesValue,
        costCents: costCents != null && Number.isFinite(costCents) ? costCents : null,
        note: note.trim() || null,
        photoUri: photo,
      });
      onSaved(result);
    } catch {
      setSaving(false);
      Alert.alert(t.saveError);
    }
  };

  return (
    <View style={styles.form}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <IconBubble icon={task.template.icon} tone={task.template.tier} size="xl" />
          <View style={styles.flex}>
            <Text style={[type.title, styles.title]} accessibilityRole="header">
              {task.template.title}
            </Text>
            <Text style={[type.caption, styles.muted]}>{sheetLine(task)}</Text>
          </View>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={strings.common.close} style={styles.close}>
            <Icon name="close" size={20} />
          </Pressable>
        </View>

        <Rise index={3}>
          <View style={styles.fields}>
            <View style={styles.field}>
              <Text style={[type.body, styles.muted]}>{t.date}</Text>
              <View style={styles.dateRow}>
                <Pressable
                  onPress={() => setDate((d) => addDays(d, -1))}
                  disabled={diffDays(date, today) >= MAX_BACKDATE_DAYS}
                  accessibilityRole="button"
                  accessibilityLabel={t.earlierDay}
                  style={styles.dayBtn}
                >
                  <Icon name="back" size={18} color={colors.muted} />
                </Pressable>
                <Text style={styles.value} accessibilityLiveRegion="polite">
                  {relativeDay(date, today)}
                </Text>
                <Pressable
                  onPress={() => setDate((d) => addDays(d, 1))}
                  disabled={date === today}
                  accessibilityRole="button"
                  accessibilityLabel={t.laterDay}
                  accessibilityState={{ disabled: date === today }}
                  style={[styles.dayBtn, date === today && styles.dim]}
                >
                  <Icon name="forward" size={18} color={colors.muted} />
                </Pressable>
              </View>
            </View>
            <View style={styles.field}>
              <Text style={[type.body, styles.muted]} nativeID="milesLabel">
                {t.miles}
              </Text>
              <TextInput
                value={miles}
                onChangeText={(v) => {
                  const digits = v.replace(/[^\d]/g, '').slice(0, 7);
                  setMiles(digits ? formatMiles(Number(digits)) : '');
                }}
                placeholder={t.milesPlaceholder}
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                accessibilityLabel={t.miles}
                style={styles.input}
              />
            </View>
            <View style={[styles.field, styles.lastField]}>
              <Text style={[type.body, styles.muted]}>{t.cost}</Text>
              <TextInput
                value={cost}
                onChangeText={(v) => setCost(v.replace(/[^\d.]/g, '').slice(0, 9))}
                placeholder={t.optional}
                placeholderTextColor={colors.muted}
                keyboardType="decimal-pad"
                accessibilityLabel={t.cost}
                style={styles.input}
              />
            </View>
          </View>
        </Rise>

        {task.template.id === 'roof_inspection' && (
          <Button
            label={strings.seals.logLink}
            variant="ghost"
            icon="camera"
            onPress={() => {
              onClose();
              // Wait for the sheet's modal to finish closing: iOS can't present over a closing modal.
              setTimeout(() => router.push('/seal-check'), 450);
            }}
          />
        )}

        <Rise index={4} style={styles.row}>
          <Button label={photo ? t.changePhoto : t.addPhoto} variant="outline" icon="camera" onPress={pickPhoto} style={styles.flex} />
          <Button label={t.addNote} variant="outline" icon="note" onPress={() => setNoteOpen(true)} style={styles.flex} />
        </Rise>

        {photo && (
          <View style={styles.photoRow}>
            <Image source={{ uri: photo }} style={styles.photo} accessibilityIgnoresInvertColors />
            <Button label={t.removePhoto} variant="ghost" onPress={() => setPhoto(null)} />
          </View>
        )}
        {noteOpen && (
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={t.notePlaceholder}
            placeholderTextColor={colors.muted}
            multiline
            autoFocus={note.length === 0}
            accessibilityLabel={t.addNote}
            style={styles.note}
          />
        )}

        <Rise index={5} style={styles.preview}>
          <Scene
            time="day"
            width={width - 48}
            height={148}
            groundY={96}
            scale={0.263}
            horizonY={53}
            sun={{ cx: 300, cy: 48, r: 22 }}
            parallax={false}
            driving
          >
            <Roamy size={120} mood="cheer" style={{ position: 'absolute', left: ((width - 48) * 196) / 342, top: 52 }} />
            <View style={styles.previewText} accessible accessibilityLabel={`${t.fromTo(from, to)}`}>
              <Text style={type.stat}>{to > from ? t.gain(to - from) : t.stays}</Text>
              <Text style={type.captionStrong}>{t.fromTo(from, to)}</Text>
            </View>
          </Scene>
        </Rise>
      </ScrollView>
      <Button label={t.save} onPress={save} disabled={saving} style={styles.save} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { flex: 1 },
  scroll: { gap: 14, paddingBottom: 16 },
  flex: { flex: 1 },
  muted: { color: colors.muted },
  dim: { opacity: 0.35 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  title: { fontSize: 24, lineHeight: 27.6 },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.closeFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fields: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    boxShadow: shadows.card,
    paddingVertical: 4,
    paddingHorizontal: 18,
  },
  field: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  lastField: { borderBottomWidth: 0 },
  dateRow: { flexDirection: 'row', alignItems: 'center' },
  dayBtn: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  value: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  input: { width: 170, height: 44, textAlign: 'right', fontFamily: fonts.bold, fontSize: 16, color: colors.ink, padding: 0 },
  row: { flexDirection: 'row', gap: 10 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  photo: { width: 64, height: 64, borderRadius: 14 },
  note: {
    minHeight: 80,
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.line,
    padding: 14,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  preview: { height: 148, borderRadius: radii.card, overflow: 'hidden' },
  previewText: { position: 'absolute', left: 18, top: 16, gap: 2 },
  save: { marginTop: 8, marginBottom: 12 },
});
