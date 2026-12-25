import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { EvaluatedTask } from '@/engine/evaluate';
import { effectiveInterval } from '@/engine/schedule';
import type { Tier } from '@/engine/types';
import { cadence } from '@/format';
import { strings } from '@/strings';
import { colors, radii, shadows, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { Tag } from '../Chip';
import { Icon } from '../Icon';

const s = strings.rig;

/** One tier's jobs in a single card, rows split by hairlines. */
export function JobGroup({ tier, jobs, onPick }: { tier: Tier; jobs: EvaluatedTask[]; onPick: (t: EvaluatedTask) => void }) {
  if (jobs.length === 0) return null;
  const c = tierColors[tier];
  return (
    <View style={styles.group}>
      <View style={styles.header} accessibilityRole="header">
        <View style={[styles.swatch, { backgroundColor: c.fg }]} />
        <Text style={[type.captionStrong, styles.headerText]}>{s.jobsCount(strings.tiers[tier], jobs.length)}</Text>
      </View>
      <View style={styles.card}>
        {jobs.map((t, i) => {
          const edited = effectiveInterval(t.template, t.instance).edited;
          const when = cadence(t.template, t.instance);
          return (
            <Pressable
              key={t.instance.id}
              onPress={() => onPick(t)}
              style={[styles.row, i > 0 && styles.divider]}
              accessibilityRole="button"
              accessibilityLabel={`${t.template.title}. ${when}${edited ? `. ${s.tags.edited}` : ''}`}
            >
              <View style={[styles.icon, { backgroundColor: c.bg }]}>
                <Icon name={t.template.icon} size={18} color={c.fg} />
              </View>
              <View style={styles.flex}>
                <Text style={type.label} numberOfLines={1}>
                  {t.template.title}
                </Text>
                <Text style={[type.caption, styles.muted]} numberOfLines={1}>
                  {when}
                </Text>
              </View>
              {edited && <Tag tone="seasonal" label={s.tags.edited} style={styles.center} />}
              <Icon name="forward" size={18} color={colors.checkIdle} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 },
  swatch: { width: 8, height: 8, borderRadius: 4 },
  headerText: { color: colors.muted },
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  center: { alignSelf: 'center' },
  muted: { color: colors.muted },
});
