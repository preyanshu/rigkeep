import { addDays, diffDays, type ISODate } from '@/engine/dates';

/**
 * A RigKeep backup is one JSON file: every table the owner's data lives in,
 * plus each log photo as base64. Templates are left out (they come from code).
 */
export const BACKUP_FORMAT = 'rigkeep-backup';
export const BACKUP_VERSION = 1;

/** Restore order: parents before children (foreign keys). */
export const BACKUP_TABLES = [
  'rigs',
  'components',
  'task_instances',
  'log_entries',
  'warranties',
  'warranty_issues',
  'tires',
  'seal_checks',
  'documents',
  'appliances',
  'storage_periods',
  'generators',
  'checklist_items',
  'notification_prefs',
  'settings',
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

/** Tables added after the first backup version: older files simply have none. */
const LATER_TABLES: ReadonlySet<BackupTable> = new Set(['warranties', 'warranty_issues', 'tires', 'seal_checks', 'documents', 'appliances', 'storage_periods', 'generators']);

/** Tables whose rows keep a JSON list of photo paths in photos_json. */
const PHOTO_LIST_TABLES: ReadonlySet<BackupTable> = new Set(['warranty_issues', 'documents', 'appliances']);

export type Row = Record<string, string | number | null>;

export type Backup = {
  format: typeof BACKUP_FORMAT;
  version: number;
  /** PRAGMA user_version of the database that made it. */
  schemaVersion: number;
  /** ISO timestamp. */
  createdAt: string;
  appVersion: string;
  tables: Record<BackupTable, Row[]>;
  /** Relative photo path ("log-photos/abc.jpg") to base64 contents. */
  photos: Record<string, string>;
};

/** Settings that belong to this phone, not to the owner's data. */
const DEVICE_SETTINGS = new Set(['templates.hash', 'pro.cache', 'pro.devOverride', 'onboarding.draft']);
const DEVICE_SETTING_PREFIXES = ['backup.'];
/** Device settings a restore leaves in place. */
const KEEP_ON_RESTORE = ['templates.hash', 'pro.cache', 'pro.devOverride'];
export const isDeviceSetting = (key: string) =>
  DEVICE_SETTINGS.has(key) || DEVICE_SETTING_PREFIXES.some((p) => key.startsWith(p));

/** Notification permission is granted per phone; a restore keeps this phone's answer. */
const DEVICE_COLUMNS: Partial<Record<BackupTable, ReadonlySet<string>>> = {
  notification_prefs: new Set(['permission']),
};

/** Only plain photo names inside log-photos/ (no folders, no "..") are accepted. */
export const PHOTO_PATH = /^log-photos\/[A-Za-z0-9_-]+\.[A-Za-z0-9]{2,5}$/;

/** Every photo path a set of tables points at (log photos and warranty issue photos). */
export function photoPaths(
  tables: Pick<Record<BackupTable, Row[]>, 'log_entries' | 'warranty_issues' | 'seal_checks' | 'documents' | 'appliances'>,
): string[] {
  const out = new Set<string>();
  for (const l of tables.log_entries) if (typeof l.photo_uri === 'string') out.add(l.photo_uri);
  for (const t of [tables.warranty_issues, tables.documents, tables.appliances]) for (const r of t) for (const p of photoList(r.photos_json)) out.add(p);
  for (const c of tables.seal_checks) for (const p of areaPhotos(c.areas_json)) out.add(p);
  return [...out];
}

/** Photo paths inside a seal check's areas JSON. */
function areaPhotos(json: unknown): string[] {
  if (typeof json !== 'string') return [];
  try {
    const v: unknown = JSON.parse(json);
    if (!Array.isArray(v)) return [];
    return v.flatMap((a) => (a && typeof a === 'object' && typeof (a as { photo?: unknown }).photo === 'string' ? [(a as { photo: string }).photo] : []));
  } catch {
    return [];
  }
}

/** Clears seal-check photos that didn't make it into the file. */
function keepAreaPhotos(json: unknown, keep: ReadonlySet<string>): string {
  if (typeof json !== 'string') return '[]';
  try {
    const v: unknown = JSON.parse(json);
    if (!Array.isArray(v)) return '[]';
    return JSON.stringify(
      v.map((a) => {
        if (!a || typeof a !== 'object') return a;
        const photo = (a as { photo?: unknown }).photo;
        return typeof photo === 'string' && !keep.has(photo) ? { ...a, photo: null } : a;
      }),
    );
  } catch {
    return '[]';
  }
}

function photoList(json: unknown): string[] {
  if (typeof json !== 'string') return [];
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function buildBackup(args: {
  tables: Record<BackupTable, Row[]>;
  photos: Record<string, string>;
  schemaVersion: number;
  appVersion: string;
  now: Date;
}): Backup {
  const settings = args.tables.settings.filter((r) => !isDeviceSetting(String(r.key)));
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    schemaVersion: args.schemaVersion,
    createdAt: args.now.toISOString(),
    appVersion: args.appVersion,
    tables: { ...args.tables, settings },
    photos: args.photos,
  };
}

/** "RigKeep backup 2026-12-26.json" */
export const backupFileName = (today: ISODate) => `RigKeep backup ${today}.json`;

export type ParseResult =
  | { ok: true; backup: Backup }
  | { ok: false; reason: 'notBackup' | 'newer' | 'damaged' };

const isRow = (r: unknown): r is Row =>
  typeof r === 'object' &&
  r !== null &&
  !Array.isArray(r) &&
  Object.values(r).every((v) => v === null || typeof v === 'string' || typeof v === 'number');

/** Reads a backup file's text and checks it before anything is touched. */
export function parseBackup(text: string, currentSchemaVersion: number): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'notBackup' };
  }
  if (typeof raw !== 'object' || raw === null || (raw as { format?: unknown }).format !== BACKUP_FORMAT) {
    return { ok: false, reason: 'notBackup' };
  }
  const b = raw as Partial<Backup>;
  if (typeof b.version !== 'number' || typeof b.schemaVersion !== 'number') return { ok: false, reason: 'damaged' };
  if (b.version > BACKUP_VERSION || b.schemaVersion > currentSchemaVersion) return { ok: false, reason: 'newer' };
  if (typeof b.createdAt !== 'string' || typeof b.tables !== 'object' || b.tables === null) {
    return { ok: false, reason: 'damaged' };
  }
  const tables = { ...(b.tables as Partial<Record<BackupTable, unknown>>) };
  for (const table of BACKUP_TABLES) {
    if (tables[table] === undefined && LATER_TABLES.has(table)) tables[table] = [];
    const rows = tables[table];
    if (!Array.isArray(rows) || !rows.every(isRow)) return { ok: false, reason: 'damaged' };
  }
  if ((tables.rigs as Row[]).length === 0) return { ok: false, reason: 'damaged' };
  const photos = b.photos ?? {};
  if (typeof photos !== 'object' || Object.values(photos).some((v) => typeof v !== 'string')) {
    return { ok: false, reason: 'damaged' };
  }
  return {
    ok: true,
    backup: {
      format: BACKUP_FORMAT,
      version: b.version,
      schemaVersion: b.schemaVersion,
      createdAt: b.createdAt,
      appVersion: typeof b.appVersion === 'string' ? b.appVersion : '',
      tables: tables as Record<BackupTable, Row[]>,
      // Drop anything that isn't a plain log photo name.
      photos: Object.fromEntries(Object.entries(photos as Record<string, string>).filter(([k]) => PHOTO_PATH.test(k))),
    },
  };
}

