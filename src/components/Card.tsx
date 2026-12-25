import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radii, shadows } from '@/theme/tokens';

type Props = {
  padding?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Opaque white content card, radius 24. */
export function Card({ padding = 16, gap = 14, style, children }: Props) {
  return <View style={[styles.card, { padding, gap }, style]}>{children}</View>;
}

type SelectProps = {
  selected: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  /** Border width when selected: 2 for multi-select, 3 for single choice. */
  borderWidth?: 2 | 3;
  multi?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Selectable option card (Goals, Rig type, Your rigs). */
export function SelectCard({
  selected,
  onPress,
  accessibilityLabel,
  borderWidth = 2,
  multi = false,
  style,
  children,
}: SelectProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={multi ? { checked: selected } : { selected }}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.select,
        { borderWidth, borderColor: selected ? colors.pine : colors.white },
        { transform: [{ scale: pressed ? 0.99 : 1 }] },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    boxShadow: shadows.card,
  },
  select: {
    backgroundColor: colors.white,
    borderRadius: radii.selectCard,
    boxShadow: shadows.selectCard,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 16,
    minHeight: 66,
  },
});
