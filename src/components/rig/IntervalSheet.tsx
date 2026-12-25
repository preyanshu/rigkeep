import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { todayISO } from '@/engine/dates';
import type { EvaluatedTask } from '@/engine/evaluate';
import { componentMap, computeNextDue, effectiveInterval } from '@/engine/schedule';
import { formatMiles, longDate, shortDate } from '@/format';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { BottomSheet } from '../BottomSheet';
import { Button } from '../Button';
import { Tag } from '../Chip';
import { Stepper } from '../Stepper';

const s = strings.interval;
const MILES_STEP = 1000;

/** Edit a job's interval: "Default (generic)" vs "Edited", with reset. */
export function IntervalSheet({ task, onClose }: { task: EvaluatedTask | null; onClose: () => void }) {
  return (
    <BottomSheet visible={task != null} onClose={onClose}>
      {task && <IntervalForm key={task.instance.id} task={task} onDone={onClose} />}
    </BottomSheet>
  );
}

function IntervalForm({ task, onDone }: { task: EvaluatedTask; onDone: () => void }) {
  const components = useRig((x) => x.input?.components ?? []);
  const setInterval = useRig((x) => x.setInterval);
  const { template, instance } = task;
  const tr = template.trigger;
  const iv = effectiveInterval(template, instance);
  const annual = tr.type === 'calendar' && 'annual' in tr;
  const editable = tr.type === 'calendar' || tr.type === 'mileage';

  const [months, setMonths] = useState(iv.months ?? 12);
  const [miles, setMiles] = useState(iv.miles ?? 0);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  const draft = {
    months: touched ? (months === iv.defaultMonths ? null : months) : instance.overrideMonths,
    miles: touched && tr.type === 'mileage' ? (miles === iv.defaultMiles ? null : miles) : instance.overrideMiles,
  };
  const edited =
    (draft.months != null && draft.months !== iv.defaultMonths) || (draft.miles != null && draft.miles !== iv.defaultMiles);

  const next = useMemo(() => {
    const today = todayISO();
    const due = computeNextDue(template, { ...instance, overrideMonths: draft.months, overrideMiles: draft.miles }, { parts: componentMap(components), today });
    if (due.awaitingDate || due.inactive) return s.nextUnknown;
    if (due.date) return s.next(longDate(due.date, today));
    return due.miles != null ? s.nextMiles(formatMiles(due.miles)) : s.nextUnknown;
  }, [components, draft.miles, draft.months, instance, template]);

  const commit = async (override: { months: number | null; miles: number | null }) => {
    if (saving) return;
    setSaving(true);
    await setInterval(instance.id, override);
    onDone();
  };

  return (
    <View style={styles.form}>
      <ScrollView contentContainerStyle={styles.wrap} showsVerticalScrollIndicator={false}>
        <View style={styles.head}>
          <Text style={[type.title, styles.flex]} accessibilityRole="header">
            {template.title}
          </Text>
          <Tag tone={template.tier} label={strings.tiers[template.tier]} style={styles.center} />
        </View>
        <View style={[styles.badge, edited ? styles.badgeEdited : styles.badgeDefault]}>
          <Text style={[type.tag, { color: edited ? tierColors.seasonal.fg : tierColors.routine.fg }]}>
            {edited ? s.editedBadge : s.defaultBadge}
          </Text>
        </View>

        {annual && tr.type === 'calendar' && 'annual' in tr && (
          <Text style={[type.body, styles.muted]}>{s.annualNote(shortDate(`2000-${String(tr.annual.month).padStart(2, '0')}-${String(tr.annual.day).padStart(2, '0')}`))}</Text>
        )}
        {tr.type === 'event' && <Text style={[type.body, styles.muted]}>{s.eventNote}</Text>}
        {tr.type === 'manufacture_date' && <Text style={[type.body, styles.muted]}>{s.dateNote}</Text>}

        {tr.type === 'mileage' && (
          <View style={styles.block}>
            <Text style={type.captionStrong}>{s.every}</Text>
            <Stepper
              value={miles / MILES_STEP}
              min={1}
              max={50}
              onChange={(v) => {
                setMiles(v * MILES_STEP);
                setTouched(true);
              }}
              format={(v) => s.milesValue(formatMiles(v * MILES_STEP))}
              a11yLabel={(v) => s.milesA11y(formatMiles(v * MILES_STEP))}
              decrementLabel={s.fewerMiles}
              incrementLabel={s.moreMiles}
              valueStyle={styles.value}
            />
          </View>
        )}
        {editable && (
          <View style={styles.block}>
            <Text style={type.captionStrong}>{tr.type === 'mileage' ? s.orEvery : s.every}</Text>
            <Stepper
              value={months}
              min={1}
              max={60}
              onChange={(v) => {
                setMonths(v);
                setTouched(true);
              }}
              format={s.monthsValue}
              a11yLabel={s.monthsA11y}
              decrementLabel={s.shorter}
              incrementLabel={s.longer}
              valueStyle={styles.value}
            />
          </View>
        )}

        <Text style={type.label} accessibilityLiveRegion="polite">
          {next}
        </Text>
        <Text style={[type.caption, styles.muted]}>{template.sourceNote}</Text>
        <Text style={[type.caption, styles.muted]}>{s.manual}</Text>
      </ScrollView>

      {editable && (
        <View style={styles.actions}>
          <Button label={s.save} onPress={() => commit(draft)} disabled={saving || !touched} variant={touched ? 'primary' : 'muted'} />
          {(edited || instance.overrideMonths != null || instance.overrideMiles != null) && (
            <Button label={s.reset} variant="ghost" onPress={() => commit({ months: null, miles: null })} />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { flexShrink: 1 },
  wrap: { gap: 12, paddingBottom: 12 },
  flex: { flex: 1 },
  center: { alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { alignSelf: 'flex-start', height: 24, paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center' },
  badgeDefault: { backgroundColor: tierColors.routine.bg },
  badgeEdited: { backgroundColor: tierColors.seasonal.bg },
  block: { gap: 6 },
  value: { fontSize: 30, lineHeight: 34, letterSpacing: 0 },
  muted: { color: colors.muted },
  actions: { gap: 2, paddingBottom: 12 },
});
