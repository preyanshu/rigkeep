import type { SQLiteDatabase } from 'expo-sqlite';
import { todayISO, type ISODate } from '@/engine/dates';
import type { EvaluateInput } from '@/engine/evaluate';
import type { ReplayLog } from '@/engine/weeks';
import type { StoragePeriod } from '@/engine/storage';
import { completeInstance, generateTasksForRig, type GenerateInput } from '@/engine/schedule';
import { templatesById } from '@/engine/seeds';
import type {
  Component,
  ComponentKind,
  ComponentState,
  OdometerReading,
  Rig,
  RigType,
  TaskInstance,
} from '@/engine/types';

type Db = Pick<SQLiteDatabase, 'runAsync' | 'getAllAsync' | 'getFirstAsync' | 'withTransactionAsync'>;

/** Offline-safe unique id (time + randomness). */
export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

const nowStamp = () => new Date().toISOString();

// ---------- rows ----------

type RigRow = {
  id: string;
  name: string;
  type: RigType;
  model_year: number;
  miles: number;
  miles_updated_on: string;
  lug_torque_spec: string | null;
};

const toRig = (r: RigRow): Rig => ({
  id: r.id,
  name: r.name,
  type: r.type,
  modelYear: r.model_year,
  miles: r.miles,
  milesUpdatedOn: r.miles_updated_on,
  lugTorqueSpec: r.lug_torque_spec,
});

type ComponentRow = {
  kind: ComponentKind;
  state: ComponentState;
  count: number | null;
  date: string | null;
  date_is_estimate: number;
  date_code: string | null;
};

const toComponent = (r: ComponentRow): Component => ({
  kind: r.kind,
  state: r.state,
  count: r.count,
  date: r.date,
  dateIsEstimate: r.date_is_estimate === 1,
  dateCode: r.date_code,
});

type InstanceRow = {
  id: string;
  rig_id: string;
  template_id: string;
  last_done_on: string | null;
  last_done_miles: number | null;
  due_anchor_on: string | null;
  event_anchor_miles: number | null;
  event_stage: number;
  override_months: number | null;
  override_miles: number | null;
  status: 'active' | 'retired';
};

const toInstance = (r: InstanceRow): TaskInstance => ({
  id: r.id,
  rigId: r.rig_id,
  templateId: r.template_id,
  lastDoneOn: r.last_done_on,
  lastDoneMiles: r.last_done_miles,
  dueAnchorOn: r.due_anchor_on,
  eventAnchorMiles: r.event_anchor_miles,
  eventStage: r.event_stage,
  overrideMonths: r.override_months,
  overrideMiles: r.override_miles,
  status: r.status,
});

// ---------- rigs ----------

