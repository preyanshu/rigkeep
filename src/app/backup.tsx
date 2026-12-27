import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getBackupStatus, pickBackup, restoreBackup, shareBackup, type BackupStatus } from '@/backup/backup';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Roamy } from '@/components/Roamy';
import { todayISO } from '@/engine/dates';
import { fullDate, relativeDay } from '@/format';
import { flushDraft, useOnboarding } from '@/onboarding/store';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.backup;

const showError = (e: { title: string; body: string }) => Alert.alert(e.title, e.body);

/** Back up the whole log to a file, or restore one (also reachable from Welcome). */
export default function BackupScreen() {
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [busy, setBusy] = useState<'backup' | 'restore' | null>(null);

  const refresh = useCallback(() => {
    getBackupStatus().then(setStatus, () => setStatus(null));
  }, []);
  useFocusEffect(refresh);

  const backUp = async () => {
    setBusy('backup');
    try {
      if (!(await shareBackup())) showError(t.errors.share);
      // Re-plan reminders so a pending backup nudge goes away.
      else await useRig.getState().load();
    } catch {
      showError(t.errors.failed);
    } finally {
      setBusy(null);
      refresh();
    }
  };

  const restore = async () => {
    setBusy('restore');
    try {
      const picked = await pickBackup();
      if (!picked.ok) {
        if (picked.reason !== 'canceled') showError(t.errors[picked.reason]);
        return;
      }
      const { summary } = picked;
      const confirmed = await new Promise<boolean>((resolve) =>
        Alert.alert(
          t.confirmTitle(fullDate(summary.createdOn)),
          t.confirmBody(summary.rigNames.join(', '), t.counts(summary.rigNames.length, summary.jobs, summary.photos)),
          [
            { text: t.cancel, style: 'cancel', onPress: () => resolve(false) },
            { text: t.confirmRestore, style: 'destructive', onPress: () => resolve(true) },
          ],
          { cancelable: true, onDismiss: () => resolve(false) },
        ),
      );
      if (!confirmed) return;
      // A setup draft still being saved must not land after the restore.
      await flushDraft();
      await restoreBackup(picked.backup);
      // Fresh state everywhere: no leftover setup draft, the restored rig loaded.
      useOnboarding.getState().reset();
      await useRig.getState().load();
      Alert.alert(t.restoredTitle, t.restoredBody);
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    } catch {
      showError(t.errors.failed);
    } finally {
      setBusy(null);
      refresh();
    }
  };

  const today = todayISO();
  const hasData = (status?.rigs ?? 0) > 0;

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
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]}>
        <Roamy size={110} mood="happy" still />
        <Text style={[type.body, styles.muted]}>{t.intro}</Text>

        {hasData && status && (
          <Card>
            <View style={styles.status}>
              <Text style={type.title}>
                {status.lastBackupAt ? t.last(relativeDay(todayISO(new Date(status.lastBackupAt)), today)) : t.lastNever}
              </Text>
              <Text style={[type.caption, styles.muted]}>{t.counts(status.rigs, status.jobs, status.photos)}</Text>
            </View>
            <Button
              label={busy === 'backup' ? t.working : t.backUp}
              icon="share"
              disabled={busy != null}
              accessibilityHint={t.backUpHint}
              onPress={backUp}
            />
          </Card>
        )}

        <View style={styles.section}>
          <Text style={type.title} accessibilityRole="header">
            {t.restoreTitle}
          </Text>
          <Text style={[type.body, styles.muted]}>{t.restoreBody}</Text>
        </View>
        <Button label={busy === 'restore' ? t.working : t.restore} variant="outline" icon="download" disabled={busy != null} onPress={restore} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 8 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.closeFill, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 24, gap: 16 },
  status: { gap: 4 },
  section: { gap: 6, marginTop: 8 },
  muted: { color: colors.muted },
});
