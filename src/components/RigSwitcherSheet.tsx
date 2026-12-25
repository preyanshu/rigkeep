import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getDatabase } from '@/db/database';
import { listRigs, loadEvaluateInput } from '@/db/repo';
import { todayISO } from '@/engine/dates';
import { evaluateRig } from '@/engine/evaluate';
import type { Rig } from '@/engine/types';
import { formatMiles } from '@/format';
import { useIsPro } from '@/state/pro';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, radii, shadows, tierColors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';
import { BottomSheet } from './BottomSheet';
import { Tag } from './Chip';
import { Icon } from './Icon';
import { FifthWheelArt, Roamy } from './Roamy';

const t = strings.rigs;

type Row = { rig: Rig; health: number };

/** Your rigs: switch between rigs; adding another is Pro. */
export function RigSwitcherSheet({
  visible,
  onClose,
  onAdd,
}: {
  visible: boolean;
  onClose: () => void;
  /** Called after the sheet closes; the caller opens Add rig or the paywall. */
  onAdd: () => void;
}) {
  const activeId = useRig((x) => x.input?.rig.id ?? null);
  const switchRig = useRig((x) => x.switchRig);
  const isPro = useIsPro();
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState(visible);
  const [next, setNext] = useState<'add' | null>(null);

  useEffect(() => {
    if (!visible) return;
    setOpen(true);
    (async () => {
      const db = await getDatabase();
      const rigs = await listRigs(db);
      const today = todayISO();
      const list: Row[] = [];
      for (const rig of rigs) {
        const input = await loadEvaluateInput(db, rig.id, today);
        list.push({ rig, health: input ? Math.round(evaluateRig(input).health) : 0 });
      }
      setRows(list);
    })();
  }, [visible]);

  const closed = () => {
    setOpen(false);
    onClose();
    if (next === 'add') onAdd();
    setNext(null);
  };

  return (
    <BottomSheet visible={visible && open} onClose={closed} paddingHorizontal={20}>
      <Text style={styles.title} accessibilityRole="header">
        {t.title}
      </Text>
      {rows.map(({ rig, health }) => {
        const active = rig.id === activeId;
        return (
          <Pressable
            key={rig.id}
            onPress={async () => {
              if (!active) await switchRig(rig.id);
              setOpen(false);
            }}
            style={[styles.card, { borderColor: active ? colors.pine : colors.white }]}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t.rowA11y(rig.name, health, active)}
          >
            <View style={styles.art}>
              {rig.type === 'travel_trailer' ? <Roamy size={92} still accessibilityLabel="" /> : <FifthWheelArt width={94} />}
            </View>
            <View style={styles.flex}>
              <Text style={[type.title, styles.name]} numberOfLines={2}>
                {rig.name}
              </Text>
              <Text style={[type.caption, styles.muted]}>{t.sub(rig.modelYear, rig.miles > 0 ? formatMiles(rig.miles) : null)}</Text>
            </View>
            <Text style={styles.pct}>{t.health(health)}</Text>
          </Pressable>
        );
      })}
      <Pressable
        onPress={() => {
          setNext('add');
          setOpen(false);
        }}
        style={styles.add}
        accessibilityRole="button"
        accessibilityLabel={isPro ? t.add : `${t.add}, ${strings.common.pro}`}
      >
        <View style={styles.plus}>
          <Icon name="plus" size={23} color={tierColors.routine.fg} />
        </View>
        <Text style={[type.labelLarge, styles.flex]}>{t.add}</Text>
        {!isPro && <Tag tone="pro" label={strings.common.pro} style={styles.center} />}
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.headingHeavy, fontSize: 28, lineHeight: 30, letterSpacing: 28 * -0.025, color: colors.ink, padding: 4 },
  card: {
    height: 104,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingLeft: 14,
    paddingRight: 16,
    borderRadius: 22,
    borderWidth: 3,
    backgroundColor: colors.white,
    boxShadow: shadows.selectCard,
  },
  art: { width: 96, alignItems: 'center' },
  flex: { flex: 1, gap: 2 },
  name: { fontSize: 18, lineHeight: 21 },
  muted: { color: colors.muted },
  pct: { fontFamily: fonts.headingHeavy, fontSize: 24, color: colors.ink },
  add: {
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    borderRadius: radii.selectCard,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.checkIdle,
  },
  plus: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: tierColors.routine.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { alignSelf: 'center' },
});
