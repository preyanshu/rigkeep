import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, shadows, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { Tag } from '../Chip';
import { Icon, type IconName } from '../Icon';

type Props = {
  icon: IconName;
  title: string;
  detail: string;
  tag: { label: string; tone: 'neutral' | 'seasonal' } | null;
  /** Part isn't on this rig: quieter tile. */
  off?: boolean;
  onPress: () => void;
};

/** A part as a card in the two-column grid. */
export function PartTile({ icon, title, detail, tag, off = false, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, off && styles.off, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}${tag ? `. ${tag.label}` : ''}`}
    >
      <View style={styles.top}>
        <View style={[styles.bubble, off && styles.bubbleOff]}>
          <Icon name={icon} size={20} color={off ? colors.muted : tierColors.routine.fg} />
        </View>
        {tag && <Tag tone={tag.tone} label={tag.label} />}
      </View>
      <Text style={type.label} numberOfLines={2}>
        {title}
      </Text>
      <Text style={[type.caption, styles.muted]} numberOfLines={2}>
        {detail}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 124,
    backgroundColor: colors.white,
    borderRadius: 20,
    boxShadow: shadows.selectCard,
    padding: 14,
    gap: 4,
  },
  off: { backgroundColor: 'rgba(255,255,255,0.55)', boxShadow: undefined },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 6 },
  bubble: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: tierColors.routine.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleOff: { backgroundColor: colors.closeFill },
  muted: { color: colors.muted },
});
