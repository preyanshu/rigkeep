import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip, Tag } from '@/components/Chip';
import { TAB_BAR_HEIGHT } from '@/components/glass/GlassTabBar';
import { LogDetailSheet } from '@/components/history/LogDetailSheet';
import { SpendChart } from '@/components/history/SpendChart';
import { IconBubble } from '@/components/IconBubble';
import { Roamy } from '@/components/Roamy';
import { getDatabase } from '@/db/database';
import { listLogs, type LogEntry } from '@/db/repo';
import { month, todayISO } from '@/engine/dates';
import { templatesById } from '@/engine/seeds';
import type { HistoryCategory } from '@/engine/types';
import { formatMoney, shortDate } from '@/format';
import { serviceHistoryHtml } from '@/history/pdf';
import { categoriesIn, categoryOf, monthlySpend } from '@/history/spend';
import { Rise } from '@/motion/Rise';
import { useIsPro } from '@/state/pro';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, radii, shadows } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const t = strings.history;

/** History: six months of spending, filter by system, and every logged job. */
export default function History() {
  const insets = useSafeAreaInsets();
  const rigId = useRig((x) => x.input?.rig.id ?? null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [filter, setFilter] = useState<HistoryCategory | 'all'>('all');
  const [open, setOpen] = useState<LogEntry | null>(null);
  const today = todayISO();

  useFocusEffect(
    useCallback(() => {
      if (!rigId) return;
      let alive = true;
      getDatabase()
        .then((db) => listLogs(db, rigId))
        .then((list) => alive && setLogs(list));
      return () => {
        alive = false;
      };
    }, [rigId]),
  );

  const isPro = useIsPro();
  const rig = useRig((x) => x.input?.rig ?? null);
  const [exporting, setExporting] = useState(false);

  /** Pro: every log entry as a PDF in the share sheet. Free: the paywall. */
  const exportPdf = async () => {
    if (!isPro) {
      router.push({ pathname: '/paywall', params: { from: 'pdf' } });
      return;
    }
    if (!rig) return;
    setExporting(true);
    try {
      const { uri } = await Print.printToFileAsync({ html: serviceHistoryHtml(rig, logs, today) });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: strings.pdf.shareDialog });
    } catch {
      Alert.alert(strings.pdf.error);
    } finally {
      setExporting(false);
    }
  };

  const spend = useMemo(() => monthlySpend(logs, today), [logs, today]);
  const categories = useMemo(() => categoriesIn(logs), [logs]);
  const shown = filter === 'all' ? logs : logs.filter((l) => categoryOf(l) === filter);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.body, { paddingTop: insets.top + 13, paddingBottom: TAB_BAR_HEIGHT + Math.max(insets.bottom, 22) + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Rise index={1}>
            <Text style={type.title} accessibilityRole="header">
              {t.spentSince(strings.dates.monthsFull[month(spend.start) - 1] as string)}
            </Text>
          </Rise>
          <View style={styles.totalRow}>
            <Text style={styles.total}>{formatMoney(spend.total)}</Text>
            <Text style={[type.label, styles.muted, styles.jobs]}>{t.jobs(spend.count)}</Text>
          </View>
        </View>

        <Rise index={2} style={styles.chartCard}>
          <SpendChart bars={spend.bars} />
        </Rise>

        {categories.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipsScroll}>
            <Chip kind="filter" label={t.all} selected={filter === 'all'} onPress={() => setFilter('all')} />
            {categories.map((c) => (
              <Chip key={c} kind="filter" label={t.categories[c] as string} selected={filter === c} onPress={() => setFilter(c)} />
            ))}
          </ScrollView>
        )}

        {logs.length === 0 ? (
          <View style={styles.empty}>
            <Roamy size={120} mood="sleep" driving={false} />
            <Text style={type.title}>{t.emptyTitle}</Text>
            <Text style={[type.body, styles.muted, styles.center]}>{t.emptyBody}</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {shown.map((log, i) => {
              const template = log.templateId ? templatesById.get(log.templateId) : undefined;
              const cost = log.costCents != null ? formatMoney(log.costCents) : t.noCost;
              return (
                <Rise key={log.id} index={Math.min(4 + i, 10)}>
                  <Pressable
                    onPress={() => setOpen(log)}
                    style={styles.row}
                    accessibilityRole="button"
                    accessibilityLabel={`${log.title}, ${shortDate(log.doneOn)}, ${cost}`}
                  >
                    <IconBubble icon={template?.icon ?? 'check'} tone={template?.tier ?? 'routine'} size="md" />
                    <View style={styles.flex}>
                      <Text style={type.label} numberOfLines={1}>
                        {log.title}
                      </Text>
                      <Text style={[type.caption, styles.muted]}>{shortDate(log.doneOn)}</Text>
                    </View>
                    <Text style={styles.cost}>{cost}</Text>
                  </Pressable>
                </Rise>
              );
            })}
          </View>
        )}

        <Pressable
          onPress={exportPdf}
          disabled={exporting}
          style={styles.export}
          accessibilityRole="button"
          accessibilityLabel={isPro ? t.export : `${t.export}, ${strings.common.pro}`}
        >
          <IconBubble icon="document" size="md" />
          <Text style={[type.labelLarge, styles.flex]}>{t.export}</Text>
          {!isPro && <Tag tone="pro" label={strings.common.pro} style={styles.tagCenter} />}
        </Pressable>

        <Pressable
          onPress={() => router.push('/resale')}
          style={styles.export}
          accessibilityRole="button"
          accessibilityLabel={isPro ? strings.resale.entry : `${strings.resale.entry}, ${strings.common.pro}`}
          accessibilityHint={strings.resale.entrySub}
        >
          <IconBubble icon="star" size="md" />
          <View style={styles.flex}>
            <Text style={type.labelLarge}>{strings.resale.entry}</Text>
            <Text style={[type.caption, styles.muted]}>{strings.resale.entrySub}</Text>
          </View>
          {!isPro && <Tag tone="pro" label={strings.common.pro} style={styles.tagCenter} />}
        </Pressable>
      </ScrollView>

      <LogDetailSheet log={open} onClose={() => setOpen(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { gap: 16 },
  flex: { flex: 1, gap: 2 },
  muted: { color: colors.muted },
  center: { textAlign: 'center' },
  header: { paddingHorizontal: 24, gap: 2 },
  totalRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  total: { fontFamily: fonts.headingHeavy, fontSize: 64, lineHeight: 66, letterSpacing: 64 * -0.05, color: colors.ink },
  jobs: { paddingBottom: 8 },
  chartCard: {
    marginHorizontal: 16,
    backgroundColor: colors.white,
    borderRadius: radii.card,
    boxShadow: shadows.card,
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  chipsScroll: { flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 16 },
  list: { paddingHorizontal: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 },
  cost: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  empty: { alignItems: 'center', gap: 8, paddingHorizontal: 32, paddingVertical: 12 },
  export: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    paddingRight: 18,
    backgroundColor: colors.white,
    borderRadius: radii.card,
    boxShadow: shadows.card,
  },
  tagCenter: { alignSelf: 'center' },
});
