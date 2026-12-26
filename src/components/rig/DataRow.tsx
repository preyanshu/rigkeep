import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tag, type TagTone } from '@/components/Chip';
import { Icon, type IconName } from '@/components/Icon';
import { colors, shadows, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';

type Props = {
  icon: IconName;
  title: string;
  detail: string;
  tag?: { label: string; tone: TagTone } | null;
  onPress: () => void;
};

/** My rig, Your data: a full-width row (Warranty, Backup) with an optional tag. */
export function DataRow({ icon, title, detail, tag, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}${tag ? `. ${tag.label}` : ''}`}
    >
      <View style={styles.bubble}>
        <Icon name={icon} size={20} color={tierColors.routine.fg} />
      </View>
      <View style={styles.text}>
        <Text style={type.label}>{title}</Text>
        <Text style={[type.caption, styles.muted]} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      {tag && <Tag tone={tag.tone} label={tag.label} />}
      <Icon name="forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    backgroundColor: colors.white,
    borderRadius: 20,
    boxShadow: shadows.selectCard,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bubble: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: tierColors.routine.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  muted: { color: colors.muted },
});
