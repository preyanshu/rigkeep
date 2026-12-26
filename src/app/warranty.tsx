import { useCallback, useState, type ReactNode } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Tag, type TagTone } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { CoverageSheet, type CoverageTarget } from '@/components/warranty/CoverageSheet';
import { IssueSheet, type IssueTarget } from '@/components/warranty/IssueSheet';
import { PurchaseSheet } from '@/components/warranty/PurchaseSheet';
import { todayISO } from '@/engine/dates';
import { fullDate, shortDate } from '@/format';
import { useRig } from '@/state/rig';
import { useWarranty } from '@/state/warranty';
import { strings } from '@/strings';
import { colors, radii, shadows, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { timeLeft } from '@/warranty/row';
import { shareWarrantyIssues } from '@/warranty/share';
import {
  coverageStatus,
  isOpen,
  reportBy,
  sortIssues,
  warrantyAlerts,
  type Issue,
  type Purchase,
  type WarrantyAlert,
} from '@/warranty/warranty';

const t = strings.warranty;

const STATUS_TONE: Record<Issue['status'], TagTone> = {
  found: 'critical',
  reported: 'seasonal',
  approved: 'seasonal',
  fixed: 'routine',
  denied: 'neutral',
};

/** Warranty: purchase, each coverage and its time left, and the issue list for the dealer. */
export default function WarrantyScreen() {
  const insets = useSafeAreaInsets();
  const rig = useRig((x) => x.input?.rig ?? null);
  const data = useWarranty((x) => x.data);
  const load = useWarranty((x) => x.load);
  const setPurchase = useWarranty((x) => x.setPurchase);
  const [purchaseEdit, setPurchaseEdit] = useState<Purchase | null>(null);
  const [coverageTarget, setCoverageTarget] = useState<CoverageTarget | null>(null);
  const [issueTarget, setIssueTarget] = useState<IssueTarget | null>(null);
  const [sharing, setSharing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => undefined);
    }, [load]),
  );

  const today = todayISO();
  const purchase = data?.purchase ?? { purchasedOn: null, dealerName: null, dealerPhone: null, registered: false };
  const coverages = data?.coverages ?? [];
  const issues = sortIssues(data?.issues ?? []);
  const alerts = data ? warrantyAlerts(data, today) : [];

  const share = async () => {
    if (!rig || !data) return;
    setSharing(true);
    try {
      await shareWarrantyIssues(rig, data);
    } catch {
      Alert.alert(t.shareError);
    } finally {
      setSharing(false);
    }
  };

  const openAlert = (a: WarrantyAlert) => {
    if (a.kind === 'report') setIssueTarget({ issue: issues.find((i) => i.id === a.issueId) ?? null });
    if (a.kind === 'ending') setCoverageTarget({ coverage: coverages.find((c) => c.id === a.coverageId) ?? null, defaultStart: today });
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
        {alerts.map((a) => (
          <AlertCard
            key={a.kind === 'register' ? 'register' : a.kind === 'report' ? `r-${a.issueId}` : `e-${a.coverageId}`}
            alert={a}
            onPress={() => openAlert(a)}
            onRegistered={() => setPurchase({ ...purchase, registered: true })}
          />
        ))}

        <Text style={[type.section, styles.heading]} accessibilityRole="header">
          {t.purchase.title}
        </Text>
        <Pressable
          onPress={() => setPurchaseEdit(purchase)}
          accessibilityRole="button"
          accessibilityHint={t.purchase.edit}
          style={({ pressed }) => [styles.card, { transform: [{ scale: pressed ? 0.99 : 1 }] }]}
        >
          <InfoRow label={t.purchase.boughtOn} value={purchase.purchasedOn ? fullDate(purchase.purchasedOn) : t.purchase.notSet} />
          <InfoRow
            label={t.purchase.dealer}
            value={purchase.dealerName ?? t.purchase.notSet}
            action={
              purchase.dealerPhone ? (
                <Pressable
                  onPress={() => Linking.openURL(`tel:${purchase.dealerPhone?.replace(/[^\d+]/g, '')}`)}
                  accessibilityRole="button"
                  accessibilityLabel={t.purchase.call(purchase.dealerName ?? t.purchase.dealer)}
                  hitSlop={8}
                  style={styles.call}
                >
                  <Icon name="phone" size={16} color={tierColors.routine.fg} />
                </Pressable>
              ) : null
            }
          />
          <InfoRow label={t.purchase.registered} value={purchase.registered ? t.purchase.yes : t.purchase.no} last />
        </Pressable>

        <Text style={[type.section, styles.heading]} accessibilityRole="header">
          {t.coverage.title}
        </Text>
        {coverages.length === 0 && <Text style={[type.body, styles.muted, styles.pad]}>{t.coverage.empty}</Text>}
        {coverages.map((c) => {
          const s = coverageStatus(c, today);
          const line =
            s.state === 'ended'
              ? t.coverage.endedOn(fullDate(c.endsOn))
              : s.state === 'upcoming'
                ? t.coverage.startsOn(fullDate(c.startsOn))
                : `${t.coverage.left(timeLeft(s.daysLeft))} · ${t.coverage.endsOn(shortDate(c.endsOn))}`;
          const fill = s.state === 'ending' ? tierColors.seasonal.fg : s.state === 'ended' ? colors.muted : tierColors.routine.fg;
          return (
            <Pressable
              key={c.id}
              onPress={() => setCoverageTarget({ coverage: c, defaultStart: c.startsOn })}
              accessibilityRole="button"
              accessibilityLabel={`${c.title}. ${line}`}
              style={({ pressed }) => [styles.card, styles.coverage, { transform: [{ scale: pressed ? 0.99 : 1 }] }]}
            >
              <View style={styles.rowTop}>
                <View style={styles.flex}>
                  <Text style={type.label}>{c.title}</Text>
                  {c.provider && <Text style={[type.caption, styles.muted]}>{c.provider}</Text>}
                </View>
                {s.state === 'ending' && <Tag tone="seasonal" label={strings.common.soon} />}
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.round((1 - s.used) * 100)}%`, backgroundColor: fill }]} />
              </View>
              <Text style={[type.caption, styles.muted]}>{line}</Text>
            </Pressable>
          );
        })}
        <Button
          label={t.coverage.add}
          variant="outline"
          icon="plus"
          onPress={() => setCoverageTarget({ coverage: null, defaultStart: purchase.purchasedOn ?? today })}
        />

        <Text style={[type.section, styles.heading]} accessibilityRole="header">
          {t.issues.title}
        </Text>
        {issues.length === 0 && <Text style={[type.body, styles.muted, styles.pad]}>{t.issues.empty}</Text>}
        {issues.map((i) => (
          <IssueRow key={i.id} issue={i} onPress={() => setIssueTarget({ issue: i })} />
        ))}
        <Button label={t.issues.add} icon="plus" onPress={() => setIssueTarget({ issue: null })} />
        {issues.length > 0 && (
          <Button
            label={sharing ? strings.backup.working : t.share}
            variant="outline"
            icon="share"
            disabled={sharing}
            accessibilityHint={t.shareHint}
            onPress={share}
          />
        )}
      </ScrollView>

      <PurchaseSheet purchase={purchaseEdit} onClose={() => setPurchaseEdit(null)} />
      <CoverageSheet target={coverageTarget} onClose={() => setCoverageTarget(null)} />
      <IssueSheet target={issueTarget} coverages={coverages} onClose={() => setIssueTarget(null)} />
    </View>
  );
}

function InfoRow({ label, value, action, last = false }: { label: string; value: string; action?: ReactNode; last?: boolean }) {
  return (
    <View style={[styles.info, last && styles.infoLast]}>
      <Text style={[type.body, styles.muted]}>{label}</Text>
      <View style={styles.infoValue}>
        <Text style={type.label} numberOfLines={1}>
          {value}
        </Text>
        {action}
      </View>
    </View>
  );
}

function IssueRow({ issue, onPress }: { issue: Issue; onPress: () => void }) {
  const s = t.issues;
  const by = reportBy(issue);
  const line = !isOpen(issue)
    ? s.closedLine(s.statuses[issue.status], shortDate(issue.resolvedOn ?? issue.foundOn))
    : [
        issue.reportedOn ? s.reportedLine(shortDate(issue.reportedOn)) : s.foundLine(shortDate(issue.foundOn)),
        by ? s.reportBy(shortDate(by)) : null,
        issue.claimNumber ? s.claim(issue.claimNumber) : null,
      ]
        .filter(Boolean)
        .join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${issue.title}. ${s.statuses[issue.status]}. ${line}`}
      style={({ pressed }) => [styles.card, styles.issue, !isOpen(issue) && styles.closed, { transform: [{ scale: pressed ? 0.99 : 1 }] }]}
    >
      <View style={styles.flex}>
        <Text style={type.label} numberOfLines={2}>
          {issue.title}
        </Text>
        <Text style={[type.caption, styles.muted]} numberOfLines={2}>
          {line}
        </Text>
      </View>
      {issue.photos.length > 0 && (
        <View style={styles.count}>
          <Icon name="camera" size={14} color={colors.muted} />
          <Text style={[type.caption, styles.muted]}>{issue.photos.length}</Text>
        </View>
      )}
      <Tag tone={STATUS_TONE[issue.status]} label={s.statuses[issue.status]} />
    </Pressable>
  );
}

function AlertCard({ alert, onPress, onRegistered }: { alert: WarrantyAlert; onPress: () => void; onRegistered: () => void }) {
  const a = t.alerts;
  const late = alert.daysLeft < 0;
  const title =
    alert.kind === 'register'
      ? late
        ? a.registerLate(shortDate(alert.by))
        : a.register(shortDate(alert.by))
      : alert.kind === 'report'
        ? late
          ? a.reportLate(alert.title, shortDate(alert.by))
          : a.report(alert.title, shortDate(alert.by))
        : a.ending(alert.title, shortDate(alert.endsOn));
  const sub = alert.kind === 'register' ? a.registerSub : alert.kind === 'report' ? a.reportSub : a.endingSub;
  const tone = alert.kind === 'ending' ? tierColors.seasonal : tierColors.critical;
  return (
    <Pressable
      onPress={alert.kind === 'register' ? undefined : onPress}
      accessibilityRole={alert.kind === 'register' ? undefined : 'button'}
      style={[styles.alert, { backgroundColor: tone.bg }]}
    >
      <Icon name="alert" size={20} color={tone.fg} />
      <View style={styles.flex}>
        <Text style={[type.label, { color: tone.fg }]}>{title}</Text>
        <Text style={[type.caption, { color: tone.fg }]}>{sub}</Text>
        {alert.kind === 'register' && (
          <Button label={a.markRegistered} variant="outline" compact onPress={onRegistered} style={styles.alertBtn} />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 8 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.closeFill, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  heading: { marginTop: 12, paddingHorizontal: 8 },
  pad: { paddingHorizontal: 8 },
  flex: { flex: 1, gap: 2 },
  muted: { color: colors.muted },
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, paddingHorizontal: 18, paddingVertical: 4 },
  info: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  infoLast: { borderBottomWidth: 0 },
  infoValue: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  call: { width: 32, height: 32, borderRadius: 16, backgroundColor: tierColors.routine.bg, alignItems: 'center', justifyContent: 'center' },
  coverage: { paddingVertical: 14, gap: 8 },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  issue: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
  closed: { backgroundColor: 'rgba(255,255,255,0.6)', boxShadow: undefined },
  count: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  alert: { flexDirection: 'row', gap: 12, borderRadius: 20, padding: 16 },
  alertBtn: { marginTop: 10, alignSelf: 'flex-start', paddingHorizontal: 18 },
});
