import Constants from 'expo-constants';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getDatabase } from '@/db/database';
import { getSetting, setSetting } from '@/db/repo';
import { migrations } from '@/db/schema';
import { todayISO, type ISODate } from '@/engine/dates';
import { strings } from '@/strings';
import {
  BACKUP_TABLES,
  backupDueOn,
  backupFileName,
  buildBackup,
  parseBackup,
  photoPaths,
  planRestore,
  summarize,
  type Backup,
  type BackupSummary,
  type BackupTable,
  type Row,
} from './format';

const LAST_BACKUP_KEY = 'backup.lastAt';
const PHOTOS = 'log-photos';
const RESTORE_TMP = 'log-photos-restore';

export type BackupStatus = {
  /** ISO timestamp of the last backup saved from (or restored to) this phone. */
  lastBackupAt: string | null;
  dueOn: ISODate | null;
  rigs: number;
  jobs: number;
  photos: number;
};

/** Last backup, what's on the phone, and when to nudge. */
export async function getBackupStatus(db?: SQLiteDatabase): Promise<BackupStatus> {
  const d = db ?? (await getDatabase());
  const lastBackupAt = await getSetting(d, LAST_BACKUP_KEY);
  const counts = await d.getFirstAsync<{ rigs: number; jobs: number; photos: number; firstRig: string | null; lastChange: string | null }>(
    `SELECT
       (SELECT COUNT(*) FROM rigs) AS rigs,
       (SELECT COUNT(*) FROM log_entries WHERE kind = 'task' AND undone_at IS NULL) AS jobs,
       (SELECT COUNT(*) FROM log_entries WHERE photo_uri IS NOT NULL AND undone_at IS NULL)
         + (SELECT COALESCE(SUM(json_array_length(photos_json)), 0) FROM warranty_issues)
         + (SELECT COALESCE(SUM(json_array_length(photos_json)), 0) FROM documents)
         + (SELECT COALESCE(SUM(json_array_length(photos_json)), 0) FROM appliances)
         + (SELECT COUNT(*) FROM seal_checks, json_each(seal_checks.areas_json) WHERE json_extract(json_each.value, '$.photo') IS NOT NULL) AS photos,
       (SELECT MIN(created_at) FROM rigs) AS firstRig,
       (SELECT MAX(x) FROM (SELECT MAX(created_at) AS x FROM rigs UNION ALL SELECT MAX(created_at) FROM log_entries
         UNION ALL SELECT MAX(created_at) FROM warranties UNION ALL SELECT MAX(updated_at) FROM warranty_issues
         UNION ALL SELECT MAX(updated_at) FROM tires UNION ALL SELECT MAX(created_at) FROM seal_checks
         UNION ALL SELECT MAX(updated_at) FROM documents UNION ALL SELECT MAX(updated_at) FROM appliances
         UNION ALL SELECT MAX(created_at) FROM storage_periods UNION ALL SELECT MAX(updated_at) FROM generators)) AS lastChange`,
  );
  return {
    lastBackupAt,
    dueOn: backupDueOn({
      lastBackupAt,
      lastChangeAt: counts?.lastChange ?? null,
      firstRigOn: counts?.firstRig ? todayISO(new Date(counts.firstRig)) : null,
    }),
    rigs: counts?.rigs ?? 0,
    jobs: counts?.jobs ?? 0,
    photos: counts?.photos ?? 0,
  };
}

async function readTables(db: SQLiteDatabase): Promise<Record<BackupTable, Row[]>> {
  const out = {} as Record<BackupTable, Row[]>;
  for (const table of BACKUP_TABLES) out[table] = await db.getAllAsync<Row>(`SELECT * FROM ${table}`);
  return out;
}

async function readPhotos(paths: readonly string[]): Promise<Record<string, string>> {
  const photos: Record<string, string> = {};
  for (const path of paths) {
    try {
      const file = new File(Paths.document, path);
      if (file.exists) photos[path] = await file.base64();
    } catch {
      // A photo that can't be read is left out; the log itself still goes in.
    }
  }
  return photos;
}

/**
 * Writes a full backup (data and photos) to a file and opens the share sheet,
 * so the owner can save it to Files, iCloud Drive, Google Drive or AirDrop it.
 * Returns false if the sheet couldn't open.
 */
export async function shareBackup(): Promise<boolean> {
  const db = await getDatabase();
  const tables = await readTables(db);
  const backup = buildBackup({
    tables,
    photos: await readPhotos(photoPaths(tables)),
    schemaVersion: migrations.length,
    appVersion: Constants.expoConfig?.version ?? '',
    now: new Date(),
  });
  const file = new File(Paths.cache, backupFileName(todayISO()));
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(backup));
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: strings.backup.shareDialog });
  // The sheet can't tell us where it went; closing it counts as saved.
  await setSetting(db, LAST_BACKUP_KEY, new Date().toISOString());
  try {
    file.delete();
  } catch {
    // The cache is cleared by iOS anyway.
  }
  return true;
}

export type PickedBackup =
  | { ok: true; backup: Backup; summary: BackupSummary }
  | { ok: false; reason: 'canceled' | 'notBackup' | 'newer' | 'damaged' };

/** Lets the owner pick a backup file and checks it. Nothing changes yet. */
export async function pickBackup(): Promise<PickedBackup> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', '*/*'] });
  if (picked.canceled) return { ok: false, reason: 'canceled' };
  let text: string;
  try {
    text = await picked.result.text();
  } catch {
    return { ok: false, reason: 'damaged' };
  }
  const parsed = parseBackup(text, migrations.length);
  if (!parsed.ok) return parsed;
  return { ok: true, backup: parsed.backup, summary: summarize(parsed.backup) };
}

async function liveColumns(db: SQLiteDatabase): Promise<Record<BackupTable, string[]>> {
  const out = {} as Record<BackupTable, string[]>;
  for (const table of BACKUP_TABLES) {
    out[table] = (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`)).map((c) => c.name);
  }
  return out;
}

/**
 * Replaces everything on this phone with the backup. Photos are written to a
 * side folder first and swapped in only after the data commits, so a failure
 * leaves the phone as it was.
 */
export async function restoreBackup(backup: Backup): Promise<void> {
  const db = await getDatabase();
  const tmp = new Directory(Paths.document, RESTORE_TMP);
  if (tmp.exists) tmp.delete();
  tmp.create({ intermediates: true });
  try {
    for (const [path, data] of Object.entries(backup.photos)) {
      const name = path.slice(PHOTOS.length + 1);
      const file = new File(tmp, name);
      file.create();
      await file.write(data, { encoding: 'base64' });
    }
    const plan = planRestore(backup, await liveColumns(db));
    await db.withTransactionAsync(async () => {
      for (const s of plan) await db.runAsync(s.sql, s.params);
    });
  } catch (e) {
    tmp.delete();
    throw e;
  }
  const photos = new Directory(Paths.document, PHOTOS);
  if (photos.exists) photos.delete();
  tmp.rename(PHOTOS);
  // What's on the phone now matches a backup.
  await setSetting(db, LAST_BACKUP_KEY, new Date().toISOString());
}
