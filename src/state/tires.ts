import { create } from 'zustand';
import { getDatabase } from '@/db/database';
import { todayISO } from '@/engine/dates';
import { getTireSetup, listTires, saveTires, setTireSetup } from '@/rig/repo';
import { rowsAfterChange, rowsAllSame, tiresComponent, tireSlots, type TireRow, type TireSetup, type TireSlot } from '@/rig/tires';
import { useRig } from '@/state/rig';

type State = {
  setup: TireSetup;
  slots: TireSlot[];
  load: () => Promise<void>;
  /** One tire replaced (or its code typed in). */
  setTire: (row: TireRow) => Promise<void>;
  /** Every tire replaced at once. */
  setAll: (change: Omit<TireRow, 'position'>) => Promise<void>;
  setSetup: (setup: TireSetup) => Promise<void>;
};

export const useTires = create<State>((set, get) => {
  const rigId = () => {
    const id = useRig.getState().input?.rig.id;
    if (!id) throw new Error('No rig loaded');
    return id;
  };

  /** Saves rows, then keeps the rig's tire age equal to its oldest road tire. */
  const commit = async (rows: TireRow[]) => {
    const db = await getDatabase();
    const id = rigId();
    await saveTires(db, id, rows);
    const slots = tireSlots(get().setup, await listTires(db, id), undefined, todayISO());
    const component = tiresComponent(slots);
    if (component) await useRig.getState().setPart(component);
    await get().load();
  };

  return {
    setup: { axles: 2, spare: true },
    slots: [],

    load: async () => {
      const input = useRig.getState().input;
      if (!input) return set({ slots: [] });
      const db = await getDatabase();
      const setup = await getTireSetup(db, input.rig.id);
      const fallback = input.components.find((c) => c.kind === 'tires');
      set({ setup, slots: tireSlots(setup, await listTires(db, input.rig.id), fallback, todayISO()) });
    },

    setTire: (row) => commit(rowsAfterChange(get().slots, row)),

    setAll: (change) => commit(rowsAllSame(get().setup, change)),

    setSetup: async (setup) => {
      await setTireSetup(await getDatabase(), rigId(), setup);
      set({ setup });
      await get().load();
      // Fewer axles can drop the oldest tire: re-derive the rig's tire age.
      const component = tiresComponent(get().slots);
      if (component) await useRig.getState().setPart(component);
    },
  };
});
