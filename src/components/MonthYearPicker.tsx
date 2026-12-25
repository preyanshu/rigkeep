import { StyleSheet, Text, View } from 'react-native';
import { strings } from '@/strings';
import { type } from '@/theme/typography';
import { Stepper } from './Stepper';

const m = strings.onboarding.manual;

type Props = {
  month: number;
  year: number;
  minYear: number;
  maxYear: number;
  onMonth: (v: number) => void;
  onYear: (v: number) => void;
};

/** Month and year steppers side by side. */
export function MonthYearPicker({ month, year, minYear, maxYear, onMonth, onYear }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.col}>
        <Text style={type.captionStrong}>{m.month}</Text>
        <Stepper
          value={month}
          min={1}
          max={12}
          onChange={onMonth}
          format={(v) => m.months[v - 1] ?? ''}
          a11yLabel={(v) => m.monthA11y(m.months[v - 1] ?? '')}
          decrementLabel={m.earlierMonth}
          incrementLabel={m.laterMonth}
          valueStyle={styles.value}
        />
      </View>
      <View style={styles.col}>
        <Text style={type.captionStrong}>{m.year}</Text>
        <Stepper
          value={year}
          min={minYear}
          max={maxYear}
          onChange={onYear}
          a11yLabel={m.yearA11y}
          decrementLabel={m.earlierYear}
          incrementLabel={m.laterYear}
          valueStyle={styles.value}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 18 },
  col: { flex: 1, gap: 6 },
  value: { fontSize: 26, lineHeight: 30, letterSpacing: 0 },
});
