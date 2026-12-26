import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getBackupStatus, type BackupStatus } from '@/backup/backup';
import { isBackupDue } from '@/backup/format';
import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ErrorState';
import { TAB_BAR_HEIGHT } from '@/components/glass/GlassTabBar';
import { PartDateSheet } from '@/components/PartDateSheet';
import { IntervalSheet } from '@/components/rig/IntervalSheet';
import { DataRow } from '@/components/rig/DataRow';
import { LugSheet } from '@/components/rig/LugSheet';
import { PartSheet } from '@/components/rig/PartSheet';
import { JobGroup } from '@/components/rig/JobGroup';
import { PartTile } from '@/components/rig/PartTile';
import { NeedsAttentionCard } from '@/components/rig/NeedsAttentionCard';
import { RigIllustration } from '@/components/rig/RigIllustration';
import { TireLifeCard } from '@/components/rig/TireLifeCard';
import { Scene } from '@/components/scene/Scene';
import { useJobActions } from '@/components/useJobActions';
import type { EvaluatedTask } from '@/engine/evaluate';
import type { Tier } from '@/engine/types';
import { seedTemplates } from '@/engine/seeds';
import { todayISO } from '@/engine/dates';
import { formatMiles, relativeDay, shortDate } from '@/format';
import { Rise } from '@/motion/Rise';
import { needsAttention, partRow, partsFor, partTag, type PartSpec } from '@/rig/parts';
import { useRig } from '@/state/rig';
import { useWarranty } from '@/state/warranty';
import { useBinder } from '@/state/binder';
import { binderRow } from '@/binder/row';
import { useTires } from '@/state/tires';
import { useSeals } from '@/state/seals';
import { oldestRoadTire, tireLabel } from '@/rig/tires';
import { areasNeedingWork, sortChecks } from '@/rig/seals';
import { TiresSheet } from '@/components/rig/TiresSheet';
import { GeneratorSheet } from '@/components/rig/GeneratorSheet';
import { StorageSheet } from '@/components/rig/StorageSheet';
import { useGenerator } from '@/state/generator';
import { generatorState, oilDue, exerciseDue } from '@/rig/generator';
import { currentStorage } from '@/engine/storage';
import { warrantyRow } from '@/warranty/row';
import { strings } from '@/strings';
import { colors, radii } from '@/theme/tokens';
import { fonts, type } from '@/theme/typography';

const s = strings.rig;
const G = 346;
const TEMPLATE_ORDER = new Map(seedTemplates.map((t, i) => [t.id, i]));
const TIERS: readonly Tier[] = ['critical', 'seasonal', 'routine'];

