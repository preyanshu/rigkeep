import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '@/db/repo';
import type { SealAreaCheck, SealCheck } from './seals';
import type { Axles, TirePosition, TireRow, TireSetup } from './tires';
import type { Generator, GeneratorKind } from './generator';

type Db = Pick<SQLiteDatabase, 'runAsync' | 'getAllAsync' | 'getFirstAsync' | 'withTransactionAsync'>;

const now = () => new Date().toISOString();

// ---------- tires ----------

export async function getTireSetup(db: Db, rigId: string): Promise<TireSetup> {
  const r = await db.getFirstAsync<{ axles: number; has_spare: number }>('SELECT axles, has_spare FROM rigs WHERE id = ?', rigId);
  const axles = r?.axles === 1 || r?.axles === 3 ? r.axles : 2;
  return { axles: axles as Axles, spare: (r?.has_spare ?? 1) === 1 };
}

export async function setTireSetup(db: Db, rigId: string, s: TireSetup): Promise<void> {
  await db.runAsync('UPDATE rigs SET axles = ?, has_spare = ? WHERE id = ?', s.axles, s.spare ? 1 : 0, rigId);
}

export async function listTires(db: Db, rigId: string): Promise<TireRow[]> {
  const rows = await db.getAllAsync<{ position: TirePosition; date: string | null; date_code: string | null; date_is_estimate: number }>(
    'SELECT position, date, date_code, date_is_estimate FROM tires WHERE rig_id = ?',
    rigId,
  );
  return rows.map((r) => ({ position: r.position, date: r.date, dateCode: r.date_code, dateIsEstimate: r.date_is_estimate === 1 }));
}

/** Writes these tires (others are left as they are). */
export async function saveTires(db: Db, rigId: string, rows: readonly TireRow[]): Promise<void> {
  const stamp = now();
  await db.withTransactionAsync(async () => {
    for (const r of rows) {
      await db.runAsync(
        `INSERT INTO tires (rig_id, position, date, date_code, date_is_estimate, updated_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(rig_id, position) DO UPDATE SET date = excluded.date, date_code = excluded.date_code,
           date_is_estimate = excluded.date_is_estimate, updated_at = excluded.updated_at`,
        rigId,
        r.position,
        r.date,
        r.dateCode,
        r.dateIsEstimate ? 1 : 0,
        stamp,
      );
    }
  });
}

// ---------- seal checks ----------

type SealRow = { id: string; rig_id: string; log_id: string | null; checked_on: string; areas_json: string; note: string | null };

export function parseAreas(json: string | null | undefined): SealAreaCheck[] {
  try {
    const v: unknown = JSON.parse(json ?? '[]');
    if (!Array.isArray(v)) return [];
    return v.filter(
      (a): a is SealAreaCheck =>
        typeof a === 'object' && a !== null && typeof (a as SealAreaCheck).area === 'string' && typeof (a as SealAreaCheck).state === 'string',
    );
  } catch {
    return [];
  }
}

const toCheck = (r: SealRow): SealCheck => ({
  id: r.id,
  rigId: r.rig_id,
  logId: r.log_id,
  checkedOn: r.checked_on,
  areas: parseAreas(r.areas_json),
  note: r.note,
});

export async function listSealChecks(db: Db, rigId: string): Promise<SealCheck[]> {
  const rows = await db.getAllAsync<SealRow>('SELECT * FROM seal_checks WHERE rig_id = ? ORDER BY checked_on DESC, created_at DESC', rigId);
  return rows.map(toCheck);
}

/** Saves a new check (photos already stored). Returns its id. */
export async function insertSealCheck(db: Db, c: Omit<SealCheck, 'id'>): Promise<string> {
  const id = newId();
  await db.runAsync(
    'INSERT INTO seal_checks (id, rig_id, log_id, checked_on, areas_json, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    id,
    c.rigId,
    c.logId,
    c.checkedOn,
    JSON.stringify(c.areas),
    c.note,
    now(),
  );
  return id;
}

const photosOf = (rows: readonly SealRow[]) => rows.flatMap((r) => parseAreas(r.areas_json).flatMap((a) => (a.photo ? [a.photo] : [])));

/** Deletes a check; returns its photos for the caller to remove. */
export async function deleteSealCheck(db: Db, id: string): Promise<string[]> {
  const rows = await db.getAllAsync<SealRow>('SELECT * FROM seal_checks WHERE id = ?', id);
  await db.runAsync('DELETE FROM seal_checks WHERE id = ?', id);
  return photosOf(rows);
}

