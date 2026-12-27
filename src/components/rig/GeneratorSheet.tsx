import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Stepper } from '@/components/Stepper';
import { form } from '@/components/warranty/form';
import { todayISO } from '@/engine/dates';
import { fullDate } from '@/format';
import { exerciseDue, GENERATOR_DEFAULTS, oilDue, type Generator, type GeneratorKind } from '@/rig/generator';
import { useGenerator } from '@/state/generator';
import { strings } from '@/strings';
import { colors, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.generator;
const HOUR_STEPS = [25, 50, 75, 100, 125, 150, 200, 250, 300];
const MONTH_STEPS = [3, 6, 12, 24];
const nearest = (list: number[], v: number) => list.reduce((b, x, i) => (Math.abs(x - v) < Math.abs((list[b] ?? 0) - v) ? i : b), 0);
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6);
const TONE = { ok: colors.muted, soon: tierColors.seasonal.fg, due: tierColors.critical.fg };

/** The optional generator: hour meter, oil changes and the monthly run. */
export function GeneratorSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <BottomSheet visible={visible} onClose={onClose} height={Math.min(700, height - insets.top - 24)}>
      {visible && <GeneratorBody onClose={onClose} />}
    </BottomSheet>
  );
}

function GeneratorBody({ onClose }: { onClose: () => void }) {
  const generator = useGenerator((x) => x.generator);
  const [editing, setEditing] = useState(generator == null);
  return (
    <View style={styles.flex}>
      <View style={[form.header, styles.headerPad]}>
        <Text style={type.title} accessibilityRole="header">
          {editing && generator ? t.edit : t.title}
        </Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={strings.common.close} style={form.close}>
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      {editing || !generator ? (
        <SetupForm generator={generator} onDone={() => (generator ? setEditing(false) : onClose())} />
      ) : (
        <Status generator={generator} onEdit={() => setEditing(true)} onRemoved={onClose} />
      )}
    </View>
  );
}

