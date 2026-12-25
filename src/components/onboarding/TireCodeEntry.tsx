import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { diffDays, month as monthOf, todayISO, toISO, year as yearOf, type ISODate } from '@/engine/dates';
import { parseTireDateCode } from '@/engine/tire';
import type { TireAnswer } from '@/onboarding/store';
import { strings } from '@/strings';
import { colors, tierColors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';
import { Button } from '../Button';
import { MonthYearPicker } from '../MonthYearPicker';

const t = strings.onboarding.manual;

type Props = {
  onDone: (answer: Exclude<TireAnswer, { kind: 'skipped' }>) => void;
  today?: ISODate;
};

/** Typed tire date code, or the "installed on" estimate. Only valid dates can be saved. */
export function TireCodeEntry({ onDone, today = todayISO() }: Props) {
  const [mode, setMode] = useState<'code' | 'installed'>('code');
  const [code, setCode] = useState('');
  const [m, setM] = useState(monthOf(today));
  const [y, setY] = useState(yearOf(today));

  const parsed = code.length === 4 ? parseTireDateCode(code, today) : null;
  const error = code.length === 0 ? null : code.length < 4 ? null : parsed && !parsed.ok ? t.errors[parsed.error] : null;
  const installed = toISO(y, m, 1);
  const installedFuture = diffDays(today, installed) > 0;

  if (mode === 'installed') {
    return (
      <View style={styles.wrap}>
        <Text style={type.title} accessibilityRole="header">
          {t.installedTitle}
        </Text>
        <Text style={[type.body, styles.muted]}>{t.installedBody}</Text>
        <MonthYearPicker month={m} year={y} minYear={yearOf(today) - 20} maxYear={yearOf(today)} onMonth={setM} onYear={setY} />
        {installedFuture && (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {t.errors.installedFuture}
          </Text>
        )}
        <Button
          label={t.useInstalled}
          disabled={installedFuture}
          variant={installedFuture ? 'muted' : 'primary'}
          onPress={() => onDone({ kind: 'installed', date: installed })}
        />
        <Button label={t.codeLink} variant="ghost" onPress={() => setMode('code')} />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Text style={type.title} accessibilityRole="header">
        {t.title}
      </Text>
      <Text style={[type.body, styles.muted]}>{t.body}</Text>
      <TextInput
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 4))}
        placeholder={t.placeholder}
        placeholderTextColor={colors.muted}
        keyboardType="number-pad"
        maxLength={4}
        autoFocus
        accessibilityLabel={t.label}
        accessibilityHint={t.body}
        style={styles.input}
      />
      <Text style={error ? styles.error : styles.ok} accessibilityLiveRegion="polite">
        {error ?? (parsed?.ok ? strings.onboarding.scan.weekOf(parsed.week, parsed.year) : ' ')}
      </Text>
      <Button
        label={t.use}
        disabled={!parsed?.ok}
        variant={parsed?.ok ? 'primary' : 'muted'}
        onPress={() => parsed?.ok && onDone({ kind: 'code', code: parsed.code, date: parsed.date })}
      />
      <Pressable
        onPress={() => setMode('installed')}
        accessibilityRole="button"
        accessibilityLabel={t.installedLink}
        style={styles.link}
      >
        <Text style={type.link}>{t.installedLink}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  muted: { color: colors.muted },
  input: {
    height: 64,
    borderBottomWidth: 2,
    borderBottomColor: colors.pine,
    fontFamily: fonts.headingHeavy,
    fontSize: 40,
    letterSpacing: 8,
    color: colors.ink,
    padding: 0,
  },
  error: { ...type.captionStrong, color: tierColors.critical.fg, minHeight: 18 },
  ok: { ...type.captionStrong, color: colors.pineDeep, minHeight: 18 },
  link: { height: 44, alignItems: 'center', justifyContent: 'center' },
});
