import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Tag } from '@/components/Chip';
import { ErrorState } from '@/components/ErrorState';
import { GlassGroup } from '@/components/glass/Glass';
import { GlassIconButton, GlassPill } from '@/components/glass/GlassPill';
import { TAB_BAR_HEIGHT } from '@/components/glass/GlassTabBar';
import { IconBubble } from '@/components/IconBubble';
import { RigSwitcherSheet } from '@/components/RigSwitcherSheet';
import { useJobActions } from '@/components/useJobActions';
import { RoadGauge } from '@/components/RoadGauge';
import { Roamy } from '@/components/Roamy';
import { Scene } from '@/components/scene/Scene';
import type { EvaluatedTask } from '@/engine/evaluate';
import { dueLine, dueTag } from '@/format';
import { Rise } from '@/motion/Rise';
import { useIsPro } from '@/state/pro';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, radii, tierColors } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const t = strings.home;
const SCENE_H = 412;
const G = 340;
/** Coming up row: 54 tall plus a 2 pt gap; the heading takes ~25. */
const ROW_H = 56;
const HEADING_H = 25;
const MAX_COMING_UP = 3;

/** Home: Rig Health over the day scene, the one most urgent job, and what's coming up. */
export default function Home() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const evaluation = useRig((s) => s.evaluation);
  const rig = useRig((s) => s.input?.rig ?? null);
  const load = useRig((s) => s.load);
  const loadError = useRig((s) => s.loadError);
  const posterDue = useRig((s) => s.posterDue);
  const dismissPoster = useRig((s) => s.dismissPoster);
  const focused = useIsFocused();
  const { log } = useLocalSearchParams<{ log?: string }>();
  const { act, sheets } = useJobActions();
  const isPro = useIsPro();
  const [switcher, setSwitcher] = useState(false);
  const top = insets.top - 47;
  // Home never scrolls: show as many upcoming jobs as fit above the tab bar.
  const [sheetH, setSheetH] = useState(0);
  const [cardH, setCardH] = useState(0);
  const tabSpace = TAB_BAR_HEIGHT + Math.max(insets.bottom, 22) + 12;
  const listRoom = sheetH - cardH - 14 - tabSpace - HEADING_H;
  const fits = sheetH && cardH ? Math.max(0, Math.min(MAX_COMING_UP, Math.floor(listRoom / ROW_H))) : MAX_COMING_UP;

  // "Mark done" from a multi-job notification: open that job's Log sheet.
  useEffect(() => {
    if (!log || !evaluation) return;
    const task = evaluation.tasks.find((x) => x.instance.id === log);
    router.setParams({ log: undefined });
    if (task) act(task);
  }, [act, evaluation, log]);

  // Just became Trip Ready: show the poster once, when Home is in view.
  useEffect(() => {
    if (focused && posterDue) {
      dismissPoster();
      router.push('/trip-ready');
    }
  }, [dismissPoster, focused, posterDue]);

  // Re-evaluate on focus so day rollovers and Undo show up.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (loadError && !evaluation) return <ErrorState onRetry={load} />;

  const [urgent, ...rest] = evaluation?.queue ?? [];
  const comingUp = rest.slice(0, fits);

  return (
    <View style={styles.screen}>
      <Scene
        time="day"
        height={SCENE_H + top}
        groundY={G + top}
        scale={0.5}
        horizonY={187 + top}
        sun={{ cx: 318, cy: 122 + top, r: 34 }}
        driving
      >
        {evaluation && (
          <View style={[styles.gauge, { top: 104 + top, left: width / 2 - 131 }]}>
            <RoadGauge value={Math.round(evaluation.health)} />
          </View>
        )}
        <Roamy size={126} driveIn style={{ position: 'absolute', left: width / 2 - 63, top: G + top - 48 }} />
      </Scene>

      <GlassGroup style={[styles.floatRow, { top: insets.top + 5 }]}>
        {rig ? (
          <GlassPill
            rigName={rig.name}
            onPress={() => setSwitcher(true)}
            // Dev builds: long-press opens the hidden component gallery.
            onLongPress={__DEV__ ? () => router.push('/dev/gallery') : undefined}
          />
        ) : (
          <View />
        )}
        <GlassIconButton
          icon="bell"
          accessibilityLabel={strings.common.reminders}
          onPress={() => router.push({ pathname: '/onboarding/reminders', params: { mode: 'settings' } })}
        />
      </GlassGroup>

      <View style={[styles.sheet, { top: G + top + 46 }]} onLayout={(e) => setSheetH(e.nativeEvent.layout.height)}>
        <View style={styles.pinned} onLayout={(e) => setCardH(e.nativeEvent.layout.height)}>
          {urgent ? (
            <Rise index={3}>
              <Card>
                <View style={styles.row}>
                  <IconBubble icon={urgent.template.icon} tone={urgent.template.tier} size="lg" />
                  <View style={styles.flex}>
                    <Text style={type.title}>{urgent.template.title}</Text>
                    <DueLineText task={urgent} />
                  </View>
                </View>
                {urgent.due.awaitingDate ? (
                  <Button label={strings.due.addDate} icon="clock" compact onPress={() => act(urgent)} />
                ) : (
                  <Button label={strings.common.markDone} icon="check" compact onPress={() => act(urgent)} />
                )}
              </Card>
            </Rise>
          ) : (
            evaluation && (
              <Rise index={3}>
                <Card>
                  <View style={styles.row}>
                    <Roamy size={72} mood="cheer" still accessibilityLabel="" />
                    <View style={styles.flex}>
                      <Text style={type.title}>{t.caughtUp}</Text>
                      <Text style={[type.caption, styles.muted]}>{t.caughtUpSub}</Text>
                    </View>
                  </View>
                </Card>
              </Rise>
            )
          )}
        </View>
        <View style={styles.listBody}>
          {comingUp.length > 0 && (
            <View style={styles.list}>
              <Rise index={4}>
                <Text style={[type.section, styles.heading]} accessibilityRole="header">
                  {t.comingUp}
                </Text>
              </Rise>
              {comingUp.map((task, i) => (
                <Rise key={task.instance.id} index={5 + i}>
                  <Pressable
                    style={styles.item}
                    onPress={task.due.awaitingDate ? () => act(task) : undefined}
                    disabled={!task.due.awaitingDate}
                    accessibilityRole={task.due.awaitingDate ? 'button' : undefined}
                    accessibilityLabel={`${task.template.title}, ${strings.tiers[task.template.tier]}, ${dueTag(task)}`}
                  >
                    <IconBubble icon={task.template.icon} tone={task.template.tier} size="sm" />
                    <View style={styles.flex}>
                      <Text style={type.label} numberOfLines={1}>
                        {task.template.title}
                      </Text>
                      <Text style={[type.caption, styles.muted]}>{strings.tiers[task.template.tier]}</Text>
                    </View>
                    <Tag tone={task.template.tier} label={dueTag(task)} style={styles.tag} />
                  </Pressable>
                </Rise>
              ))}
            </View>
          )}
        </View>
      </View>

      {sheets}
      <RigSwitcherSheet
        visible={switcher}
        onClose={() => setSwitcher(false)}
        onAdd={() => (isPro ? router.push('/add-rig') : router.push({ pathname: '/paywall', params: { from: 'addRig' } }))}
      />
    </View>
  );
}

function DueLineText({ task }: { task: EvaluatedTask }) {
  const line = dueLine(task);
  return (
    <Text style={[type.caption, styles.muted]}>
      {line.lead && <Text style={styles.late}>{line.lead}</Text>}
      {line.rest}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1, gap: 3 },
  muted: { color: colors.muted },
  late: { color: tierColors.critical.fg, fontFamily: fonts.bold },
  gauge: { position: 'absolute' },
  floatRow: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.paper,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
  },
  pinned: { paddingTop: 20, paddingHorizontal: 16 },
  listBody: { paddingTop: 14, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  list: { paddingHorizontal: 8, gap: 2 },
  heading: { marginBottom: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54 },
  tag: { alignSelf: 'center' },
});