function SetupForm({ generator, onDone }: { generator: Generator | null; onDone: () => void }) {
  const save = useGenerator((x) => x.save);
  const today = todayISO();
  const [kind, setKind] = useState<GeneratorKind>(generator?.kind ?? 'onboard');
  const [hours, setHours] = useState(String(generator?.hours ?? ''));
  const [isNew, setIsNew] = useState(generator ? generator.lastOilHours == null : false);
  const [lastOil, setLastOil] = useState(generator?.lastOilHours != null ? String(generator.lastOilHours) : '');
  const [hourStep, setHourStep] = useState(nearest(HOUR_STEPS, generator?.oilEveryHours ?? GENERATOR_DEFAULTS.onboard.oilEveryHours));
  const [monthStep, setMonthStep] = useState(nearest(MONTH_STEPS, generator?.oilEveryMonths ?? GENERATOR_DEFAULTS.onboard.oilEveryMonths));
  const [exercise, setExercise] = useState(generator?.exerciseMonthly ?? GENERATOR_DEFAULTS.onboard.exerciseMonthly);
  const [saving, setSaving] = useState(false);

  const pickKind = (k: GeneratorKind) => {
    setKind(k);
    if (!generator) {
      const d = GENERATOR_DEFAULTS[k];
      setHourStep(nearest(HOUR_STEPS, d.oilEveryHours));
      setMonthStep(nearest(MONTH_STEPS, d.oilEveryMonths));
      setExercise(d.exerciseMonthly);
    }
  };

  const meter = Number(hours || 0);
  const submit = async () => {
    setSaving(true);
    try {
      const last = isNew ? null : Math.min(meter, Number(lastOil || meter));
      await save({
        kind,
        hours: meter,
        hoursUpdatedOn: generator && generator.hours === meter ? generator.hoursUpdatedOn : today,
        oilEveryHours: HOUR_STEPS[hourStep] ?? 150,
        oilEveryMonths: MONTH_STEPS[monthStep] ?? 12,
        lastOilHours: last,
        // A newly entered last change is assumed recent; an existing one keeps its date.
        lastOilOn: last == null ? null : generator?.lastOilHours === last ? generator.lastOilOn : today,
        exerciseMonthly: exercise,
        lastExerciseOn: generator?.lastExerciseOn ?? null,
      });
      onDone();
    } catch {
      setSaving(false);
      Alert.alert(t.saveError);
    }
  };

  const numberRow = (label: string, value: string, set: (v: string) => void, last = false) => (
    <View style={[form.row, last && form.last]}>
      <Text style={[type.body, form.muted]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={(v) => set(digits(v))}
        placeholder={t.hoursPlaceholder}
        placeholderTextColor={colors.muted}
        keyboardType="number-pad"
        accessibilityLabel={label}
        style={form.input}
      />
    </View>
  );

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={form.wrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={[type.body, form.muted]}>{t.setupBody}</Text>
        <View style={form.chips} accessibilityRole="radiogroup">
          {(['onboard', 'portable'] as const).map((k) => (
            <Chip key={k} kind="filter" label={t.kinds[k]} selected={k === kind} onPress={() => pickKind(k)} />
          ))}
        </View>
        <View style={form.card}>
          {numberRow(t.hours, hours, setHours)}
          <View style={[form.row, isNew && form.last]}>
            <Text style={[type.body, form.muted, styles.flex]}>{t.newGen}</Text>
            <Switch value={isNew} onValueChange={setIsNew} trackColor={{ true: colors.pine, false: colors.line }} accessibilityLabel={t.newGen} />
          </View>
          {!isNew && numberRow(t.lastOil, lastOil, setLastOil, true)}
        </View>
        <View style={form.card}>
          <View style={form.row}>
            <Text style={[type.body, form.muted]}>{t.oilEvery}</Text>
            <Stepper
              value={hourStep}
              min={0}
              max={HOUR_STEPS.length - 1}
              onChange={setHourStep}
              format={(i) => t.hoursValue(HOUR_STEPS[i] ?? 0)}
              a11yLabel={(i) => `${t.oilEvery} ${t.hoursValue(HOUR_STEPS[i] ?? 0)}`}
              decrementLabel={t.shorter}
              incrementLabel={t.longer}
            />
          </View>
          <View style={form.row}>
            <Text style={[type.body, form.muted]}>{t.orEvery}</Text>
            <Stepper
              value={monthStep}
              min={0}
              max={MONTH_STEPS.length - 1}
              onChange={setMonthStep}
              format={(i) => t.monthsValue(MONTH_STEPS[i] ?? 0)}
              a11yLabel={(i) => `${t.orEvery} ${t.monthsValue(MONTH_STEPS[i] ?? 0)}`}
              decrementLabel={t.shorter}
              incrementLabel={t.longer}
            />
          </View>
          <View style={[form.row, form.last]}>
            <View style={styles.flex}>
              <Text style={[type.body, form.muted]}>{t.exercise}</Text>
              <Text style={[type.caption, form.muted]}>{t.exerciseSub}</Text>
            </View>
            <Switch value={exercise} onValueChange={setExercise} trackColor={{ true: colors.pine, false: colors.line }} accessibilityLabel={t.exercise} />
          </View>
        </View>
      </ScrollView>
      <Button label={t.save} onPress={submit} disabled={saving || hours === ''} variant={hours === '' ? 'muted' : 'primary'} style={styles.save} />
    </View>
  );
}

function Status({ generator: g, onEdit, onRemoved }: { generator: Generator; onEdit: () => void; onRemoved: () => void }) {
  const { save, logOil, logExercise, remove } = useGenerator.getState();
  const today = todayISO();
  const oil = oilDue(g, today);
  const run = exerciseDue(g, today);
  const [hours, setHours] = useState(String(g.hours));
  const [cost, setCost] = useState('');
  const meter = Number(hours || 0);

  const guard = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch {
      Alert.alert(t.saveError);
    }
  };

  return (
    <ScrollView contentContainerStyle={form.wrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={form.card}>
        <View style={[form.row, !run && form.last]}>
          <View style={styles.flex}>
            <Text style={type.label}>{t.oilTitle}</Text>
            <Text style={[type.caption, { color: TONE[oil.state] }]}>
              {[oil.breakIn ? t.oilBreakIn : t.oilAt(oil.atHours), t.oilLeft(oil.hoursLeft), oil.byDate ? t.oilBy(fullDate(oil.byDate)) : null]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
        </View>
        {run && (
          <View style={[form.row, form.last]}>
            <View style={styles.flex}>
              <Text style={type.label}>{t.runTitle}</Text>
              <Text style={[type.caption, { color: TONE[run.state] }]}>
                {run.daysLeft < 0 ? t.runLate(fullDate(run.dueOn)) : t.runBy(fullDate(run.dueOn))}
              </Text>
            </View>
            <Button label={t.ranToday} variant="outline" compact onPress={() => guard(() => logExercise(today))} />
          </View>
        )}
      </View>

      <View style={form.card}>
        <View style={form.row}>
          <Text style={[type.body, form.muted]}>{t.hours}</Text>
          <TextInput
            value={hours}
            onChangeText={(v) => setHours(digits(v))}
            keyboardType="number-pad"
            accessibilityLabel={t.hours}
            style={form.input}
          />
        </View>
        <View style={[form.row, form.last]}>
          <Text style={[type.body, form.muted]}>{t.cost}</Text>
          <TextInput
            value={cost}
            onChangeText={(v) => setCost(v.replace(/[^\d.]/g, '').slice(0, 8))}
            placeholder={strings.log.optional}
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            accessibilityLabel={t.cost}
            style={form.input}
          />
        </View>
      </View>
      <View style={styles.row}>
        <Button
          label={t.updateHours}
          variant="outline"
          compact
          disabled={meter === g.hours}
          onPress={() => guard(() => save({ ...g, hours: meter, hoursUpdatedOn: today }))}
          style={styles.flex}
        />
        <Button
          label={t.logOil}
          compact
          onPress={() =>
            guard(async () => {
              const cents = cost.trim() ? Math.round(Number(cost) * 100) : null;
              await logOil({ hours: meter, date: today, costCents: cents != null && Number.isFinite(cents) ? cents : null });
              setCost('');
            })
          }
          style={styles.flex}
        />
      </View>
      <Button label={t.edit} variant="ghost" icon="note" onPress={onEdit} />
      <Button
        label={t.remove}
        variant="ghost"
        ghostColor="#9A2E10"
        onPress={() =>
          Alert.alert(t.removeTitle, t.removeBody, [
            { text: t.cancel, style: 'cancel' },
            {
              text: t.confirmRemove,
              style: 'destructive',
              onPress: () =>
                guard(async () => {
                  await remove();
                  onRemoved();
                }),
            },
          ])
        }
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerPad: { paddingBottom: 12 },
  row: { flexDirection: 'row', gap: 10 },
  save: { marginTop: 8, marginBottom: 12 },
});