export async function createRig(
  db: Db,
  input: { name: string; type: RigType; modelYear: number; miles?: number; today?: ISODate },
): Promise<Rig> {
  const today = input.today ?? todayISO();
  const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM rigs');
  const rig: Rig = {
    id: newId(),
    name: input.name,
    type: input.type,
    modelYear: input.modelYear,
    miles: input.miles ?? 0,
    milesUpdatedOn: today,
  };
  await db.runAsync(
    `INSERT INTO rigs (id, name, type, model_year, miles, miles_updated_on, position, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    rig.id,
    rig.name,
    rig.type,
    rig.modelYear,
    rig.miles,
    rig.milesUpdatedOn,
    count?.n ?? 0,
    nowStamp(),
  );
  return rig;
}

export async function listRigs(db: Db): Promise<Rig[]> {
  const rows = await db.getAllAsync<RigRow>('SELECT * FROM rigs ORDER BY position');
  return rows.map(toRig);
}

export async function getRig(db: Db, id: string): Promise<Rig | null> {
  const row = await db.getFirstAsync<RigRow>('SELECT * FROM rigs WHERE id = ?', id);
  return row ? toRig(row) : null;
}

/** Records an odometer reading; the rig keeps the highest value seen. */
export async function updateMiles(db: Db, rigId: string, miles: number, on: ISODate): Promise<void> {
  await db.runAsync(
    'UPDATE rigs SET miles = ?, miles_updated_on = ? WHERE id = ? AND miles <= ?',
    miles,
    on,
    rigId,
    miles,
  );
}

/** Saves the owner's lug nut torque spec exactly as typed (null clears it). */
export async function setLugTorqueSpec(db: Db, rigId: string, spec: string | null): Promise<void> {
  await db.runAsync('UPDATE rigs SET lug_torque_spec = ? WHERE id = ?', spec, rigId);
}

// ---------- components ----------

export async function listComponents(db: Db, rigId: string): Promise<Component[]> {
  const rows = await db.getAllAsync<ComponentRow>('SELECT * FROM components WHERE rig_id = ?', rigId);
  return rows.map(toComponent);
}

export async function upsertComponent(db: Db, rigId: string, c: Component): Promise<void> {
  await db.runAsync(
    `INSERT INTO components (rig_id, kind, state, count, date, date_is_estimate, date_code, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(rig_id, kind) DO UPDATE SET
       state = excluded.state, count = excluded.count, date = excluded.date,
       date_is_estimate = excluded.date_is_estimate, date_code = excluded.date_code, updated_at = excluded.updated_at`,
    rigId,
    c.kind,
    c.state,
    c.count ?? null,
    c.date ?? null,
    c.dateIsEstimate ? 1 : 0,
    c.dateCode ?? null,
    nowStamp(),
  );
}

// ---------- tasks ----------

export async function listInstances(db: Db, rigId: string): Promise<TaskInstance[]> {
  const rows = await db.getAllAsync<InstanceRow>('SELECT * FROM task_instances WHERE rig_id = ?', rigId);
  return rows.map(toInstance);
}

/**
 * Brings a rig's tasks in line with its type and parts. Never deletes:
 * tasks for removed parts are retired and come back with their history.
 */
export async function syncRigTasks(
  db: Db,
  rigId: string,
  opts: { today?: ISODate; lastDone?: GenerateInput['lastDone'] } = {},
): Promise<void> {
  const today = opts.today ?? todayISO();
  await db.withTransactionAsync(async () => {
    const rig = await getRig(db, rigId);
    if (!rig) throw new Error(`Unknown rig ${rigId}`);
    const result = generateTasksForRig({
      rig,
      components: await listComponents(db, rigId),
      templates: [...templatesById.values()],
      existing: await listInstances(db, rigId),
      today,
      lastDone: opts.lastDone,
    });
    const created = nowStamp();
    for (const i of result.add) {
      await db.runAsync(
        `INSERT INTO task_instances (id, rig_id, template_id, last_done_on, last_done_miles, due_anchor_on,
           event_anchor_miles, event_stage, override_months, override_miles, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        newId(),
        i.rigId,
        i.templateId,
        i.lastDoneOn,
        i.lastDoneMiles,
        i.dueAnchorOn,
        i.eventAnchorMiles,
        i.eventStage,
        i.overrideMonths,
        i.overrideMiles,
        i.status,
        created,
      );
    }
    for (const id of result.retire) await db.runAsync("UPDATE task_instances SET status = 'retired' WHERE id = ?", id);
    for (const id of result.reactivate) await db.runAsync("UPDATE task_instances SET status = 'active' WHERE id = ?", id);
  });
}

async function writeInstance(db: Db, i: TaskInstance): Promise<void> {
  await db.runAsync(
    `UPDATE task_instances SET last_done_on = ?, last_done_miles = ?, due_anchor_on = ?, event_anchor_miles = ?,
       event_stage = ?, override_months = ?, override_miles = ?, status = ? WHERE id = ?`,
    i.lastDoneOn,
    i.lastDoneMiles,
    i.dueAnchorOn,
    i.eventAnchorMiles,
    i.eventStage,
    i.overrideMonths,
    i.overrideMiles,
    i.status,
    i.id,
  );
}

/** Edits a task's interval; null restores the "Default (generic)" value. */
export async function setIntervalOverride(
  db: Db,
  instanceId: string,
  override: { months: number | null; miles: number | null },
): Promise<void> {
  await db.runAsync(
    'UPDATE task_instances SET override_months = ?, override_miles = ? WHERE id = ?',
    override.months,
    override.miles,
    instanceId,
  );
}

// ---------- log ----------

export type LogInput = {
  rigId: string;
  instanceId: string;
  date: ISODate;
  miles: number | null;
  costCents?: number | null;
  note?: string | null;
  /** Relative path from keepPhoto(), never the picker's cache URI. */
  photoUri?: string | null;
};

