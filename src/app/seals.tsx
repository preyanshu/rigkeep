import { useCallback, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Tag } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { IssueSheet, type IssueTarget } from '@/components/warranty/IssueSheet';
import { todayISO } from '@/engine/dates';
import { fullDate } from '@/format';
import { photoFileUri } from '@/photos';
import { sealRecord, sealSummary, sortChecks, type SealCheck } from '@/rig/seals';
import { shareSealRecord } from '@/rig/shareSeals';
import { useRig } from '@/state/rig';
import { useSeals } from '@/state/seals';
import { useWarranty } from '@/state/warranty';
import { strings } from '@/strings';
import { colors, radii, shadows, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.seals;

/** Seal checks: the record, each dated check with photos, and a PDF for warranty claims. */
export default function Seals() {
  const insets = useSafeAreaInsets();
  const rig = useRig((x) => x.input?.rig ?? null);
  const checks = useSeals((x) => x.checks);
  const coverages = useWarranty((x) => x.data?.coverages ?? []);
  const [open, setOpen] = useState<SealCheck | null>(null);
  const [issue, setIssue] = useState<IssueTarget | null>(null);
  const [sharing, setSharing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      useSeals.getState().load().catch(() => undefined);
      useWarranty.getState().load().catch(() => undefined);
    }, []),
  );

  const sorted = sortChecks(checks);
  const record = sealRecord(checks, todayISO());

  const share = async () => {
    if (!rig) return;
    setSharing(true);
    try {
      await shareSealRecord(rig, checks);
    } catch {
      Alert.alert(t.shareError);
    } finally {
      setSharing(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top > 30 ? 16 : insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={type.h1} accessibilityRole="header">
          {t.title}
        </Text>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={strings.common.close} style={styles.close}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
        <Text style={[type.body, styles.muted, styles.pad]}>{t.intro}</Text>

        <View style={[styles.record, { backgroundColor: record.regular ? tierColors.routine.bg : tierColors.seasonal.bg }]}>
          <Icon name={record.regular ? 'check' : 'clock'} size={20} color={record.regular ? tierColors.routine.fg : tierColors.seasonal.fg} />
          <View style={styles.flex}>
            <Text style={[type.label, { color: record.regular ? tierColors.routine.fg : tierColors.seasonal.fg }]}>
              {!record.lastOn ? t.recordNone : record.regular ? t.recordGood : t.recordGap(record.longestGap)}
            </Text>
            <Text style={[type.caption, { color: record.regular ? tierColors.routine.fg : tierColors.seasonal.fg }]}>
              {record.regular ? t.recordGoodSub : t.recordGapSub}
            </Text>
          </View>
        </View>

        <Button label={t.start} icon="camera" onPress={() => router.push('/seal-check')} />

        {sorted.map((c) => {
          const s = sealSummary(c);
          const thumbs = c.areas.filter((a) => a.photo).slice(0, 4);
          return (
            <Pressable
              key={c.id}
              onPress={() => setOpen(c)}
              accessibilityRole="button"
              accessibilityLabel={`${fullDate(c.checkedOn)}. ${t.summary(s.ok, s.fix, s.photos)}`}
              style={({ pressed }) => [styles.card, { transform: [{ scale: pressed ? 0.99 : 1 }] }]}
            >
              <View style={styles.cardTop}>
                <View style={styles.flex}>
                  <Text style={type.label}>{fullDate(c.checkedOn)}</Text>
                  <Text style={[type.caption, styles.muted]}>{t.summary(s.ok, s.fix, s.photos)}</Text>
                </View>
                {s.fix > 0 && <Tag tone="seasonal" label={t.states.fix} />}
              </View>
              {thumbs.length > 0 && (
                <View style={styles.thumbs}>
                  {thumbs.map((a) => (
                    <Image key={a.area} source={{ uri: photoFileUri(a.photo as string) }} style={styles.thumb} accessibilityIgnoresInvertColors />
                  ))}
                </View>
              )}
            </Pressable>
          );
        })}

        {checks.length > 0 && (
          <Button label={sharing ? strings.backup.working : t.share} variant="outline" icon="share" disabled={sharing} onPress={share} />
        )}
      </ScrollView>

      <CheckSheet
        check={open}
        onClose={() => setOpen(null)}
        onIssue={(draft) => {
          setOpen(null);
          // Open the issue sheet once this one has finished closing.
          setTimeout(() => setIssue({ issue: null, draft }), 450);
        }}
      />
      <IssueSheet target={issue} coverages={coverages} onClose={() => setIssue(null)} />
    </View>
  );
}

function CheckSheet({
  check,
  onClose,
  onIssue,
}: {
  check: SealCheck | null;
  onClose: () => void;
  onIssue: (draft: NonNullable<IssueTarget['draft']>) => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const remove = useSeals((x) => x.deleteCheck);
  return (
    <BottomSheet visible={check != null} onClose={onClose} height={Math.min(700, height - insets.top - 24)}>
      {check && (
        <ScrollView contentContainerStyle={styles.sheet} showsVerticalScrollIndicator={false}>
          <View style={styles.cardTop}>
            <Text style={[type.title, styles.flex]} accessibilityRole="header">
              {t.detailTitle(fullDate(check.checkedOn))}
            </Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={strings.common.close} style={styles.close}>
              <Icon name="close" size={20} />
            </Pressable>
          </View>
          {check.note && <Text style={type.body}>{check.note}</Text>}
          {check.areas.map((a) => (
            <View key={a.area} style={styles.area}>
              {a.photo ? (
                <Image source={{ uri: photoFileUri(a.photo) }} style={styles.big} accessibilityLabel={t.areas[a.area].title} accessibilityIgnoresInvertColors />
              ) : null}
              <View style={styles.cardTop}>
                <Text style={[type.label, styles.flex]}>{t.areas[a.area].title}</Text>
                <Tag tone={a.state === 'ok' ? 'routine' : a.state === 'fix' ? 'critical' : 'neutral'} label={t.states[a.state]} />
              </View>
              {a.state === 'fix' && (
                <Button
                  label={t.toIssue}
                  variant="outline"
                  compact
                  icon="shield"
                  onPress={() =>
                    onIssue({
                      title: t.issueTitle(t.areas[a.area].title),
                      foundOn: check.checkedOn,
                      photos: a.photo ? [photoFileUri(a.photo)] : [],
                    })
                  }
                />
              )}
            </View>
          ))}
          <Button
            label={t.delete}
            variant="ghost"
            ghostColor="#9A2E10"
            onPress={() =>
              Alert.alert(t.deleteTitle, t.deleteBody, [
                { text: t.cancel, style: 'cancel' },
                {
                  text: t.confirmDelete,
                  style: 'destructive',
                  onPress: async () => {
                    await remove(check.id);
                    onClose();
                  },
                },
              ])
            }
          />
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 8 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.closeFill, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  pad: { paddingHorizontal: 8 },
  flex: { flex: 1, gap: 2 },
  muted: { color: colors.muted },
  record: { flexDirection: 'row', gap: 12, borderRadius: 20, padding: 16 },
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, padding: 16, gap: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumbs: { flexDirection: 'row', gap: 8 },
  thumb: { width: 56, height: 56, borderRadius: 12 },
  sheet: { gap: 16, paddingBottom: 24 },
  area: { gap: 8 },
  big: { width: '100%', height: 200, borderRadius: 18 },
});
