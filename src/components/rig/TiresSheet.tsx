import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Tag } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { TireCodeEntry } from '@/components/onboarding/TireCodeEntry';
import { Stepper } from '@/components/Stepper';
import { tireLabel, type Axles, type TirePosition, type TireSlot } from '@/rig/tires';
import { useTires } from '@/state/tires';
import { strings } from '@/strings';
import { colors, radii, shadows } from '@/theme/tokens';
import { type } from '@/theme/typography';

const t = strings.tires;
const STAGE_TONE = { good: 'routine', inspect: 'seasonal', replace: 'critical' } as const;

/** Every tire with its own date code; replacing one leaves the rest alone. */
export function TiresSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <BottomSheet visible={visible} onClose={onClose} height={Math.min(700, height - insets.top - 24)}>
      {visible && <TiresForm onClose={onClose} />}
    </BottomSheet>
  );
}

function TiresForm({ onClose }: { onClose: () => void }) {
  const setup = useTires((x) => x.setup);
  const slots = useTires((x) => x.slots);
  const setTire = useTires((x) => x.setTire);
  const setAll = useTires((x) => x.setAll);
  const setSetup = useTires((x) => x.setSetup);
  // Which tire is being edited: a position, every tire, or none (the list).
  const [editing, setEditing] = useState<TirePosition | 'all' | null>(null);
  const label = (p: TirePosition) => tireLabel(p, setup.axles, t.positions);

  if (editing) {
    return (
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => setEditing(null)} accessibilityRole="button" style={styles.back}>
          <Icon name="back" size={18} />
          <Text style={type.label}>{editing === 'all' ? t.allReplaced : t.editTitle(label(editing))}</Text>
        </Pressable>
        <TireCodeEntry
          onDone={async (a) => {
            const change = { date: a.date, dateCode: a.kind === 'code' ? a.code : null, dateIsEstimate: a.kind === 'installed' };
            if (editing === 'all') await setAll(change);
            else await setTire({ ...change, position: editing });
            setEditing(null);
          }}
        />
      </ScrollView>
    );
  }

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.wrap} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={type.title} accessibilityRole="header">
            {t.title}
          </Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={strings.common.close} style={styles.close}>
            <Icon name="close" size={20} />
          </Pressable>
        </View>
        <Text style={[type.body, styles.muted]}>{t.body}</Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={[type.body, styles.muted]}>{t.axles}</Text>
            <Stepper
              value={setup.axles}
              min={1}
              max={3}
              onChange={(v) => setSetup({ ...setup, axles: v as Axles })}
              format={t.axlesValue}
              a11yLabel={t.axlesA11y}
              decrementLabel={t.fewer}
              incrementLabel={t.more}
            />
          </View>
          <View style={[styles.row, styles.last]}>
            <Text style={[type.body, styles.muted]}>{t.spare}</Text>
            <Switch
              value={setup.spare}
              onValueChange={(spare) => setSetup({ ...setup, spare })}
              trackColor={{ true: colors.pine, false: colors.line }}
              accessibilityLabel={t.spare}
            />
          </View>
        </View>

        <View style={styles.card}>
          {slots.map((s, i) => (
            <TireRow key={s.position} slot={s} label={label(s.position)} last={i === slots.length - 1} onPress={() => setEditing(s.position)} />
          ))}
        </View>
        {setup.spare && <Text style={[type.caption, styles.muted]}>{t.spareNote}</Text>}
      </ScrollView>
      <Button label={t.allReplaced} variant="outline" onPress={() => setEditing('all')} style={styles.all} />
    </View>
  );
}

function TireRow({ slot, label, last, onPress }: { slot: TireSlot; label: string; last: boolean; onPress: () => void }) {
  const detail = !slot.date
    ? t.noDate
    : [
        slot.age ? t.age(slot.age.years, slot.age.months) : null,
        slot.dateCode ? t.code(slot.dateCode) : slot.dateIsEstimate ? t.installed : null,
        slot.inherited ? t.sameAsSetup : null,
      ]
        .filter(Boolean)
        .join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${detail}${slot.age ? `. ${t.stage[slot.age.stage]}` : ''}`}
      style={[styles.row, last && styles.last]}
    >
      <View style={styles.flex}>
        <Text style={type.label}>{label}</Text>
        <Text style={[type.caption, styles.muted]}>{detail}</Text>
      </View>
      {slot.age && <Tag tone={STAGE_TONE[slot.age.stage]} label={t.stage[slot.age.stage]} />}
      <Icon name="forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 14, paddingBottom: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.closeFill, alignItems: 'center', justifyContent: 'center' },
  muted: { color: colors.muted },
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, paddingHorizontal: 18, paddingVertical: 4 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  last: { borderBottomWidth: 0 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  all: { marginTop: 8, marginBottom: 12 },
});
