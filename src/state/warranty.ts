import { create } from 'zustand';
import { getDatabase } from '@/db/database';
import { newId } from '@/db/repo';
import { syncNotifications } from '@/notifications/scheduler';
import { discardPhoto, keepPhoto } from '@/photos';
import { useRig } from '@/state/rig';
import {
  deleteCoverage,
  deleteIssue,
  getIssue,
  loadWarranty,
  saveCoverage,
  saveIssue,
  setPurchase,
} from '@/warranty/repo';
import type { Coverage, Issue, Purchase, WarrantyInput } from '@/warranty/warranty';

/** An issue as edited in the sheet: photos may be stored paths or fresh picker URIs. */
export type IssueDraft = Omit<Issue, 'id' | 'rigId'> & { id?: string };

const isStored = (p: string) => p.startsWith('log-photos/');

type State = {
  rigId: string | null;
  data: WarrantyInput | null;
  /** Loads the active rig's purchase, coverage and issues. */
  load: () => Promise<void>;
  setPurchase: (p: Purchase) => Promise<void>;
  saveCoverage: (c: Omit<Coverage, 'id' | 'rigId'> & { id?: string }) => Promise<void>;
  deleteCoverage: (id: string) => Promise<void>;
  saveIssue: (draft: IssueDraft) => Promise<void>;
  deleteIssue: (id: string) => Promise<void>;
};

export const useWarranty = create<State>((set, get) => {
  /** Reloads and re-plans reminders (warranty deadlines are part of the plan). */
  const refresh = async () => {
    await get().load();
    syncNotifications(await getDatabase(), useRig.getState().input);
  };

  const activeRig = () => {
    const id = useRig.getState().input?.rig.id ?? null;
    if (!id) throw new Error('No rig loaded');
    return id;
  };

  return {
    rigId: null,
    data: null,

    load: async () => {
      const rigId = useRig.getState().input?.rig.id ?? null;
      if (!rigId) return set({ rigId: null, data: null });
      set({ rigId, data: await loadWarranty(await getDatabase(), rigId) });
    },

    setPurchase: async (p) => {
      await setPurchase(await getDatabase(), activeRig(), p);
      await refresh();
    },

    saveCoverage: async (c) => {
      await saveCoverage(await getDatabase(), { ...c, rigId: activeRig() });
      await refresh();
    },

    deleteCoverage: async (id) => {
      await deleteCoverage(await getDatabase(), id);
      await refresh();
    },

    saveIssue: async (draft) => {
      const db = await getDatabase();
      const rigId = activeRig();
      const before = draft.id ? await getIssue(db, draft.id) : null;
      // Copy newly picked photos into permanent storage first.
      const added: string[] = [];
      const photos: string[] = [];
      try {
        for (const p of draft.photos) {
          if (isStored(p)) photos.push(p);
          else {
            const kept = await keepPhoto(p, newId());
            added.push(kept);
            photos.push(kept);
          }
        }
        await saveIssue(db, { ...draft, rigId, photos });
      } catch (e) {
        added.forEach(discardPhoto);
        throw e;
      }
      // Photos removed in the sheet go once the save has landed.
      for (const old of before?.photos ?? []) if (!photos.includes(old)) discardPhoto(old);
      await refresh();
    },

    deleteIssue: async (id) => {
      const photos = await deleteIssue(await getDatabase(), id);
      photos.forEach(discardPhoto);
      await refresh();
    },
  };
});
