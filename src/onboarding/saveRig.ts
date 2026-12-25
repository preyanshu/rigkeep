import { getDatabase } from '@/db/database';
import { createRig, setSetting, syncRigTasks, upsertComponent } from '@/db/repo';
import { todayISO, type ISODate } from '@/engine/dates';
import type { GenerateInput } from '@/engine/schedule';
import { lastDoneFromAnswer } from './lastDone';
import { LAST_DONE_TASKS, type OnboardingDraft } from './store';

export const ACTIVE_RIG_KEY = 'rig.active';

/** Real build steps, reported as each one finishes: rig, tires, tasks. */
export type BuildStep = 'rig' | 'tires' | 'tasks';

/** Saves the rig, its tires and its task plan. Returns the rig id. */
export async function saveRigFromDraft(
  draft: OnboardingDraft,
  onStep: (step: BuildStep) => void = () => undefined,
  today: ISODate = todayISO(),
): Promise<string> {
  const db = await getDatabase();
  const rig = await createRig(db, {
    name: draft.name.trim() || draft.name,
    type: draft.rigType,
    modelYear: draft.modelYear,
    today,
  });
  onStep('rig');

  const tire = draft.tire;
  if (tire && tire.kind !== 'skipped') {
    await upsertComponent(db, rig.id, {
      kind: 'tires',
      state: 'yes',
      date: tire.date,
      dateIsEstimate: tire.kind === 'installed',
      dateCode: tire.kind === 'code' ? tire.code : null,
    });
  }
  onStep('tires');

  const lastDone: NonNullable<GenerateInput['lastDone']> = Object.fromEntries(
    LAST_DONE_TASKS.map((id) => [id, lastDoneFromAnswer(draft.lastDone[id], today)]),
  );

  await syncRigTasks(db, rig.id, { today, lastDone });
  await setSetting(db, ACTIVE_RIG_KEY, rig.id);
  onStep('tasks');
  return rig.id;
}

export const ONBOARDING_DONE_KEY = 'onboarding.complete';
