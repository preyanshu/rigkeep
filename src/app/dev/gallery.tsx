import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Card, SelectCard } from '@/components/Card';
import { Chip, Tag, TierTag } from '@/components/Chip';
import { GlassGroup, useGlassMode, type GlassMode } from '@/components/glass/Glass';
import { GlassIconButton, GlassLabel, GlassPill } from '@/components/glass/GlassPill';
import { GlassTabBar, TAB_BAR_HEIGHT, type TabKey } from '@/components/glass/GlassTabBar';
import { Icon, iconNames } from '@/components/Icon';
import { IconBubble } from '@/components/IconBubble';
import { RoadGauge } from '@/components/RoadGauge';
import { FifthWheelArt, MotorhomeArt, Roamy, type RoamyMood } from '@/components/Roamy';
import { Scene } from '@/components/scene/Scene';
import { getDatabase } from '@/db/database';
import { resetAllData } from '@/db/repo';
import { Rise } from '@/motion/Rise';
import { useOnboarding } from '@/onboarding/store';
import { discardAllPhotos } from '@/photos';
import { usePro } from '@/state/pro';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';
import { colors, scenePalettes, tierColors, type TimeOfDay } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const g = strings.gallery;
const sample = g.sample;
const TIMES: TimeOfDay[] = ['dawn', 'day', 'gold', 'dusk', 'night'];
const MOODS: RoamyMood[] = ['happy', 'cheer', 'sleep'];
const MODES: GlassMode[] = ['glass', 'blur', 'solid'];

/** Hidden developer gallery: every Phase 0 building block, matched to the designs. */
export default function Gallery() {
  if (!__DEV__) return <Redirect href="/" />;
  return <GalleryContent />;
}

