import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { todayISO, toISO, type ISODate } from '@/engine/dates';
import { fullDate } from '@/format';
import { colors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

type Props = {
  label: string;
  value: ISODate;
  onChange: (d: ISODate) => void;
  min?: ISODate;
  max?: ISODate;
  /** Last row in a card: no divider. */
  last?: boolean;
};

const toDate = (iso: ISODate) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12);
};
const fromDate = (d: Date) => toISO(d.getFullYear(), d.getMonth() + 1, d.getDate());

/**
 * A labeled date row for form cards. iOS shows the system's compact date
 * button (it opens a calendar); Android opens the date dialog on tap.
 */
export function DateField({ label, value, onChange, min, max = todayISO(), last = false }: Props) {
  const [open, setOpen] = useState(false);
  const picker = (
    <DateTimePicker
      value={toDate(value)}
      mode="date"
      display={Platform.OS === 'ios' ? 'compact' : 'default'}
      presentation={Platform.OS === 'android' ? 'dialog' : undefined}
      minimumDate={min ? toDate(min) : undefined}
      maximumDate={toDate(max)}
      accentColor={colors.pine}
      onValueChange={(_e, d) => {
        setOpen(false);
        if (d) onChange(fromDate(d));
      }}
      onDismiss={() => setOpen(false)}
    />
  );

  return (
    <View style={[styles.row, last && styles.last]}>
      <Text style={[type.body, styles.muted]}>{label}</Text>
      {Platform.OS === 'ios' ? (
        <View style={styles.ios} accessibilityLabel={`${label}, ${fullDate(value)}`}>
          {picker}
        </View>
      ) : (
        <>
          <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label}, ${fullDate(value)}`}>
            <Text style={styles.value}>{fullDate(value)}</Text>
          </Pressable>
          {open && picker}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  last: { borderBottomWidth: 0 },
  muted: { color: colors.muted },
  ios: { minWidth: 130, alignItems: 'flex-end' },
  value: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
});
