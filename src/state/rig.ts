import { create } from 'zustand';
import { getDatabase } from '@/db/database';
import {
  endStorage,
  getNotificationPrefs,
  startStorage,
  getSetting,
  listRigs,
  setSetting,
  loadEvaluateInput,
  logTaskDone,
  newId,
  setIntervalOverride,
  setLugTorqueSpec,
  syncRigTasks,
  undoLog,
  upsertComponent,
  type LogInput,
} from '@/db/repo';
import { todayISO, type ISODate } from '@/engine/dates';
import { evaluateRig, previewCompletion, type EvaluateInput, type RigEvaluation } from '@/engine/evaluate';
import type { Component, NextDue } from '@/engine/types';
import { ACTIVE_RIG_KEY } from '@/onboarding/saveRig';
import { syncNotifications } from '@/notifications/scheduler';
import { syncWidgets } from '@/widgets/sync';
import { discardPhoto, keepPhoto } from '@/photos';
import { deleteSealChecksForLog } from '@/rig/repo';

const TRIP_READY_KEY = 'tripReady';

export type LogResult = {
  logId: string;
  templateId: string;
  before: number;
  after: number;
  next: NextDue | null;
};

type State = {
  input: EvaluateInput | null;
  evaluation: RigEvaluation | null;
  remindersOn: boolean;
  /** Local data failed to load (screens show a retry). */
  loadError: boolean;
  /** The rig just became Trip Ready: show the poster once. */
  posterDue: boolean;
  dismissPoster: () => void;
  /** Loads the active rig (or the first one) and evaluates it. */
  load: () => Promise<RigEvaluation | null>;
  /** Health after logging this job, without saving. */
  preview: (instanceId: string, done: { date: ISODate; miles: number | null }) => RigEvaluation | null;
  /** Logs a job. `photoUri` is the picker's URI; it is copied to permanent storage first. */
  logDone: (input: Omit<LogInput, 'rigId'>) => Promise<LogResult>;
  undo: (logId: string) => Promise<void>;
  /** Saves a part answer (date, or "don't have one") and re-plans without losing history. */
  setPart: (component: Component) => Promise<void>;
  /** Edits a job's interval; nulls restore the "Default (generic)" value. */
  setInterval: (instanceId: string, override: { months: number | null; miles: number | null }) => Promise<void>;
  setLugSpec: (spec: string | null) => Promise<void>;
  /** Makes another rig the active one. */
  switchRig: (rigId: string) => Promise<void>;
  /** Puts the rig in storage (use-based jobs pause) or takes it out. */
  setStored: (stored: boolean, on: ISODate) => Promise<void>;
};

export const useRig = create<State>((set, get) => {
  /** Loads the active rig (or the first one), evaluates it and syncs notifications and widgets. */
  const loadAll = async (): Promise<RigEvaluation | null> => {
    const db = await getDatabase();
    const rigId = (await getSetting(db, ACTIVE_RIG_KEY)) ?? (await listRigs(db))[0]?.id ?? null;
    const input = rigId ? await loadEvaluateInput(db, rigId, todayISO()) : null;
    const evaluation = input ? evaluateRig(input) : null;
    const prefs = await getNotificationPrefs(db);
    // Show the poster once per crossing into Trip Ready (not again until it is lost and regained).
    let posterDue = get().posterDue;
    if (input && evaluation) {
      const key = `${TRIP_READY_KEY}.${input.rig.id}`;
      const was = await getSetting(db, key);
      const now = evaluation.tripReady ? '1' : '0';
      if (now === '1' && was !== '1') posterDue = true;
      if (now === '0') posterDue = false;
      if (was !== now) await setSetting(db, key, now);
    }
    set({ input, evaluation, remindersOn: prefs.enabled, posterDue });
    // Every change lands here: re-plan notifications (never duplicated) and push widget timelines.
    syncNotifications(db, input);
    syncWidgets(input);
    return evaluation;
  };

  return {
    input: null,
    evaluation: null,
    remindersOn: false,
    loadError: false,
    posterDue: false,
    dismissPoster: () => set({ posterDue: false }),

    load: async () => {
      try {
        const evaluation = await loadAll();
        set({ loadError: false });
        return evaluation;
      } catch {
        set({ loadError: true });
        return null;
      }
    },

    preview: (instanceId, done) => {
      const input = get().input;
      return input ? previewCompletion({ ...input, today: todayISO() }, instanceId, done) : null;
    },

    logDone: async (entry) => {
      const { input, evaluation } = get();
      if (!input || !evaluation) throw new Error('No rig loaded');
      const before = evaluation.health;
      const db = await getDatabase();
      const photo = entry.photoUri ? await keepPhoto(entry.photoUri, newId()) : null;
      let logId: string;
      try {
        logId = await logTaskDone(db, { ...entry, photoUri: photo, rigId: input.rig.id });
      } catch (e) {
        discardPhoto(photo);
        throw e;
      }
      const after = await get().load();
      const task = after?.tasks.find((t) => t.instance.id === entry.instanceId);
      return {
        logId,
        templateId: task?.template.id ?? '',
        before,
        after: after?.health ?? before,
        next: task?.due ?? null,
      };
    },

    setPart: async (component) => {
      const rigId = get().input?.rig.id;
      if (!rigId) return;
      const db = await getDatabase();
      await upsertComponent(db, rigId, component);
      await syncRigTasks(db, rigId);
      await get().load();
    },

    setInterval: async (instanceId, override) => {
      await setIntervalOverride(await getDatabase(), instanceId, override);
      await get().load();
    },

    setLugSpec: async (spec) => {
      const rigId = get().input?.rig.id;
      if (!rigId) return;
      await setLugTorqueSpec(await getDatabase(), rigId, spec?.trim() ? spec.trim() : null);
      await get().load();
    },

    setStored: async (stored, on) => {
      const rigId = get().input?.rig.id;
      if (!rigId) return;
      const db = await getDatabase();
      if (stored) await startStorage(db, rigId, on);
      else await endStorage(db, rigId, on);
      await get().load();
    },

    switchRig: async (rigId) => {
      await setSetting(await getDatabase(), ACTIVE_RIG_KEY, rigId);
      await get().load();
    },

    undo: async (logId) => {
      const db = await getDatabase();
      discardPhoto(await undoLog(db, logId));
      // A seal check saved with this job goes too.
      (await deleteSealChecksForLog(db, logId)).forEach(discardPhoto);
      await get().load();
    },
  };
});
