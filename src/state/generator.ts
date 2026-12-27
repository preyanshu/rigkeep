import { create } from 'zustand';
import { getDatabase } from '@/db/database';
import { syncNotifications } from '@/notifications/scheduler';
import { deleteGenerator, getGenerator, logGeneratorOil, saveGenerator } from '@/rig/repo';
import type { Generator } from '@/rig/generator';
import type { ISODate } from '@/engine/dates';
import { useRig } from '@/state/rig';
import { strings } from '@/strings';

type State = {
  generator: Generator | null;
  load: () => Promise<void>;
  save: (g: Omit<Generator, 'id' | 'rigId'>) => Promise<void>;
  remove: () => Promise<void>;
  logOil: (entry: { hours: number; date: ISODate; costCents: number | null }) => Promise<void>;
  logExercise: (date: ISODate) => Promise<void>;
};

export const useGenerator = create<State>((set, get) => {
  const rigId = () => {
    const id = useRig.getState().input?.rig.id;
    if (!id) throw new Error('No rig loaded');
    return id;
  };
  const refresh = async () => {
    await get().load();
    syncNotifications(await getDatabase(), useRig.getState().input);
  };

  return {
    generator: null,

    load: async () => {
      const id = useRig.getState().input?.rig.id;
      set({ generator: id ? await getGenerator(await getDatabase(), id) : null });
    },

    save: async (g) => {
      await saveGenerator(await getDatabase(), { ...g, rigId: rigId() });
      await refresh();
    },

    remove: async () => {
      await deleteGenerator(await getDatabase(), rigId());
      await refresh();
    },

    logOil: async (entry) => {
      const t = strings.generator;
      await logGeneratorOil(await getDatabase(), rigId(), { ...entry, title: t.oilLogTitle, note: t.oilLogNote(entry.hours) });
      await refresh();
      // History and spend read log entries through the rig store.
      await useRig.getState().load();
    },

    logExercise: async (date) => {
      const g = get().generator;
      if (!g) return;
      await saveGenerator(await getDatabase(), { ...g, lastExerciseOn: date });
      await refresh();
    },
  };
});
