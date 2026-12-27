import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { DateField } from '@/components/DateField';
import { Icon } from '@/components/Icon';
import { maxDate, todayISO, type ISODate } from '@/engine/dates';
import { photoFileUri } from '@/photos';
import { useWarranty } from '@/state/warranty';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { foundWhileCovered, ISSUE_STATUSES, type Coverage, type Issue, type IssueStatus } from '@/warranty/warranty';
import { form } from './form';

const t = strings.warranty.issues;
const MAX_PHOTOS = 4;

const rank = (s: IssueStatus) => ISSUE_STATUSES.indexOf(s);
const isClosed = (s: IssueStatus) => s === 'fixed' || s === 'denied';
/** A photo already stored (relative path) or just picked (file URI). */
const photoUri = (p: string) => (p.startsWith('log-photos/') ? photoFileUri(p) : p);

/** Editing an issue, or a new one (optionally prefilled, e.g. from a seal check). */
export type IssueTarget = { issue: Issue | null; draft?: { title: string; foundOn: ISODate; photos: string[] } };

/** Add or edit an issue: what, when found, photos, and its claim's progress. */
export function IssueSheet({ target, coverages, onClose }: { target: IssueTarget | null; coverages: readonly Coverage[]; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <BottomSheet visible={target != null} onClose={onClose} height={Math.min(720, height - insets.top - 24)}>
      {target && <IssueForm key={target.issue?.id ?? 'new'} issue={target.issue} draft={target.draft} coverages={coverages} onDone={onClose} />}
    </BottomSheet>
  );
}

