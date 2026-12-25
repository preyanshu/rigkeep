import { Image, StyleSheet, Text, View } from 'react-native';
import type { LogEntry } from '@/db/repo';
import { templatesById } from '@/engine/seeds';
import { formatMiles, formatMoney, fullDate } from '@/format';
import { photoFileUri } from '@/photos';
import { strings } from '@/strings';
import { colors, radii, shadows } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';
import { BottomSheet } from '../BottomSheet';
import { IconBubble } from '../IconBubble';

const t = strings.history;

/** One logged job: date, miles, cost, note and photo. */
export function LogDetailSheet({ log, onClose }: { log: LogEntry | null; onClose: () => void }) {
  return (
    <BottomSheet visible={log != null} onClose={onClose}>
      {log && <Detail log={log} />}
    </BottomSheet>
  );
}

function Detail({ log }: { log: LogEntry }) {
  const template = log.templateId ? templatesById.get(log.templateId) : undefined;
  const rows: [string, string][] = [
    [t.detailDate, fullDate(log.doneOn)],
    ...(log.miles != null ? ([[t.detailMiles, formatMiles(log.miles)]] as [string, string][]) : []),
    ...(log.costCents != null ? ([[t.detailCost, formatMoney(log.costCents)]] as [string, string][]) : []),
  ];
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <IconBubble icon={template?.icon ?? 'check'} tone={template?.tier ?? 'routine'} size="lg" />
        <Text style={[type.title, styles.flex]} accessibilityRole="header">
          {log.title}
        </Text>
      </View>
      <View style={styles.card}>
        {rows.map(([label, value], i) => (
          <View key={label} style={[styles.row, i > 0 && styles.divider]}>
            <Text style={[type.body, styles.muted]}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </View>
      {log.note && (
        <View style={styles.note}>
          <Text style={[type.captionStrong, styles.muted]}>{t.detailNote}</Text>
          <Text style={type.body}>{log.note}</Text>
        </View>
      )}
      {log.photo && (
        <Image
          source={{ uri: photoFileUri(log.photo) }}
          style={styles.photo}
          resizeMode="cover"
          accessible
          accessibilityLabel={t.photoA11y(log.title)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1 },
  muted: { color: colors.muted },
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, paddingHorizontal: 18, paddingVertical: 4 },
  row: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  value: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  note: { gap: 4, paddingHorizontal: 4 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 18, backgroundColor: colors.closeFill },
});
