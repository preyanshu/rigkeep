import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { getDatabase } from '@/db/database';
import { getNotificationPrefs, setNotificationOptions } from '@/db/repo';
import { clampDailyTime, EARLIEST_MINUTES, LATEST_MINUTES } from '@/notifications/plan';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, radii, shadows } from '@/theme/tokens';
import { type } from '@/theme/typography';
import { Stepper } from './Stepper';

const t = strings.notify.settings;
const SLOT = 30;

type Opts = { dailyTime: string; tripPrompts: boolean; tireMilestones: boolean };

const toSlot = (hhmm: string) => {
  const [h, m] = clampDailyTime(hhmm).split(':').map(Number);
  return ((h ?? 9) * 60 + (m ?? 0)) / SLOT;
};
const fromSlot = (slot: number) => {
  const mins = slot * SLOT;
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
};
const clock = (slot: number) => strings.notify.clock(Math.floor((slot * SLOT) / 60), (slot * SLOT) % 60);

/** Daily summary time (never 9 PM to 8 AM) and the optional prompts. Saving re-plans notifications. */
export function ReminderSettings() {
  const load = useRig((x) => x.load);
  const [opts, setOpts] = useState<Opts | null>(null);

  useEffect(() => {
    getDatabase()
      .then(getNotificationPrefs)
      .then((p) => setOpts({ dailyTime: clampDailyTime(p.dailyTime), tripPrompts: p.tripPrompts, tireMilestones: p.tireMilestones }));
  }, []);

  if (!opts) return null;

  const save = async (next: Opts) => {
    setOpts(next);
    await setNotificationOptions(await getDatabase(), next);
    await load();
  };

  return (
    <View style={styles.card}>
      <View style={styles.block}>
        <Text style={type.label}>{t.time}</Text>
        <Stepper
          value={toSlot(opts.dailyTime)}
          min={EARLIEST_MINUTES / SLOT}
          max={LATEST_MINUTES / SLOT}
          onChange={(slot) => save({ ...opts, dailyTime: fromSlot(slot) })}
          format={clock}
          a11yLabel={(slot) => t.timeA11y(clock(slot))}
          decrementLabel={t.earlier}
          incrementLabel={t.later}
          valueStyle={styles.time}
        />
      </View>
      <Toggle
        title={t.trips}
        sub={t.tripsSub}
        value={opts.tripPrompts}
        onChange={(v) => save({ ...opts, tripPrompts: v })}
      />
      <Toggle
        title={t.tires}
        sub={t.tiresSub}
        value={opts.tireMilestones}
        onChange={(v) => save({ ...opts, tireMilestones: v })}
      />
    </View>
  );
}

function Toggle({ title, sub, value, onChange }: { title: string; sub: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={[styles.row, styles.divider]}>
      <View style={styles.flex}>
        <Text style={type.label}>{title}</Text>
        <Text style={[type.caption, styles.muted]}>{sub}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.pine, false: colors.line }}
        accessibilityLabel={title}
        accessibilityHint={sub}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, paddingHorizontal: 18, paddingVertical: 6 },
  block: { gap: 8, paddingVertical: 12 },
  time: { fontSize: 28, lineHeight: 32, letterSpacing: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  flex: { flex: 1, gap: 2 },
  muted: { color: colors.muted },
});