function GalleryContent() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const glassMode = useGlassMode();
  const [tab, setTab] = useState<TabKey>('home');
  const [sheet, setSheet] = useState(false);
  const [gauge, setGauge] = useState({ value: 72, from: 72, key: 0 });
  const [choice, setChoice] = useState(2);
  const [filter, setFilter] = useState(0);
  const [goal, setGoal] = useState(true);
  const devPro = usePro((x) => x.devOverride);
  const setDevOverride = usePro((x) => x.setDevOverride);
  const loadRig = useRig((x) => x.load);

  const resetSetup = async () => {
    await resetAllData(await getDatabase());
    discardAllPhotos();
    useOnboarding.setState({ hydrated: false });
    router.replace('/');
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 48 }}>
        {/* Home hero replica (compare with design/15-home.png) */}
        <Scene time="day" height={412} groundY={340} scale={0.5} horizonY={187} sun={{ cx: 318, cy: 122, r: 34 }} sunRise driving>
          <View style={[styles.gaugeAbs, { left: (width - 262) / 2 }]}>
            <RoadGauge value={78} />
          </View>
          <Roamy size={126} driveIn style={[styles.abs, { left: width / 2 - 63, top: 292 }]} />
          <GlassGroup style={[styles.floatRow, { top: Math.max(52, insets.top + 8) }]}>
            <GlassPill rigName={sample.rigName} onPress={() => setSheet(true)} />
            <GlassIconButton icon="bell" accessibilityLabel={strings.common.reminders} onPress={() => {}} />
          </GlassGroup>
        </Scene>

        <View style={styles.body}>
          <Rise index={0}>
            <Text style={type.h1}>{g.title}</Text>
            <Text style={[type.body, styles.muted]}>{g.subtitle}</Text>
            <Text style={[type.captionStrong, styles.muted]}>{g.glassMode(glassMode)}</Text>
            <Button label={g.resetSetup} variant="outline" icon="back" onPress={resetSetup} style={styles.reset} />
            <Button label={g.openPoster} variant="outline" icon="flag" onPress={() => router.push('/trip-ready')} style={styles.reset} />
            <Button label={g.openPaywall} variant="outline" icon="star" onPress={() => router.push('/paywall')} style={styles.reset} />
            <View style={[styles.row, styles.reset]}>
              <Text style={[type.label, styles.flex]}>{g.pretendPro}</Text>
              <Switch
                value={devPro}
                onValueChange={async (on) => {
                  await setDevOverride(on);
                  await loadRig();
                }}
                accessibilityLabel={g.pretendPro}
              />
            </View>
          </Rise>

          <Section title={g.sections.colors}>
            <View style={styles.wrap}>
              {Object.entries(colors)
                .filter(([, v]) => v.startsWith('#'))
                .map(([k, v]) => (
                  <Swatch key={k} name={k} value={v} />
                ))}
              {Object.entries(tierColors).map(([k, v]) => (
                <Swatch key={k} name={k} value={v.bg} fg={v.fg} />
              ))}
            </View>
          </Section>

          <Section title={g.sections.type}>
            <Text style={type.display}>{sample.typeDisplay}</Text>
            <Text style={type.h1}>{sample.typeH1}</Text>
            <Text style={type.title}>{sample.typeTitle}</Text>
            <Text style={[type.body, styles.muted]}>{sample.typeBody}</Text>
            <Text style={type.label}>{sample.batteryTitle}</Text>
            <Text style={[type.caption, styles.muted]}>{sample.typeCaption}</Text>
          </Section>

          <Section title={g.sections.scenes}>
            {TIMES.map((t) => (
              <View key={t} style={styles.sceneCard}>
                <Scene time={t} height={200} groundY={150} scale={0.42} horizonY={92} sun={{ cx: 306, cy: 86, r: 30 }} driving>
                  <Roamy size={110} mood={t === 'night' ? 'sleep' : 'happy'} style={[styles.abs, { left: 40, top: 112 }]} />
                  <Text style={[type.captionStrong, styles.sceneLabel, { color: t === 'night' ? colors.cream : colors.ink }]}>
                    {t} {scenePalettes[t].skyUpper} / {scenePalettes[t].skyLower}
                  </Text>
                </Scene>
              </View>
            ))}
          </Section>

          <Section title={g.sections.roamy}>
            <View style={styles.rowWrap}>
              {MOODS.map((m) => (
                <View key={m} style={styles.center}>
                  <Roamy size={110} mood={m} />
                  <Text style={type.caption}>{g.moods[m]}</Text>
                </View>
              ))}
            </View>
            <View style={styles.rowWrap}>
              <Roamy size={34} still />
              <Roamy size={92} still />
              <FifthWheelArt />
              <MotorhomeArt />
            </View>
          </Section>

          <Section title={g.sections.gauge}>
            <View style={styles.gaugeStage}>
              <RoadGauge key={gauge.key} value={gauge.value} from={gauge.from} />
            </View>
            <View style={styles.row}>
              <Button
                label={g.gaugeReplay}
                variant="dark"
                compact
                style={styles.flex}
                onPress={() => setGauge((p) => ({ value: 84, from: 72, key: p.key + 1 }))}
              />
              <Button label={g.gaugeReset} variant="ghost" onPress={() => setGauge((p) => ({ value: 72, from: 72, key: p.key + 1 }))} />
            </View>
            <View style={styles.rowWrap}>
              <RoadGauge value={78} width={140} showValue={false} />
              <RoadGauge value={94} width={140} showValue={false} />
            </View>
          </Section>

          <Section title={g.sections.buttons}>
            <Button label={sample.setUp} />
            <Button label={strings.common.markDone} variant="dark" icon="check" />
            <Button label={sample.checkOff} variant="muted" />
            <View style={styles.row}>
              <Button label={sample.addPhoto} variant="outline" icon="camera" style={styles.flex} />
              <Button label={sample.addNote} variant="outline" icon="note" style={styles.flex} />
            </View>
            <Button label={sample.restore} variant="ghost" />
          </Section>

          <Section title={g.sections.cards}>
            <Card>
              <View style={styles.row}>
                <IconBubble icon="roof" tone="critical" size="lg" />
                <View style={styles.flex}>
                  <Text style={type.title}>{sample.roofTitle}</Text>
                  <Text style={[type.caption, styles.muted]}>
                    <Text style={{ color: tierColors.critical.fg, fontFamily: fonts.bold }}>{sample.lateLine}</Text>
                    {sample.lateRest}
                  </Text>
                </View>
              </View>
              <Button label={strings.common.markDone} icon="check" compact />
            </Card>
            <SelectCard selected={goal} multi onPress={() => setGoal((v) => !v)} accessibilityLabel={sample.batteryTitle}>
              <IconBubble icon="clock" size="md" />
              <Text style={[type.labelLarge, styles.flex]}>{sample.batteryTitle}</Text>
              <View style={[styles.dot, { backgroundColor: goal ? colors.pine : colors.line }]}>
                <Icon name="check" size={16} color={colors.white} />
              </View>
            </SelectCard>
          </Section>

          <Section title={g.sections.chips}>
            <View style={styles.chipRow}>
              {[sample.thisYear, sample.beforeThat, sample.notSure].map((l, i) => (
                <Chip key={l} label={l} selected={choice === i} onPress={() => setChoice(i)} />
              ))}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              {sample.filters.map((l, i) => (
                <Chip key={l} label={l} kind="filter" selected={filter === i} onPress={() => setFilter(i)} />
              ))}
            </ScrollView>
            <View style={styles.rowWrap}>
              <TierTag tier="critical" />
              <TierTag tier="seasonal" />
              <TierTag tier="routine" />
              <Tag tone="critical" label={sample.dueNow} />
              <Tag tone="seasonal" label={sample.thisMonth} />
              <Tag tone="seasonal" label={sample.nineDays} />
              <Tag tone="pro" label={strings.common.pro} />
              <Tag tone="soon" label={strings.common.soon} />
            </View>
          </Section>

          <Section title={g.sections.bubbles}>
            <View style={styles.rowWrap}>
              <IconBubble icon="battery" tone="seasonal" size="sm" />
              <IconBubble icon="clock" tone="routine" size="md" />
              <IconBubble icon="roof" tone="critical" size="lg" />
              <IconBubble icon="roof" tone="critical" size="xl" />
            </View>
          </Section>

          <Section title={g.sections.icons}>
            <View style={styles.wrap}>
              {iconNames.map((n) => (
                <View key={n} style={styles.iconCell}>
                  <Icon name={n} />
                  <Text style={[type.caption, styles.muted]} numberOfLines={1}>
                    {n}
                  </Text>
                </View>
              ))}
            </View>
          </Section>

          <Section title={g.sections.glass}>
            <Text style={[type.caption, styles.muted]}>{sample.glassOnScene}</Text>
            {MODES.map((m) => (
              <View key={m} style={styles.sceneCard}>
                <Scene time={m === 'solid' ? 'night' : 'day'} height={150} groundY={112} scale={0.34} horizonY={70} sun={{ cx: 320, cy: 60, r: 24 }}>
                  <View style={[styles.floatRow, { top: 16 }]}>
                    <GlassPill rigName={sample.rigName} onPress={() => {}} mode={m} />
                    <GlassIconButton icon="bell" accessibilityLabel={strings.common.reminders} onPress={() => {}} mode={m} />
                  </View>
                  <View style={[styles.abs, styles.row, { left: 16, top: 72 }]}>
                    <GlassLabel text={sample.glassForced(m)} mode={m} />
                    <GlassIconButton icon="close" tone="dark" accessibilityLabel={strings.common.close} onPress={() => {}} mode={m} />
                  </View>
                </Scene>
              </View>
            ))}
          </Section>

          <Section title={g.sections.sheet}>
            <Button label={g.openSheet} variant="dark" onPress={() => setSheet(true)} />
          </Section>

          <Section title={g.sections.tabbar}>
            <View style={styles.tabStage}>
              <GlassTabBar inline active={tab} onSelect={setTab} />
            </View>
          </Section>
        </View>
      </ScrollView>

      <GlassTabBar active={tab} onSelect={setTab} />

      <BottomSheet visible={sheet} onClose={() => setSheet(false)}>
        <View style={styles.row}>
          <IconBubble icon="roof" tone="critical" size="xl" />
          <View style={styles.flex}>
            <Text style={[type.title, { fontSize: 24, lineHeight: 27.6 }]}>{g.sheetTitle}</Text>
            <Text style={[type.caption, styles.muted]}>{g.sheetSubtitle}</Text>
          </View>
        </View>
        <Text style={[type.body, styles.muted]}>{g.sheetBody}</Text>
        <Button label={strings.common.close} onPress={() => setSheet(false)} />
      </BottomSheet>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={type.section} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Swatch({ name, value, fg }: { name: string; value: string; fg?: string }) {
  return (
    <View style={styles.swatch}>
      <View style={[styles.swatchChip, { backgroundColor: value }]}>
        {fg && <Text style={[type.tag, { color: fg }]}>Aa</Text>}
      </View>
      <Text style={type.caption} numberOfLines={1}>
        {name}
      </Text>
      <Text style={[type.caption, styles.muted]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 24, paddingTop: 24, gap: 28 },
  section: { gap: 12 },
  muted: { color: colors.muted },
  reset: { marginTop: 12 },
  abs: { position: 'absolute' },
  gaugeAbs: { position: 'absolute', top: 104 },
  floatRow: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  center: { alignItems: 'center', gap: 4 },
  flex: { flex: 1 },
  sceneCard: { borderRadius: 24, overflow: 'hidden', marginHorizontal: -8 },
  sceneLabel: { position: 'absolute', left: 16, top: 12 },
  gaugeStage: {
    backgroundColor: scenePalettes.day.skyLower,
    borderRadius: 24,
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 40,
  },
  chipRow: { flexDirection: 'row', gap: 6, backgroundColor: colors.white, borderRadius: 24, padding: 14 },
  filterRow: { gap: 8, paddingVertical: 2 },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  iconCell: { width: 72, alignItems: 'center', gap: 4, paddingVertical: 6 },
  swatch: { width: 96, gap: 2 },
  swatchChip: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabStage: { backgroundColor: scenePalettes.day.skyUpper, borderRadius: 24, padding: 16 },
});
