import { useMemo, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { Icon } from '@/components/Icon';
import { showJobLogged } from '@/components/useJobActions';
import { todayISO, type ISODate } from '@/engine/dates';
import { pickPhoto } from '@/rig/photoPick';
import { sealAreasFor, type SealAreaCheck, type SealState } from '@/rig/seals';
import { useRig } from '@/state/rig';
import { useSeals } from '@/state/seals';
import { strings } from '@/strings';
import { colors, radii, shadows, tierColors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const t = strings.seals;
const STATE_ICON = { ok: 'check', fix: 'alert', skipped: 'forward' } as const;
const STATE_COLOR = { ok: tierColors.routine.fg, fix: tierColors.critical.fg, skipped: colors.muted };

/** A guided seal check: one area at a time, a photo and a verdict each, then save. */
export default function SealCheck() {
  const insets = useSafeAreaInsets();
  const input = useRig((x) => x.input);
  const saveCheck = useSeals((x) => x.saveCheck);
  const areas = useMemo(() => {
    const slides = input?.components.find((c) => c.kind === 'slide_outs')?.state !== 'no';
    return sealAreasFor(input?.rig.type ?? 'travel_trailer', slides);
  }, [input]);

  const [step, setStep] = useState(0);
  const [results, setResults] = useState<SealAreaCheck[]>(() => areas.map((area) => ({ area, state: 'skipped', photo: null })));
  const [checkedOn, setCheckedOn] = useState<ISODate>(todayISO());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const finishing = step >= areas.length;
  const current = results[step];
  const touched = results.some((r) => r.photo || r.state !== 'skipped');

  const update = (patch: Partial<SealAreaCheck>) => setResults((all) => all.map((r, i) => (i === step ? { ...r, ...patch } : r)));
  const choose = (state: SealState) => {
    update({ state });
    setStep((s) => s + 1);
  };

  const close = () => {
    if (!touched) return router.back();
    Alert.alert(t.leaveTitle, t.leaveBody, [
      { text: t.keepGoing, style: 'cancel' },
      { text: t.stop, style: 'destructive', onPress: () => router.back() },
    ]);
  };

  const save = async () => {
    setSaving(true);
    try {
      const result = await saveCheck({ checkedOn, areas: results, note: note.trim() || null });
      if (router.canDismiss()) router.dismissAll();
      if (result) showJobLogged(result);
    } catch {
      setSaving(false);
      Alert.alert(t.saveError);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top > 30 ? 16 : insets.top + 8 }]}>
      <View style={styles.header}>
        {step > 0 ? (
          <Pressable onPress={() => setStep((s) => s - 1)} accessibilityRole="button" accessibilityLabel={strings.common.back} style={styles.round}>
            <Icon name="back" size={20} />
          </Pressable>
        ) : (
          <View style={styles.round} />
        )}
        <Text style={type.captionStrong} accessibilityLiveRegion="polite">
          {finishing ? t.finishTitle : t.step(step + 1, areas.length)}
        </Text>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={strings.common.close} style={styles.round}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${(Math.min(step, areas.length) / areas.length) * 100}%` }]} />
      </View>

      {!finishing && current ? (
        <View style={[styles.body, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.titles}>
            <Text style={type.h1} accessibilityRole="header">
              {t.areas[current.area].title}
            </Text>
            <Text style={[type.body, styles.muted]}>{t.areas[current.area].tip}</Text>
          </View>
          <Pressable
            onPress={async () => {
              const uri = await pickPhoto();
              if (uri) update({ photo: uri });
            }}
            accessibilityRole="button"
            accessibilityLabel={current.photo ? t.retakePhoto : t.takePhoto}
            style={styles.photoBox}
          >
            {current.photo ? (
              <Image source={{ uri: current.photo }} style={styles.photo} accessibilityIgnoresInvertColors />
            ) : (
              <View style={styles.photoEmpty}>
                <Icon name="camera" size={34} color={colors.muted} />
                <Text style={[type.label, styles.muted]}>{t.takePhoto}</Text>
              </View>
            )}
          </Pressable>
          <View style={styles.choices}>
            <Button label={t.ok} icon="check" variant="dark" onPress={() => choose('ok')} style={styles.flex} />
            <Button label={t.fix} icon="alert" variant="outline" onPress={() => choose('fix')} style={styles.flex} />
          </View>
          <Button label={t.skip} variant="ghost" onPress={() => choose('skipped')} />
        </View>
      ) : (
        <View style={styles.flex}>
          <ScrollView contentContainerStyle={styles.finish} keyboardShouldPersistTaps="handled">
            <View style={styles.card}>
              {results.map((r, i) => (
                <Pressable
                  key={r.area}
                  onPress={() => setStep(i)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.areas[r.area].title}. ${t.states[r.state]}`}
                  style={[styles.row, i === results.length - 1 && styles.last]}
                >
                  {r.photo ? <Image source={{ uri: r.photo }} style={styles.thumb} /> : <View style={[styles.thumb, styles.thumbEmpty]} />}
                  <Text style={[type.label, styles.flex]}>{t.areas[r.area].title}</Text>
                  <Icon name={STATE_ICON[r.state]} size={18} color={STATE_COLOR[r.state]} />
                  <Text style={[type.caption, { color: STATE_COLOR[r.state] }]}>{t.states[r.state]}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.card}>
              <DateField label={t.date} value={checkedOn} onChange={setCheckedOn} last />
            </View>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder={t.notePlaceholder}
              placeholderTextColor={colors.muted}
              multiline
              accessibilityLabel={t.notePlaceholder}
              style={styles.note}
            />
          </ScrollView>
          <Button label={t.save} onPress={save} disabled={saving} style={[styles.save, { marginBottom: insets.bottom + 12 }]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  muted: { color: colors.muted },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.closeFill, alignItems: 'center', justifyContent: 'center' },
  track: { height: 6, marginHorizontal: 24, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.pine },
  body: { flex: 1, paddingHorizontal: 24, paddingTop: 20, gap: 16 },
  titles: { gap: 6 },
  photoBox: { flex: 1, minHeight: 200, borderRadius: radii.card, overflow: 'hidden', backgroundColor: colors.white, boxShadow: shadows.card },
  photo: { width: '100%', height: '100%' },
  photoEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.line, borderRadius: radii.card },
  choices: { flexDirection: 'row', gap: 10 },
  finish: { padding: 16, gap: 14 },
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, paddingHorizontal: 18, paddingVertical: 4 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  last: { borderBottomWidth: 0 },
  thumb: { width: 40, height: 40, borderRadius: 10 },
  thumbEmpty: { backgroundColor: colors.closeFill },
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
  save: { marginHorizontal: 16, marginTop: 8 },
});
