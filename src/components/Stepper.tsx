import { Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, tierColors } from '@/theme/tokens';
import { fonts, fontScale } from '@/theme/typography';
import { Icon } from './Icon';

type Props = {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  /** Spoken description, e.g. "Model year 2021". */
  a11yLabel: (v: number) => string;
  decrementLabel: string;
  incrementLabel: string;
  valueStyle?: TextStyle;
};

/** ‹ value › stepper with an adjustable accessibility action. */
export function Stepper({
  value,
  min,
  max,
  onChange,
  format = String,
  a11yLabel,
  decrementLabel,
  incrementLabel,
  valueStyle,
}: Props) {
  const set = (v: number) => {
    const next = Math.max(min, Math.min(max, v));
    if (next !== value) {
      Haptics.selectionAsync();
      onChange(next);
    }
  };

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => set(value - 1)}
        disabled={value <= min}
        accessibilityRole="button"
        accessibilityLabel={decrementLabel}
        accessibilityState={{ disabled: value <= min }}
        style={[styles.btn, value <= min && styles.dim]}
      >
        <Icon name="back" size={22} color={colors.ink} />
      </Pressable>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={a11yLabel(value)}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => set(e.nativeEvent.actionName === 'increment' ? value + 1 : value - 1)}
      >
        <Text style={[styles.value, valueStyle]} maxFontSizeMultiplier={fontScale.display}>
          {format(value)}
        </Text>
      </View>
      <Pressable
        onPress={() => set(value + 1)}
        disabled={value >= max}
        accessibilityRole="button"
        accessibilityLabel={incrementLabel}
        accessibilityState={{ disabled: value >= max }}
        style={[styles.btn, value >= max && styles.dim]}
      >
        <Icon name="forward" size={22} color={colors.ink} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  btn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: tierColors.routine.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.4 },
  value: {
    fontFamily: fonts.headingHeavy,
    fontSize: 60,
    lineHeight: 64,
    letterSpacing: 60 * -0.04,
    color: colors.ink,
  },
});
