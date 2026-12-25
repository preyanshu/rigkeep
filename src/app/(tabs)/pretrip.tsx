import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Confetti } from '@/components/Confetti';
import { TAB_BAR_HEIGHT } from '@/components/glass/GlassTabBar';
import { Icon } from '@/components/Icon';
import { Roamy } from '@/components/Roamy';
import { Scene } from '@/components/scene/Scene';
import { getDatabase } from '@/db/database';
import { listChecklist, resetChecklist, setChecklistItem, type ChecklistItem } from '@/db/repo';
import { easings } from '@/motion/motion';
import { Rise } from '@/motion/Rise';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, radii, shadows } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const t = strings.pretrip;
const G = 218;
/** How long the celebration shows before the list resets. */
const CELEBRATE_MS = 2600;

/** Pre-trip check: a saved checklist; Roamy drives on as items are ticked. */
export default function Pretrip() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const rigId = useRig((x) => x.input?.rig.id ?? null);
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [celebrating, setCelebrating] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const top = insets.top - 47;

  useFocusEffect(
    useCallback(() => {
      if (!rigId) return;
      let alive = true;
      getDatabase()
        .then((db) => listChecklist(db, rigId, t.items))
        .then((list) => alive && setItems(list));
      return () => {
        alive = false;
      };
    }, [rigId]),
  );

  const total = items.length || t.items.length;
  const done = items.filter((i) => i.checked).length;
  const left = total - done;

  // Roamy's road runs from 16 to width - 16 - his width (as in the design: 16 + n/8 * 216).
  const road = width - 32 - 128 + 14;
  const x = useSharedValue(16);
  useEffect(() => {
    const target = 16 + (done / total) * road;
    x.value = reduced ? target : withTiming(target, { duration: 600, easing: easings.gauge });
  }, [done, reduced, road, total, x]);
  const car = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const toggle = async (item: ChecklistItem) => {
    Haptics.selectionAsync();
    const checked = !item.checked;
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, checked } : i)));
    await setChecklistItem(await getDatabase(), item.id, checked);
  };

  const finish = async () => {
    if (!rigId) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCelebrating(true);
    await resetChecklist(await getDatabase(), rigId);
    timer.current = setTimeout(() => {
      setItems((list) => list.map((i) => ({ ...i, checked: false })));
      setCelebrating(false);
    }, CELEBRATE_MS);
  };

  return (
    <View style={styles.screen}>
      <Scene time="day" height={266 + top + 40} groundY={G + top} scale={0.364} horizonY={120 + top} sun={{ cx: 330, cy: 161 + top, r: 26 }} driving={celebrating}>
        <View style={[styles.header, { top: 58 + top }]}>
          <View style={styles.flex}>
            <Rise index={1}>
              <Text style={type.h1} accessibilityRole="header">
                {t.title}
              </Text>
            </Rise>
            <Text style={type.label} accessibilityLiveRegion="polite">
              {left === 0 || celebrating ? t.ready : t.toGo(left)}
            </Text>
          </View>
          <Text style={styles.count} accessibilityLabel={t.countA11y(done, total)}>
            {t.count(celebrating ? total : done, total)}
          </Text>
        </View>
        <Animated.View style={[styles.car, { top: 169 + top }, car]}>
          <Roamy size={128} mood={celebrating || left === 0 ? 'cheer' : 'happy'} driving={celebrating} />
        </Animated.View>
      </Scene>

      <View style={[styles.sheet, { top: 266 + top }]}>
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: TAB_BAR_HEIGHT + Math.max(insets.bottom, 22) + 24 }]}>
          <View style={styles.card}>
            {items.map((item, i) => (
              <Pressable
                key={item.id}
                onPress={() => toggle(item)}
                disabled={celebrating}
                style={[styles.row, i < items.length - 1 && styles.divider]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.checked }}
                accessibilityLabel={item.label}
              >
                <View style={[styles.box, item.checked ? styles.boxOn : styles.boxOff]}>
                  {item.checked && <Icon name="check" size={17} color={colors.white} />}
                </View>
                <Text style={[type.labelLarge, styles.flex]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <Button
            label={left === 0 ? t.finish : t.checkMore(left)}
            variant={left === 0 ? 'primary' : 'muted'}
            disabled={left > 0 || celebrating}
            onPress={finish}
          />
        </ScrollView>
      </View>

      {celebrating && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityLiveRegion="assertive">
          <Confetti width={width} top={top + 40} />
          <View style={[styles.toast, { top: 300 + top }]}>
            <Text style={type.title}>{t.celebrate}</Text>
            <Text style={[type.caption, styles.muted]}>{t.celebrateSub}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  muted: { color: colors.muted },
  header: { position: 'absolute', left: 24, right: 24, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  count: { fontFamily: fonts.headingHeavy, fontSize: 34, lineHeight: 35.4, letterSpacing: 34 * -0.03, color: colors.ink },
  car: { position: 'absolute', left: 0 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.paper,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },
  body: { paddingTop: 18, paddingHorizontal: 16, gap: 16 },
  card: { backgroundColor: colors.white, borderRadius: radii.card, boxShadow: shadows.card, paddingVertical: 4, paddingHorizontal: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 48 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  box: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  boxOn: { borderColor: colors.pine, backgroundColor: colors.pine },
  boxOff: { borderColor: colors.checkIdle, backgroundColor: colors.white },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: colors.white,
    borderRadius: radii.card,
    boxShadow: shadows.card,
    paddingVertical: 16,
    paddingHorizontal: 22,
    alignItems: 'center',
    gap: 2,
  },
});
