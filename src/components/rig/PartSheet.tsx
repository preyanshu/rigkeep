import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { diffDays, month as monthOf, todayISO, toISO, year as yearOf } from '@/engine/dates';
import type { Component, ComponentState } from '@/engine/types';
import type { PartSpec } from '@/rig/parts';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, tierColors } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { BottomSheet } from '../BottomSheet';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { MonthYearPicker } from '../MonthYearPicker';
import { Stepper } from '../Stepper';

const s = strings.rig;
const STATES: ComponentState[] = ['yes', 'no', 'unknown'];
const STATE_LABEL: Record<ComponentState, string> = { yes: s.yes, no: s.no, unknown: s.notSure };

type Props = { spec: PartSpec | null; component: Component | undefined; onClose: () => void };

/** Edits one part: present or not, how many, and its date. Re-plans without deleting history. */
export function PartSheet({ spec, component, onClose }: Props) {
  return (
    <BottomSheet visible={spec != null} onClose={onClose}>
      {spec && <PartForm key={spec.kind} spec={spec} component={component} onDone={onClose} />}
    </BottomSheet>
  );
}

function PartForm({ spec, component, onDone }: { spec: PartSpec; component: Component | undefined; onDone: () => void }) {
  const setPart = useRig((x) => x.setPart);
  const today = todayISO();
  const [state, setState] = useState<ComponentState>(component?.state ?? 'unknown');
  const [count, setCount] = useState(component?.count ?? 1);
  const [mo, setMo] = useState(component?.date ? monthOf(component.date) : monthOf(today));
  const [yr, setYr] = useState(component?.date ? yearOf(component.date) : yearOf(today));
  const [hasDate, setHasDate] = useState(component?.date != null);
  const [saving, setSaving] = useState(false);

  const date = toISO(yr, mo, 1);
  const futureMade = spec.date === 'made' && diffDays(today, date) > 0;

  const save = async () => {
    if (saving) return;
    setSaving(true);
    await setPart({
      kind: spec.kind,
      state,
      count: state === 'yes' && spec.counted ? count : null,
      date: state === 'yes' && spec.date && hasDate ? date : null,
    });
    onDone();
  };

  return (
    <View style={styles.wrap}>
      <Text style={type.title} accessibilityRole="header">
        {s.parts[spec.kind]}
      </Text>
      <Text style={type.label}>{s.question[spec.kind]}</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {STATES.map((st) => (
          <Chip key={st} label={STATE_LABEL[st]} selected={state === st} onPress={() => setState(st)} />
        ))}
      </View>

      {state === 'yes' && spec.counted && (
        <View style={styles.block}>
          <Text style={type.captionStrong}>{s.howMany}</Text>
          <Stepper
            value={count}
            min={1}
            max={6}
            onChange={setCount}
            a11yLabel={(n) => `${s.howMany} ${n}`}
            decrementLabel={s.fewer}
            incrementLabel={s.more}
            valueStyle={styles.count}
          />
        </View>
      )}

      {state === 'yes' && spec.date && (
        <View style={styles.block}>
          <Text style={type.captionStrong}>{spec.date === 'expiry' ? s.expiry : s.made}</Text>
          <MonthYearPicker
            month={mo}
            year={yr}
            minYear={yearOf(today) - 30}
            maxYear={yearOf(today) + (spec.date === 'expiry' ? 15 : 0)}
            onMonth={(v) => {
              setMo(v);
              setHasDate(true);
            }}
            onYear={(v) => {
              setYr(v);
              setHasDate(true);
            }}
          />
          {futureMade && <Text style={styles.error}>{strings.part.future}</Text>}
        </View>
      )}

      <Text style={[type.caption, styles.muted]}>{s.regenerateNote}</Text>
      <Button label={s.save} onPress={save} disabled={saving || futureMade} variant={futureMade ? 'muted' : 'primary'} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  chips: { flexDirection: 'row', gap: 6 },
  block: { gap: 6 },
  count: { fontSize: 30, lineHeight: 34, letterSpacing: 0 },
  muted: { color: colors.muted },
  error: { ...type.captionStrong, color: tierColors.critical.fg },
});