/** My rig: the rig with status pins, tire life, parts and every job's interval. */
export default function RigTab() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const input = useRig((x) => x.input);
  const evaluation = useRig((x) => x.evaluation);
  const load = useRig((x) => x.load);
  const loadError = useRig((x) => x.loadError);
  const { act, sheets } = useJobActions();
  const top = insets.top - 47;

  const [part, setPart] = useState<PartSpec | null>(null);
  const [interval, setIntervalTask] = useState<EvaluatedTask | null>(null);
  const [lugOpen, setLugOpen] = useState(false);
  const [tireEdit, setTireEdit] = useState(false);
  const [backup, setBackup] = useState<BackupStatus | null>(null);
  const warranty = useWarranty((x) => x.data);
  const tireSetup = useTires((x) => x.setup);
  const tireSlots = useTires((x) => x.slots);
  const seals = useSeals((x) => x.checks);
  const binder = useBinder((x) => x.data);
  const generator = useGenerator((x) => x.generator);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [storageOpen, setStorageOpen] = useState(false);
  const [tiresOpen, setTiresOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      load()
        .then(() => Promise.all([useWarranty.getState().load(), useTires.getState().load(), useSeals.getState().load(), useBinder.getState().load(), useGenerator.getState().load()]))
        .catch(() => undefined);
      getBackupStatus().then(setBackup, () => setBackup(null));
    }, [load]),
  );

  const tasks = useMemo(() => evaluation?.tasks ?? [], [evaluation]);
  const attention = useMemo(() => needsAttention(evaluation?.queue ?? []), [evaluation]);
  const jobs = useMemo(
    () => [...tasks].sort((a, b) => (TEMPLATE_ORDER.get(a.template.id) ?? 0) - (TEMPLATE_ORDER.get(b.template.id) ?? 0)),
    [tasks],
  );

  if (!input || !evaluation) return loadError ? <ErrorState onRetry={load} /> : <View style={styles.screen} />;
  const { rig, components } = input;
  const stored = currentStorage(input.storage ?? [], todayISO());
  const byKind = new Map(components.map((c) => [c.kind, c]));

  return (
    <View style={styles.screen}>
      <Scene time="day" height={412 + top} groundY={G + top} scale={0.575} horizonY={190 + top} sun={{ cx: 318, cy: 111 + top, r: 34 }} parallax={false}>
        <View style={[styles.titles, { top: 58 + top }]}>
          <Rise index={1}>
            <Text style={styles.name} accessibilityRole="header">
              {rig.name}
            </Text>
          </Rise>
          <Text style={type.label}>{s.subtitle(rig.modelYear, rig.miles > 0 ? formatMiles(rig.miles) : null)}</Text>
        </View>
        <RigIllustration
          type={rig.type}
          name={rig.name}
          width={rig.type === 'fifth_wheel' ? 240 : 228}
          centerX={width / 2}
          roadY={G + top + 32}
        />
      </Scene>

      <View style={[styles.sheet, { top: 386 + top }]}>
        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: TAB_BAR_HEIGHT + Math.max(insets.bottom, 22) + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[type.section, styles.heading, styles.first]} accessibilityRole="header">
            {s.attention}
          </Text>
          <Rise index={2}>
            <NeedsAttentionCard tasks={attention} onPick={act} />
          </Rise>
          <Rise index={3}>
            <TireLifeCard
              tires={byKind.get('tires')}
              oldest={oldestLabel(tireSlots, tireSetup)}
              onPress={() => (byKind.get('tires')?.date ? setTiresOpen(true) : setTireEdit(true))}
            />
          </Rise>

          <Text style={[type.section, styles.heading]} accessibilityRole="header">
            {s.partsTitle}
          </Text>
          <View style={styles.grid}>
            {partsFor(rig.type).map((spec) => {
              const c = byKind.get(spec.kind);
              const row = partRow(spec, c, tasks);
              const state = c?.state ?? 'unknown';
              return (
                <PartTile
                  key={spec.kind}
                  icon={spec.icon}
                  title={row.title}
                  detail={state === 'unknown' ? s.tapToSet : row.subtitle}
                  tag={partTag(spec, c, tasks)}
                  off={state === 'no'}
                  onPress={() => setPart(spec)}
                />
              );
            })}
            <PartTile
              icon="tire"
              title={s.lug}
              detail={s.lugSub(rig.lugTorqueSpec ?? null)}
              tag={rig.lugTorqueSpec ? null : { label: s.tags.notSet, tone: 'neutral' }}
              onPress={() => setLugOpen(true)}
            />
            <PartTile icon="flash" {...generatorTile(generator)} off={!generator} onPress={() => setGeneratorOpen(true)} />
          </View>

          <Text style={[type.section, styles.heading]} accessibilityRole="header">
            {s.jobsTitle}
          </Text>
          {TIERS.map((tier) => (
            <JobGroup key={tier} tier={tier} jobs={jobs.filter((t) => t.template.tier === tier)} onPick={setIntervalTask} />
          ))}
          <Text style={[type.section, styles.heading]} accessibilityRole="header">
            {s.dataTitle}
          </Text>
          <DataRow
            icon="snow"
            title={strings.storage.rowTitle}
            detail={stored ? strings.storage.rowOn(shortDate(stored.from)) : strings.storage.rowOff}
            tag={stored ? { label: strings.storage.tag, tone: 'routine' } : null}
            onPress={() => setStorageOpen(true)}
          />
          <DataRow icon="book" title={strings.binder.rowTitle} {...binderRow(binder, todayISO())} onPress={() => router.push('/binder')} />
          <DataRow
            icon="roof"
            title={strings.seals.rowTitle}
            {...sealRow(seals)}
            onPress={() => router.push('/seals')}
          />
          <DataRow icon="shield" title={strings.warranty.rowTitle} {...warrantyRow(warranty, todayISO())} onPress={() => router.push('/warranty')} />
          <DataRow icon="star" title={strings.resale.entry} detail={strings.resale.entrySub} onPress={() => router.push('/resale')} />
          <DataRow
            icon="download"
            title={strings.backup.rowTitle}
            detail={
              backup?.lastBackupAt
                ? strings.backup.rowLast(relativeDay(todayISO(new Date(backup.lastBackupAt)), todayISO()))
                : strings.backup.rowNever
            }
            tag={isBackupDue(backup?.dueOn ?? null, todayISO()) ? { label: strings.backup.due, tone: 'critical' } : null}
            onPress={() => router.push('/backup')}
          />
          <Button label={strings.privacy.link} variant="ghost" icon="lock" onPress={() => router.push('/privacy')} />
        </ScrollView>
      </View>

      <PartSheet spec={part} component={part ? byKind.get(part.kind) : undefined} onClose={() => setPart(null)} />
      <IntervalSheet task={interval} onClose={() => setIntervalTask(null)} />
      <LugSheet visible={lugOpen} onClose={() => setLugOpen(false)} />
      <PartDateSheet part={tireEdit ? 'tires' : null} onClose={() => setTireEdit(false)} />
      <GeneratorSheet
        visible={generatorOpen}
        onClose={() => {
          setGeneratorOpen(false);
          useGenerator.getState().load().catch(() => undefined);
        }}
      />
      <StorageSheet visible={storageOpen} current={stored} onClose={() => setStorageOpen(false)} />
      <TiresSheet
        visible={tiresOpen}
        onClose={() => {
          setTiresOpen(false);
          useTires.getState().load().catch(() => undefined);
        }}
      />
      {sheets}
    </View>
  );
}

