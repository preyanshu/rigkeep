import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { seedTemplates, TEMPLATE_VERSION } from '@/engine/seeds';
import { migrations } from './schema';

const DB_NAME = 'rigkeep.db';

let opening: Promise<SQLiteDatabase> | null = null;

/** The app database, opened once, migrated and seeded. Works fully offline. */
export function getDatabase(): Promise<SQLiteDatabase> {
  opening ??= openDatabaseAsync(DB_NAME).then(async (db) => {
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    await migrate(db);
    await seedTaskTemplates(db);
    return db;
  });
  return opening;
}

export async function migrate(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < migrations.length; v++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(migrations[v] as string);
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}

const TEMPLATES_HASH_KEY = 'templates.hash';

/** Cheap content hash (djb2) so templates are only re-written when they change. */
function hashTemplates(): string {
  const text = JSON.stringify(seedTemplates) + TEMPLATE_VERSION;
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return String(h >>> 0);
}

/**
 * Upserts the code-defined templates so new versions reach existing installs.
 * Skipped when nothing changed, which keeps cold start fast.
 */
export async function seedTaskTemplates(db: SQLiteDatabase): Promise<void> {
  const hash = hashTemplates();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', TEMPLATES_HASH_KEY);
  if (row?.value === hash) return;
  await db.withTransactionAsync(async () => {
    for (const t of seedTemplates) {
      await db.runAsync(
        `INSERT INTO task_templates (id, title, tier, category, icon, trigger_json, requires, rig_types_json, source_note, version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title, tier = excluded.tier, category = excluded.category, icon = excluded.icon,
           trigger_json = excluded.trigger_json, requires = excluded.requires,
           rig_types_json = excluded.rig_types_json, source_note = excluded.source_note, version = excluded.version`,
        t.id,
        t.title,
        t.tier,
        t.category,
        t.icon,
        JSON.stringify(t.trigger),
        t.requires ?? null,
        t.rigTypes ? JSON.stringify(t.rigTypes) : null,
        t.sourceNote,
        TEMPLATE_VERSION,
      );
    }
    await db.runAsync(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      TEMPLATES_HASH_KEY,
      hash,
    );
  });
}
