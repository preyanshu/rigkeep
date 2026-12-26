import { create } from 'zustand';
import { getDatabase } from '@/db/database';
import { newId } from '@/db/repo';
import type { ISODate } from '@/engine/dates';
import { discardPhoto, keepPhoto } from '@/photos';
import { deleteSealCheck, insertSealCheck, listSealChecks } from '@/rig/repo';
import { sealSummary, type SealAreaCheck, type SealCheck } from '@/rig/seals';
import { useRig, type LogResult } from '@/state/rig';
import { strings } from '@/strings';

export const ROOF_TEMPLATE = 'roof_inspection';

type State = {
  checks: SealCheck[];
  load: () => Promise<void>;
  /**
   * Saves a seal check (photos are picker URIs) and logs "Roof seal
   * inspection" as done that day. Returns the log result for Job logged.
   */
  saveCheck: (draft: { checkedOn: ISODate; areas: SealAreaCheck[]; note: string | null }) => Promise<LogResult | null>;
  deleteCheck: (id: string) => Promise<void>;
};

export const useSeals = create<State>((set, get) => ({
  checks: [],

  load: async () => {
    const rigId = useRig.getState().input?.rig.id;
    set({ checks: rigId ? await listSealChecks(await getDatabase(), rigId) : [] });
  },

  saveCheck: async (draft) => {
    const rig = useRig.getState();
    const rigId = rig.input?.rig.id;
    if (!rigId) throw new Error('No rig loaded');
    const db = await getDatabase();
    const kept: string[] = [];
    try {
      const areas: SealAreaCheck[] = [];
      for (const a of draft.areas) {
        const photo = a.photo ? await keepPhoto(a.photo, newId()) : null;
        if (photo) kept.push(photo);
        areas.push({ ...a, photo });
      }
      const task = rig.evaluation?.tasks.find((t) => t.template.id === ROOF_TEMPLATE);
      const s = sealSummary({ areas });
      const note = [strings.seals.logNote(s.ok, s.fix), draft.note].filter(Boolean).join('\n');
      const result = task ? await rig.logDone({ instanceId: task.instance.id, date: draft.checkedOn, miles: null, note }) : null;
      try {
        await insertSealCheck(db, { rigId, logId: result?.logId ?? null, checkedOn: draft.checkedOn, areas, note: draft.note });
      } catch (e) {
        if (result) await rig.undo(result.logId);
        throw e;
      }
      await get().load();
      return result;
    } catch (e) {
      kept.forEach(discardPhoto);
      throw e;
    }
  },

  deleteCheck: async (id) => {
    (await deleteSealCheck(await getDatabase(), id)).forEach(discardPhoto);
    await get().load();
  },
}));