/** Logs a job as done and advances its schedule. Returns the log id (for Undo). */
export async function logTaskDone(db: Db, input: LogInput): Promise<string> {
  const id = newId();
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<InstanceRow>('SELECT * FROM task_instances WHERE id = ?', input.instanceId);
    if (!row) throw new Error(`Unknown task ${input.instanceId}`);
    const prev = toInstance(row);
    const template = templatesById.get(prev.templateId);
    if (!template) throw new Error(`Unknown template ${prev.templateId}`);
    const next = completeInstance(template, prev, { date: input.date, miles: input.miles });
    await writeInstance(db, next);
    await db.runAsync(
      `INSERT INTO log_entries (id, rig_id, instance_id, template_id, kind, title, done_on, miles, cost_cents, note,
         photo_uri, prev_instance_json, created_at)
       VALUES (?, ?, ?, ?, 'task', ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.rigId,
      prev.id,
      prev.templateId,
      template.title,
      input.date,
      input.miles,
      input.costCents ?? null,
      input.note ?? null,
      input.photoUri ?? null,
      JSON.stringify(prev),
      nowStamp(),
    );
    if (input.miles != null) await updateMiles(db, input.rigId, input.miles, input.date);
  });
  return id;
}

/**
 * Reverts a logged job: restores the task's previous schedule and hides the
 * entry. Returns the entry's stored photo path so the caller can delete it.
 */
export async function undoLog(db: Db, logId: string): Promise<string | null> {
  let photo: string | null = null;
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ prev_instance_json: string | null; undone_at: string | null; photo_uri: string | null }>(
      'SELECT prev_instance_json, undone_at, photo_uri FROM log_entries WHERE id = ?',
      logId,
    );
    if (!row || row.undone_at || !row.prev_instance_json) return;
    await writeInstance(db, JSON.parse(row.prev_instance_json) as TaskInstance);
    await db.runAsync('UPDATE log_entries SET undone_at = ?, photo_uri = NULL WHERE id = ?', nowStamp(), logId);
    photo = row.photo_uri;
  });
  return photo;
}

export async function listOdometerReadings(db: Db, rigId: string): Promise<OdometerReading[]> {
  const rows = await db.getAllAsync<{ done_on: string; miles: number }>(
    'SELECT done_on, miles FROM log_entries WHERE rig_id = ? AND miles IS NOT NULL AND undone_at IS NULL',
    rigId,
  );
  return rows.map((r) => ({ date: r.done_on, miles: r.miles }));
}

/** Everything the engine needs to evaluate one rig. */
export async function loadEvaluateInput(db: Db, rigId: string, today: ISODate = todayISO()): Promise<EvaluateInput | null> {
  const rig = await getRig(db, rigId);
  if (!rig) return null;
  return {
    rig,
    components: await listComponents(db, rigId),
    instances: await listInstances(db, rigId),
    templates: templatesById,
    today,
    readings: await listOdometerReadings(db, rigId),
    storage: await listStorage(db, rigId),
  };
}

// ---------- storage ----------

export async function listStorage(db: Db, rigId: string): Promise<StoragePeriod[]> {
  const rows = await db.getAllAsync<{ from_on: string; to_on: string | null }>(
    'SELECT from_on, to_on FROM storage_periods WHERE rig_id = ? ORDER BY from_on',
    rigId,
  );
  return rows.map((r) => ({ from: r.from_on, to: r.to_on }));
}

/** Puts the rig in storage from this day (ignored if it's already stored). */
export async function startStorage(db: Db, rigId: string, from: ISODate): Promise<void> {
  const open = await db.getFirstAsync<{ id: string }>('SELECT id FROM storage_periods WHERE rig_id = ? AND to_on IS NULL', rigId);
  if (open) return;
  await db.runAsync('INSERT INTO storage_periods (id, rig_id, from_on, to_on, created_at) VALUES (?, ?, ?, NULL, ?)', newId(), rigId, from, nowStamp());
}

/** Takes the rig out of storage on this day (never before it went in). */
export async function endStorage(db: Db, rigId: string, to: ISODate): Promise<void> {
  await db.runAsync(
    'UPDATE storage_periods SET to_on = CASE WHEN from_on > ? THEN from_on ELSE ? END WHERE rig_id = ? AND to_on IS NULL',
    to,
    to,
    rigId,
  );
}


// ---------- settings ----------

export async function getSetting(db: Db, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(db: Db, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}

/** Deletes every rig, log and setting (dev gallery reset; templates stay). */
export async function resetAllData(db: Db): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM log_entries');
    await db.runAsync('DELETE FROM rigs');
    await db.runAsync('DELETE FROM settings');
  });
}

// ---------- notification prefs ----------

export type NotificationPrefs = {
  enabled: boolean;
  dailyTime: string;
  permission: 'unknown' | 'granted' | 'denied';
  tripPrompts: boolean;
  tireMilestones: boolean;
};

export async function getNotificationPrefs(db: Db): Promise<NotificationPrefs> {
  const row = await db.getFirstAsync<{
    enabled: number;
    daily_time: string;
    permission: NotificationPrefs['permission'];
    trip_prompts: number;
    tire_milestones: number;
  }>('SELECT enabled, daily_time, permission, trip_prompts, tire_milestones FROM notification_prefs WHERE id = 1');
  return {
    enabled: row?.enabled === 1,
    dailyTime: row?.daily_time ?? '09:00',
    permission: row?.permission ?? 'unknown',
    tripPrompts: row ? row.trip_prompts === 1 : true,
    tireMilestones: row ? row.tire_milestones === 1 : true,
  };
}

/** Changes the daily time and the optional prompts. */
export async function setNotificationOptions(
  db: Db,
  opts: { dailyTime: string; tripPrompts: boolean; tireMilestones: boolean },
): Promise<void> {
  await db.runAsync(
    'UPDATE notification_prefs SET daily_time = ?, trip_prompts = ?, tire_milestones = ? WHERE id = 1',
    opts.dailyTime,
    opts.tripPrompts ? 1 : 0,
    opts.tireMilestones ? 1 : 0,
  );
}

export async function setNotificationPermission(db: Db, granted: boolean): Promise<void> {
  await db.runAsync(
    'UPDATE notification_prefs SET enabled = ?, permission = ? WHERE id = 1',
    granted ? 1 : 0,
    granted ? 'granted' : 'denied',
  );
}

// ---------- pre-trip checklist ----------

export type ChecklistItem = { id: string; position: number; label: string; checked: boolean };

/** The rig's pre-trip checklist, seeded from `defaults` the first time. */
export async function listChecklist(db: Db, rigId: string, defaults: readonly string[]): Promise<ChecklistItem[]> {
  const read = () =>
    db.getAllAsync<{ id: string; position: number; label: string; checked: number }>(
      'SELECT id, position, label, checked FROM checklist_items WHERE rig_id = ? ORDER BY position',
      rigId,
    );
  let rows = await read();
  if (rows.length === 0) {
    const stamp = nowStamp();
    await db.withTransactionAsync(async () => {
      for (const [i, label] of defaults.entries()) {
        await db.runAsync(
          'INSERT INTO checklist_items (id, rig_id, position, label, checked, updated_at) VALUES (?, ?, ?, ?, 0, ?)',
          newId(),
          rigId,
          i,
          label,
          stamp,
        );
      }
    });
    rows = await read();
  }
  return rows.map((r) => ({ id: r.id, position: r.position, label: r.label, checked: r.checked === 1 }));
}

export async function setChecklistItem(db: Db, id: string, checked: boolean): Promise<void> {
  await db.runAsync('UPDATE checklist_items SET checked = ?, updated_at = ? WHERE id = ?', checked ? 1 : 0, nowStamp(), id);
}

/** Unchecks everything for the next trip. */
export async function resetChecklist(db: Db, rigId: string): Promise<void> {
  await db.runAsync('UPDATE checklist_items SET checked = 0, updated_at = ? WHERE rig_id = ?', nowStamp(), rigId);
}

// ---------- history ----------

export type LogEntry = {
  id: string;
  templateId: string | null;
  title: string;
  doneOn: ISODate;
  miles: number | null;
  costCents: number | null;
  note: string | null;
  /** Relative path from keepPhoto(). */
  photo: string | null;
};

/** Logged jobs, newest first (undone entries are left out). */
export async function listLogs(db: Db, rigId: string): Promise<LogEntry[]> {
  const rows = await db.getAllAsync<{
    id: string;
    template_id: string | null;
    title: string;
    done_on: string;
    miles: number | null;
    cost_cents: number | null;
    note: string | null;
    photo_uri: string | null;
  }>(
    `SELECT id, template_id, title, done_on, miles, cost_cents, note, photo_uri FROM log_entries
     WHERE rig_id = ? AND kind = 'task' AND undone_at IS NULL ORDER BY done_on DESC, created_at DESC`,
    rigId,
  );
  return rows.map((r) => ({
    id: r.id,
    templateId: r.template_id,
    title: r.title,
    doneOn: r.done_on,
    miles: r.miles,
    costCents: r.cost_cents,
    note: r.note,
    photo: r.photo_uri,
  }));
}

// ---------- streak replay ----------

/** Logged jobs with the task state just before each one, oldest first. */
export async function listReplayLogs(db: Db, rigId: string): Promise<ReplayLog[]> {
  const rows = await db.getAllAsync<{ instance_id: string; done_on: string; miles: number | null; prev_instance_json: string }>(
    `SELECT instance_id, done_on, miles, prev_instance_json FROM log_entries
     WHERE rig_id = ? AND kind = 'task' AND undone_at IS NULL AND instance_id IS NOT NULL AND prev_instance_json IS NOT NULL
     ORDER BY done_on, created_at`,
    rigId,
  );
  return rows.map((r) => ({
    instanceId: r.instance_id,
    doneOn: r.done_on,
    miles: r.miles,
    prev: JSON.parse(r.prev_instance_json) as TaskInstance,
  }));
}

/** The local calendar day the rig was added (streak weeks count from here). */
export async function getRigStartDay(db: Db, rigId: string): Promise<ISODate | null> {
  const row = await db.getFirstAsync<{ created_at: string }>('SELECT created_at FROM rigs WHERE id = ?', rigId);
  return row ? todayISO(new Date(row.created_at)) : null;
}