/** Undoing the logged job removes the check it came with. */
export async function deleteSealChecksForLog(db: Db, logId: string): Promise<string[]> {
  const rows = await db.getAllAsync<SealRow>('SELECT * FROM seal_checks WHERE log_id = ?', logId);
  await db.runAsync('DELETE FROM seal_checks WHERE log_id = ?', logId);
  return photosOf(rows);
}

// ---------- generator ----------

type GeneratorRow = {
  id: string;
  rig_id: string;
  kind: GeneratorKind;
  hours: number;
  hours_updated_on: string;
  oil_every_hours: number;
  oil_every_months: number;
  last_oil_hours: number | null;
  last_oil_on: string | null;
  exercise_monthly: number;
  last_exercise_on: string | null;
};

const toGenerator = (r: GeneratorRow): Generator => ({
  id: r.id,
  rigId: r.rig_id,
  kind: r.kind,
  hours: r.hours,
  hoursUpdatedOn: r.hours_updated_on,
  oilEveryHours: r.oil_every_hours,
  oilEveryMonths: r.oil_every_months,
  lastOilHours: r.last_oil_hours,
  lastOilOn: r.last_oil_on,
  exerciseMonthly: r.exercise_monthly === 1,
  lastExerciseOn: r.last_exercise_on,
});

export async function getGenerator(db: Db, rigId: string): Promise<Generator | null> {
  const r = await db.getFirstAsync<GeneratorRow>('SELECT * FROM generators WHERE rig_id = ?', rigId);
  return r ? toGenerator(r) : null;
}

/** Adds the rig's generator or updates it (one per rig). */
export async function saveGenerator(db: Db, g: Omit<Generator, 'id'>): Promise<void> {
  const stamp = now();
  await db.runAsync(
    `INSERT INTO generators (id, rig_id, kind, hours, hours_updated_on, oil_every_hours, oil_every_months, last_oil_hours, last_oil_on,
       exercise_monthly, last_exercise_on, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(rig_id) DO UPDATE SET kind = excluded.kind, hours = excluded.hours, hours_updated_on = excluded.hours_updated_on,
       oil_every_hours = excluded.oil_every_hours, oil_every_months = excluded.oil_every_months, last_oil_hours = excluded.last_oil_hours,
       last_oil_on = excluded.last_oil_on, exercise_monthly = excluded.exercise_monthly, last_exercise_on = excluded.last_exercise_on,
       updated_at = excluded.updated_at`,
    newId(),
    g.rigId,
    g.kind,
    g.hours,
    g.hoursUpdatedOn,
    g.oilEveryHours,
    g.oilEveryMonths,
    g.lastOilHours,
    g.lastOilOn,
    g.exerciseMonthly ? 1 : 0,
    g.lastExerciseOn,
    stamp,
    stamp,
  );
}

export async function deleteGenerator(db: Db, rigId: string): Promise<void> {
  await db.runAsync('DELETE FROM generators WHERE rig_id = ?', rigId);
}

export const GENERATOR_OIL_TEMPLATE = 'generator_oil';

/** Logs an oil change: moves the meter and the last change, and adds it to History. */
export async function logGeneratorOil(
  db: Db,
  rigId: string,
  entry: { hours: number; date: string; costCents: number | null; title: string; note: string },
): Promise<void> {
  const stamp = now();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE generators SET last_oil_hours = ?, last_oil_on = ?, hours = MAX(hours, ?),
         hours_updated_on = CASE WHEN ? > hours THEN ? ELSE hours_updated_on END, updated_at = ? WHERE rig_id = ?`,
      entry.hours,
      entry.date,
      entry.hours,
      entry.hours,
      entry.date,
      stamp,
      rigId,
    );
    await db.runAsync(
      `INSERT INTO log_entries (id, rig_id, instance_id, template_id, kind, title, done_on, miles, cost_cents, note, photo_uri, prev_instance_json, created_at)
       VALUES (?, ?, NULL, ?, 'task', ?, ?, NULL, ?, ?, NULL, NULL, ?)`,
      newId(),
      rigId,
      GENERATOR_OIL_TEMPLATE,
      entry.title,
      entry.date,
      entry.costCents,
      entry.note,
      stamp,
    );
  });
}
