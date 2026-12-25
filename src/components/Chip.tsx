import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, tierColors, type Tier } from '@/theme/tokens';
import { strings } from '@/strings';
import { fontScale, type } from '@/theme/typography';

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** 'choice' fills its row (Last done); 'filter' hugs its label (History). */
  kind?: 'choice' | 'filter';
  style?: StyleProp<ViewStyle>;
};

/** 44 pt round chip. Selected state is pine with white text, plus a11y state. */
export function Chip({ label, selected, onPress, kind = 'choice', style }: ChipProps) {
  const idle = kind === 'choice' ? colors.chipIdle : colors.white;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.chip,
        kind === 'choice' ? styles.choice : styles.filter,
        { backgroundColor: selected ? colors.pine : idle, opacity: pressed ? 0.85 : 1 },
        style,
      ]}
    >
      <Text style={[type.chip, { color: selected ? colors.white : colors.ink }]} numberOfLines={1} maxFontSizeMultiplier={fontScale.control}>
        {label}
      </Text>
    </Pressable>
  );
}

export type TagTone = Tier | 'pro' | 'soon' | 'neutral';

const tagColors: Record<TagTone, { bg: string; fg: string }> = {
  ...tierColors,
  pro: { bg: colors.pine, fg: colors.sun },
  soon: tierColors.routine,
  neutral: { bg: colors.closeFill, fg: colors.muted },
};

/** Small 24 pt pill label ("Due now", "9 days", "Pro", "Soon"). */
export function Tag({ label, tone, style }: { label: string; tone: TagTone; style?: StyleProp<ViewStyle> }) {
  const c = tagColors[tone];
  return (
    <View style={[styles.tag, { backgroundColor: c.bg }, style]}>
      <Text style={[type.tag, { color: c.fg }]} numberOfLines={1} maxFontSizeMultiplier={fontScale.tag}>
        {label}
      </Text>
    </View>
  );
}

/** Tier label: always text, never color alone. */
export function TierTag({ tier, label, style }: { tier: Tier; label?: string; style?: StyleProp<ViewStyle> }) {
  return <Tag tone={tier} label={label ?? strings.tiers[tier]} style={style} />;
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choice: { flex: 1, paddingHorizontal: 8 },
  filter: { paddingHorizontal: 16, flexGrow: 0 },
  tag: {
    minHeight: 24,
    paddingHorizontal: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
});