function IssueForm({
  issue,
  draft,
  coverages,
  onDone,
}: {
  issue: Issue | null;
  draft?: IssueTarget['draft'];
  coverages: readonly Coverage[];
  onDone: () => void;
}) {
  const save = useWarranty((x) => x.saveIssue);
  const remove = useWarranty((x) => x.deleteIssue);
  const today = todayISO();
  // A new issue goes under the coverage in force today, when there's exactly one obvious pick.
  const inForce = coverages.filter((c) => c.startsOn <= today && c.endsOn >= today);
  const [title, setTitle] = useState(issue?.title ?? draft?.title ?? '');
  const [foundOn, setFoundOn] = useState<ISODate>(issue?.foundOn ?? draft?.foundOn ?? today);
  const [warrantyId, setWarrantyId] = useState<string | null>(issue ? issue.warrantyId : inForce.length === 1 ? (inForce[0]?.id ?? null) : null);
  const [status, setStatus] = useState<IssueStatus>(issue?.status ?? 'found');
  const [reportedOn, setReportedOn] = useState<ISODate | null>(issue?.reportedOn ?? null);
  const [resolvedOn, setResolvedOn] = useState<ISODate | null>(issue?.resolvedOn ?? null);
  const [claim, setClaim] = useState(issue?.claimNumber ?? '');
  const [note, setNote] = useState(issue?.note ?? '');
  // Prefilled photos come in as file URIs, so saving copies them: the issue never shares a file.
  const [photos, setPhotos] = useState<string[]>(issue?.photos ?? draft?.photos ?? []);
  const [saving, setSaving] = useState(false);

  const pickStatus = (s: IssueStatus) => {
    setStatus(s);
    // Moving past Found fills the dates in, starting from today; they stay editable.
    if (rank(s) >= rank('reported') && !reportedOn) setReportedOn(maxDate(foundOn, today));
    if (isClosed(s) && !resolvedOn) setResolvedOn(today);
  };

  const addPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    const uri = res.canceled ? null : res.assets[0]?.uri;
    if (uri) setPhotos((p) => [...p, uri].slice(0, MAX_PHOTOS));
  };

  const submit = async () => {
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const reported = rank(status) >= rank('reported');
      await save({
        id: issue?.id,
        warrantyId,
        title: title.trim(),
        note: note.trim() || null,
        foundOn,
        reportedOn: reported ? maxDate(reportedOn ?? today, foundOn) : null,
        claimNumber: claim.trim() || null,
        status,
        resolvedOn: isClosed(status) ? (resolvedOn ?? today) : null,
        photos,
      });
      onDone();
    } catch {
      setSaving(false);
      Alert.alert(t.saveError);
    }
  };

  const confirmDelete = () =>
    Alert.alert(t.deleteTitle, t.deleteBody, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.confirmDelete,
        style: 'destructive',
        onPress: async () => {
          if (issue) await remove(issue.id);
          onDone();
        },
      },
    ]);

  const outside = foundWhileCovered({ foundOn, warrantyId }, coverages) === false;

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={form.wrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={form.header}>
          <Text style={type.title} accessibilityRole="header">
            {issue ? t.sheetEdit : t.sheetAdd}
          </Text>
          <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel={strings.common.close} style={form.close}>
            <Icon name="close" size={20} />
          </Pressable>
        </View>

        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={t.whatPlaceholder}
          placeholderTextColor={colors.muted}
          accessibilityLabel={t.what}
          maxLength={80}
          autoFocus={!issue && !draft}
          style={form.title}
        />

        <View style={form.card}>
          <DateField label={t.found} value={foundOn} onChange={setFoundOn} last={rank(status) < rank('reported')} />
          {rank(status) >= rank('reported') && (
            <>
              <DateField label={t.reported} value={reportedOn ?? today} onChange={setReportedOn} min={foundOn} />
              <View style={[form.row, !isClosed(status) && form.last]}>
                <Text style={[type.body, form.muted]}>{t.claimNumber}</Text>
                <TextInput
                  value={claim}
                  onChangeText={setClaim}
                  placeholder={t.claimPlaceholder}
                  placeholderTextColor={colors.muted}
                  autoCapitalize="characters"
                  accessibilityLabel={t.claimNumber}
                  maxLength={30}
                  style={form.input}
                />
              </View>
            </>
          )}
          {isClosed(status) && <DateField label={t.resolved} value={resolvedOn ?? today} onChange={setResolvedOn} min={foundOn} last />}
        </View>

        <Text style={type.captionStrong}>{t.status}</Text>
        <View style={form.chips} accessibilityRole="radiogroup" accessibilityLabel={t.status}>
          {ISSUE_STATUSES.map((s) => (
            <Chip key={s} kind="filter" label={t.statuses[s]} selected={s === status} onPress={() => pickStatus(s)} />
          ))}
        </View>

        {coverages.length > 0 && (
          <>
            <Text style={type.captionStrong}>{t.coverage}</Text>
            <View style={form.chips} accessibilityRole="radiogroup" accessibilityLabel={t.coverage}>
              {coverages.map((c) => (
                <Chip key={c.id} kind="filter" label={c.title} selected={c.id === warrantyId} onPress={() => setWarrantyId(c.id)} />
              ))}
              <Chip kind="filter" label={t.noCoverage} selected={warrantyId == null} onPress={() => setWarrantyId(null)} />
            </View>
            {outside && <Text style={[type.caption, form.danger]}>{t.outsideCoverage}</Text>}
          </>
        )}

        <View style={styles.photos}>
          {photos.map((p, i) => (
            <View key={p} style={styles.photoWrap}>
              <Image source={{ uri: photoUri(p) }} style={styles.photo} accessibilityLabel={t.photoA11y(i + 1)} accessibilityIgnoresInvertColors />
              <Pressable
                onPress={() => setPhotos((all) => all.filter((x) => x !== p))}
                accessibilityRole="button"
                accessibilityLabel={t.removePhoto(i + 1)}
                hitSlop={8}
                style={styles.remove}
              >
                <Icon name="close" size={12} color={colors.white} />
              </Pressable>
            </View>
          ))}
          {photos.length < MAX_PHOTOS && (
            <Pressable onPress={addPhoto} accessibilityRole="button" accessibilityLabel={t.addPhoto} style={[styles.photo, styles.add]}>
              <Icon name="camera" size={22} color={colors.muted} />
            </Pressable>
          )}
        </View>

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={t.notePlaceholder}
          placeholderTextColor={colors.muted}
          multiline
          accessibilityLabel={t.notePlaceholder}
          style={form.note}
        />

        {issue && <Button label={t.delete} variant="ghost" ghostColor="#9A2E10" onPress={confirmDelete} />}
      </ScrollView>
      <Button
        label={t.save}
        onPress={submit}
        disabled={saving || !title.trim()}
        variant={title.trim() ? 'primary' : 'muted'}
        style={styles.save}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoWrap: { position: 'relative' },
  photo: { width: 72, height: 72, borderRadius: 16 },
  add: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  remove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  save: { marginTop: 8, marginBottom: 12 },
});
