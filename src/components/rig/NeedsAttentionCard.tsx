import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { EvaluatedTask } from '@/engine/evaluate';
import { dueTag } from '@/format';
import { strings } from '@/strings';
import { colors, radii, shadows, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { Tag, type TagTone } from '../Chip';
import { Icon, type IconName } from '../Icon';

const s = strings.rig;
/** Rows shown before "+N more". */
const MAX_ROWS = 4;

type Look = { bg: string; fg: string; icon: IconName; tone: TagTone };

/** Icon + words + color for each kind of attention, never color alone. */
function lookOf(t: EvaluatedTask): Look {
  if (t.due.awaitingDate) return { bg: colors.closeFill, fg: colors.muted, icon: 'plus', tone: 'neutral' };
  if (t.status.state === 'overdue') return { ...tierColors.critical, icon: 'alert', tone: 'critical' };
  return { ...tierColors.seasonal, icon: 'clock', tone: 'seasonal' };
}

export function NeedsAttentionCard({ tasks, onPick }: { tasks: EvaluatedTask[]; onPick: (t: EvaluatedTask) => void }) {
  if (tasks.length === 0) {
    return (
      <View style={[styles.card, styles.empty]} accessible accessibilityLabel={`${s.onTrack}. ${s.onTrackSub}`}>
        <View style={[styles.badge, { backgroundColor: tierColors.routine.bg }]}>
          <Icon name="check" size={16} color={tierColors.routine.fg} strokeWidth={2.4} />
        </View>
        <View style={styles.flex}>
          <Text style={type.label}>{s.onTrack}</Text>
          <Text style={[type.caption, styles.muted]}>{s.onTrackSub}</Text>
        </View>
      </View>
    );
  }

  const shown = tasks.slice(0, MAX_ROWS);
  return (
    <View style={styles.card}>
      {shown.map((t, i) => {
        const look = lookOf(t);
        const when = dueTag(t);
        return (
          <Pressable
            key={t.instance.id}
            onPress={() => onPick(t)}
            style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`${t.template.title}, ${when}`}
          >
            <View style={[styles.badge, { backgroundColor: look.bg }]}>
              <Icon name={look.icon} size={16} color={look.fg} strokeWidth={2.4} />
            </View>
            <Text style={[type.label, styles.flex]} numberOfLines={1}>
              {t.template.title}
            </Text>
            <Tag tone={look.tone} label={when} style={styles.center} />
          </Pressable>
        );
      })}
      {tasks.length > MAX_ROWS && (
        <Text style={[type.captionStrong, styles.more]}>{s.moreJobs(tasks.length - MAX_ROWS)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, paddingHorizontal: 14 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  pressed: { opacity: 0.6 },
  badge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  center: { alignSelf: 'center' },
  muted: { color: colors.muted },
  more: { color: colors.muted, paddingBottom: 14, paddingTop: 2, paddingLeft: 42 },
});
