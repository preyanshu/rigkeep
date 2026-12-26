import { create } from 'zustand';
import { getDatabase } from '@/db/database';
import { newId } from '@/db/repo';
import { syncNotifications } from '@/notifications/scheduler';
import { discardPhoto, keepPhoto } from '@/photos';
import { useRig } from '@/state/rig';
import type { Appliance, Doc, RigIds } from '@/binder/binder';
import {
  deleteAppliance,
  deleteDoc,
  getAppliance,
  getDoc,
  loadBinder,
  saveAppliance,
  saveDoc,
  setRigIds,
  type BinderData,
} from '@/binder/repo';

const isStored = (p: string) => p.startsWith('log-photos/');

/** Stores newly picked photos; returns the final list and what was added (for rollback). */
async function keepAll(photos: readonly string[]): Promise<{ photos: string[]; added: string[] }> {
  const added: string[] = [];
  const out: string[] = [];
  try {
    for (const p of photos) {
      if (isStored(p)) out.push(p);
      else {
        const kept = await keepPhoto(p, newId());
        added.push(kept);
        out.push(kept);
      }
    }
  } catch (e) {
    added.forEach(discardPhoto);
    throw e;
  }
  return { photos: out, added };
}

type State = {
  data: BinderData | null;
  load: () => Promise<void>;
  setIds: (ids: RigIds) => Promise<void>;
  saveDoc: (d: Omit<Doc, 'id' | 'rigId'> & { id?: string }) => Promise<void>;
  deleteDoc: (id: string) => Promise<void>;
  saveAppliance: (a: Omit<Appliance, 'id' | 'rigId'> & { id?: string }) => Promise<void>;
  deleteAppliance: (id: string) => Promise<void>;
};

export const useBinder = create<State>((set, get) => {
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
    data: null,

    load: async () => {
      const id = useRig.getState().input?.rig.id;
      set({ data: id ? await loadBinder(await getDatabase(), id) : null });
    },

    setIds: async (ids) => {
      await setRigIds(await getDatabase(), rigId(), ids);
      await get().load();
    },

    saveDoc: async (d) => {
      const db = await getDatabase();
      const before = d.id ? await getDoc(db, d.id) : null;
      const { photos, added } = await keepAll(d.photos);
      try {
        await saveDoc(db, { ...d, rigId: rigId(), photos });
      } catch (e) {
        added.forEach(discardPhoto);
        throw e;
      }
      for (const old of before?.photos ?? []) if (!photos.includes(old)) discardPhoto(old);
      await refresh();
    },

    deleteDoc: async (id) => {
      (await deleteDoc(await getDatabase(), id)).forEach(discardPhoto);
      await refresh();
    },

    saveAppliance: async (a) => {
      const db = await getDatabase();
      const before = a.id ? await getAppliance(db, a.id) : null;
      const { photos, added } = await keepAll(a.photos);
      try {
        await saveAppliance(db, { ...a, rigId: rigId(), photos });
      } catch (e) {
        added.forEach(discardPhoto);
        throw e;
      }
      for (const old of before?.photos ?? []) if (!photos.includes(old)) discardPhoto(old);
      await get().load();
    },

    deleteAppliance: async (id) => {
      (await deleteAppliance(await getDatabase(), id)).forEach(discardPhoto);
      await get().load();
    },
  };
});
