import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors } from '@/theme/tokens';
import { fontScale, type } from '@/theme/typography';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'primary' | 'dark' | 'muted' | 'outline' | 'ghost';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** 56 (default) or 52 (compact, inside cards). Outline buttons are 50. */
  compact?: boolean;
  icon?: IconName;
  disabled?: boolean;
  /** Text color for ghost buttons on dark backgrounds. */
  ghostColor?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

const fills: Record<ButtonVariant, { bg: string; fg: string }> = {
  primary: { bg: colors.sun, fg: colors.ink },
  dark: { bg: colors.pine, fg: colors.white },
  muted: { bg: colors.disabledFill, fg: colors.ink },
  outline: { bg: colors.white, fg: colors.ink },
  ghost: { bg: 'transparent', fg: colors.ink },
};

/** Fully round button. Primary buttons stay opaque. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  compact = false,
  icon,
  disabled = false,
  ghostColor,
  accessibilityHint,
  style,
}: Props) {
  const f = fills[variant];
  const fg = variant === 'ghost' && ghostColor ? ghostColor : f.fg;
  const height = variant === 'ghost' ? 44 : variant === 'outline' ? 50 : compact ? 52 : 56;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        if (variant !== 'ghost') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: height,
          borderRadius: height / 2,
          backgroundColor: f.bg,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        variant === 'outline' && styles.outline,
        variant === 'ghost' && styles.ghost,
        style,
      ]}
    >
      <View style={styles.row}>
        {icon && <Icon name={icon} size={20} color={fg} />}
        <Text
          style={[variant === 'ghost' || variant === 'outline' ? type.link : type.button, { color: fg }]}
          numberOfLines={1}
          maxFontSizeMultiplier={fontScale.control}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    minWidth: 44,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  outline: { borderWidth: 1.5, borderColor: colors.line },
  ghost: { paddingHorizontal: 12 },
});
