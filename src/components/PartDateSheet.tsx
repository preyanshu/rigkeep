import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { diffDays, month as monthOf, todayISO, toISO, year as yearOf } from '@/engine/dates';
import type { ComponentKind } from '@/engine/types';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { TireCodeEntry } from './onboarding/TireCodeEntry';
import { MonthYearPicker } from './MonthYearPicker';

const t = strings.part;

/** Asks for the one date a job counts from (lazily, when the job needs it). */
export function PartDateSheet({ part, onClose }: { part: ComponentKind | null; onClose: () => void }) {
  return (
    <BottomSheet visible={part != null} onClose={onClose}>
      {part && <PartForm key={part} part={part} onDone={onClose} />}
    </BottomSheet>
  );
}

function PartForm({ part, onDone }: { part: ComponentKind; onDone: () => void }) {
  const setPart = useRig((s) => s.setPart);
  const today = todayISO();
  const expiry = part === 'smoke_co_alarm';
  const [mo, setMo] = useState(monthOf(today));
  const [yr, setYr] = useState(yearOf(today));
  const [saving, setSaving] = useState(false);

  const save = async (c: Parameters<typeof setPart>[0]) => {
    if (saving) return;
    setSaving(true);
    await setPart(c);
    onDone();
  };

  if (part === 'tires') {
    return (
      <TireCodeEntry
        onDone={(a) =>
          save({
            kind: 'tires',
            state: 'yes',
            date: a.date,
            dateIsEstimate: a.kind === 'installed',
            dateCode: a.kind === 'code' ? a.code : null,
          })
        }
      />
    );
  }

  const date = toISO(yr, mo, 1);
  // A manufacture date can't be in the future; an expiry date can.
  const invalid = !expiry && diffDays(today, date) > 0;

  return (
    <View style={styles.wrap}>
      <Text style={type.title} accessibilityRole="header">
        {t.title[part]}
      </Text>
      {t.body[part] && <Text style={[type.body, styles.muted]}>{t.body[part]}</Text>}
      <MonthYearPicker
        month={mo}
        year={yr}
        minYear={yearOf(today) - 30}
        maxYear={yearOf(today) + (expiry ? 15 : 0)}
        onMonth={setMo}
        onYear={setYr}
      />
      {invalid && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {t.future}
        </Text>
      )}
      <Button
        label={t.save}
        disabled={invalid || saving}
        variant={invalid ? 'muted' : 'primary'}
        onPress={() => save({ kind: part, state: 'yes', date })}
      />
      {t.none[part] && <Button label={t.none[part] as string} variant="ghost" onPress={() => save({ kind: part, state: 'no' })} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  muted: { color: colors.muted },
  error: { ...type.captionStrong, color: tierColors.critical.fg },
});