export type BackupSummary = {
  createdOn: ISODate;
  rigNames: string[];
  jobs: number;
  photos: number;
};

/** What the restore confirmation shows. Undone logs don't count. */
export function summarize(backup: Backup): BackupSummary {
  return {
    createdOn: backup.createdAt.slice(0, 10),
    rigNames: backup.tables.rigs.map((r) => String(r.name)),
    jobs: backup.tables.log_entries.filter((l) => l.kind === 'task' && l.undone_at == null).length,
    photos: Object.keys(backup.photos).length,
  };
}

export type Statement = { sql: string; params: (string | number | null)[] };

/**
 * The SQL that replaces this phone's data with the backup, run in one
 * transaction. Columns come from the live schema (never from the file), so a
 * backup from an older version fills new columns with their defaults and
 * unknown keys are ignored.
 */
export function planRestore(backup: Backup, columns: Record<BackupTable, readonly string[]>): Statement[] {
  const out: Statement[] = [];
  // Children first. Templates and this phone's own settings stay.
  for (const table of [...BACKUP_TABLES].reverse()) {
    if (table === 'notification_prefs') continue;
    if (table === 'settings') {
      // This phone's purchase cache and template hash stay; an unfinished setup draft goes.
      out.push({
        sql: `DELETE FROM settings WHERE key NOT IN (${KEEP_ON_RESTORE.map(() => '?').join(', ')}) AND key NOT LIKE ?`,
        params: [...KEEP_ON_RESTORE, 'backup.%'],
      });
      continue;
    }
    out.push({ sql: `DELETE FROM ${table}`, params: [] });
  }

  const photos = new Set(Object.keys(backup.photos));
  for (const table of BACKUP_TABLES) {
    const skip = DEVICE_COLUMNS[table];
    const live = new Set(columns[table].filter((c) => !skip?.has(c)));
    for (const source of backup.tables[table]) {
      if (table === 'settings' && isDeviceSetting(String(source.key))) continue;
      const row: Row = { ...source };
      // A log whose photo didn't make it into the file shows no photo rather than a broken one.
      if (table === 'log_entries' && typeof row.photo_uri === 'string' && !photos.has(row.photo_uri)) row.photo_uri = null;
      if (PHOTO_LIST_TABLES.has(table)) row.photos_json = JSON.stringify(photoList(row.photos_json).filter((p) => photos.has(p)));
      if (table === 'seal_checks') row.areas_json = keepAreaPhotos(row.areas_json, photos);
      const cols = Object.keys(row).filter((c) => live.has(c));
      if (cols.length === 0) continue;
      const params = cols.map((c) => row[c] ?? null);
      const list = cols.join(', ');
      const marks = cols.map(() => '?').join(', ');
      if (table === 'notification_prefs') {
        const sets = cols.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`);
        out.push({
          sql: `INSERT INTO notification_prefs (${list}) VALUES (${marks})${sets.length ? ` ON CONFLICT(id) DO UPDATE SET ${sets.join(', ')}` : ' ON CONFLICT(id) DO NOTHING'}`,
          params,
        });
      } else {
        out.push({ sql: `INSERT INTO ${table} (${list}) VALUES (${marks})`, params });
      }
    }
  }
  return out;
}

/** Days without a backup before RigKeep nudges, once there is something new to save. */
export const BACKUP_NUDGE_DAYS = 30;

/**
 * The day to nudge for a backup, or null when everything is already saved.
 * Never backed up: a week after the first rig. Otherwise 30 days after the last one.
 */
export function backupDueOn(args: {
  lastBackupAt: string | null;
  lastChangeAt: string | null;
  firstRigOn: ISODate | null;
}): ISODate | null {
  const { lastBackupAt, lastChangeAt, firstRigOn } = args;
  if (!lastChangeAt) return null;
  if (!lastBackupAt) return firstRigOn ? addDays(firstRigOn, 7) : null;
  if (lastChangeAt <= lastBackupAt) return null;
  return addDays(lastBackupAt.slice(0, 10), BACKUP_NUDGE_DAYS);
}

export const isBackupDue = (dueOn: ISODate | null, today: ISODate) => dueOn != null && diffDays(today, dueOn) <= 0;