/** Names the oldest tire once tires have their own dates. */
function oldestLabel(slots: ReturnType<typeof useTires.getState>['slots'], setup: ReturnType<typeof useTires.getState>['setup']) {
  if (slots.every((s) => s.inherited)) return null;
  const o = oldestRoadTire(slots);
  return o ? tireLabel(o.position, setup.axles, strings.tires.positions) : null;
}

function generatorTile(g: ReturnType<typeof useGenerator.getState>['generator']) {
  const t = strings.generator;
  if (!g) return { title: t.tileTitle, detail: t.tileAdd, tag: null };
  const today = todayISO();
  const oil = oilDue(g, today);
  const state = generatorState(g, today);
  const runDue = (exerciseDue(g, today)?.state ?? 'ok') === 'due';
  const detail = oil.state === 'due' ? t.tileOilDue : runDue ? t.tileRun : t.tileOil(Math.max(0, oil.hoursLeft));
  return { title: t.tileTitle, detail, tag: state === 'ok' ? null : { label: t.tagDue, tone: 'seasonal' as const } };
}

function sealRow(checks: ReturnType<typeof useSeals.getState>['checks']) {
  const latest = sortChecks(checks)[0];
  if (!latest) return { detail: strings.seals.rowEmpty, tag: null };
  const fix = areasNeedingWork(checks).length;
  const last = strings.seals.rowLast(relativeDay(latest.checkedOn, todayISO()));
  return {
    detail: fix ? `${last} \u00b7 ${strings.seals.rowFix(fix)}` : last,
    tag: fix ? { label: strings.seals.states.fix, tone: 'seasonal' as const } : null,
  };
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  titles: { position: 'absolute', left: 24, right: 24, gap: 4 },
  name: { fontFamily: fonts.headingHeavy, fontSize: 30, lineHeight: 31.2, letterSpacing: 30 * -0.025, color: colors.ink },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.paper,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
  },
  body: { paddingTop: 20, paddingHorizontal: 16, gap: 14 },
  heading: { marginTop: 10, paddingHorizontal: 8 },
  first: { marginTop: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
