import {
  BACKUP_TABLES,
  backupDueOn,
  backupFileName,
  buildBackup,
  isBackupDue,
  parseBackup,
  photoPaths,
  planRestore,
  summarize,
  type BackupTable,
  type Row,
} from '../format';

const tables = (over: Partial<Record<BackupTable, Row[]>> = {}): Record<BackupTable, Row[]> => ({
  rigs: [{ id: 'r1', name: 'Bigfoot', type: 'travel_trailer', model_year: 2021, created_at: '2026-01-01T10:00:00.000Z' }],
  components: [{ rig_id: 'r1', kind: 'tires', state: 'yes', date: '2023-03-20' }],
  task_instances: [{ id: 'i1', rig_id: 'r1', template_id: 'roof_inspection' }],
  log_entries: [
    { id: 'l1', rig_id: 'r1', kind: 'task', title: 'Roof seal', done_on: '2026-06-13', photo_uri: 'log-photos/a.jpg', undone_at: null },
    { id: 'l2', rig_id: 'r1', kind: 'task', title: 'Battery test', done_on: '2026-07-01', photo_uri: 'log-photos/missing.jpg', undone_at: null },
    { id: 'l3', rig_id: 'r1', kind: 'task', title: 'Undone', done_on: '2026-07-02', photo_uri: null, undone_at: '2026-07-02T00:00:00Z' },
    { id: 'l4', rig_id: 'r1', kind: 'odometer', title: 'Miles', done_on: '2026-07-03', photo_uri: null, undone_at: null },
  ],
  warranties: [{ id: 'w1', rig_id: 'r1', kind: 'base', title: 'Base', starts_on: '2026-01-01', ends_on: '2027-01-01' }],
  warranty_issues: [
    { id: 'x1', rig_id: 'r1', warranty_id: 'w1', title: 'Slide leak', found_on: '2026-12-01', status: 'found', photos_json: '["log-photos/a.jpg","log-photos/gone.jpg"]' },
  ],
  tires: [{ rig_id: 'r1', position: 'L1', date: '2024-01-01', date_code: '0124', date_is_estimate: 0 }],
  seal_checks: [
    { id: 's1', rig_id: 'r1', log_id: null, checked_on: '2026-12-01', areas_json: '[{"area":"roof","state":"ok","photo":"log-photos/seal.jpg"},{"area":"sides","state":"fix","photo":"log-photos/a.jpg"}]' },
  ],
  documents: [{ id: 'd1', rig_id: 'r1', kind: 'insurance', title: 'Insurance', photos_json: '["log-photos/card.jpg","log-photos/a.jpg"]' }],
  appliances: [{ id: 'a1', rig_id: 'r1', kind: 'fridge', brand: 'Dometic', photos_json: '[]' }],
  storage_periods: [{ id: 'sp1', rig_id: 'r1', from_on: '2026-11-01', to_on: null }],
  generators: [{ id: 'g1', rig_id: 'r1', kind: 'onboard', hours: 120 }],
  checklist_items: [{ id: 'c1', rig_id: 'r1', position: 0, label: 'Hitch', checked: 1 }],
  notification_prefs: [{ id: 1, enabled: 1, daily_time: '09:00', permission: 'granted' }],
  settings: [
    { key: 'rig.active', value: 'r1' },
    { key: 'onboarding.complete', value: '1' },
    { key: 'templates.hash', value: '123' },
    { key: 'pro.cache', value: '{}' },
    { key: 'backup.lastAt', value: '2026-01-01' },
  ],
  ...over,
});

const make = () =>
  buildBackup({ tables: tables(), photos: { 'log-photos/a.jpg': 'QUJD' }, schemaVersion: 1, appVersion: '1.0.0', now: new Date('2026-12-26T12:00:00Z') });

describe('buildBackup', () => {
  it('keeps the owner’s data and leaves this phone’s own settings out', () => {
    const b = make();
    expect(b.format).toBe('rigkeep-backup');
    expect(b.createdAt).toBe('2026-12-26T12:00:00.000Z');
    expect(b.tables.settings.map((s) => s.key)).toEqual(['rig.active', 'onboarding.complete']);
    expect(b.tables.log_entries).toHaveLength(4);
  });

  it('names the file by day', () => {
    expect(backupFileName('2026-12-26')).toBe('RigKeep backup 2026-12-26.json');
  });
});

describe('parseBackup', () => {
  it('round-trips a backup', () => {
    const b = make();
    const r = parseBackup(JSON.stringify(b), 1);
    expect(r).toEqual({ ok: true, backup: b });
  });

  it('rejects files that aren’t backups', () => {
    expect(parseBackup('not json', 1)).toEqual({ ok: false, reason: 'notBackup' });
    expect(parseBackup('{"hello":1}', 1)).toEqual({ ok: false, reason: 'notBackup' });
  });

  it('rejects a backup from a newer RigKeep', () => {
    expect(parseBackup(JSON.stringify({ ...make(), schemaVersion: 2 }), 1)).toEqual({ ok: false, reason: 'newer' });
    expect(parseBackup(JSON.stringify({ ...make(), version: 9 }), 1)).toEqual({ ok: false, reason: 'newer' });
  });

  it('rejects damaged tables and empty backups', () => {
    const b = make();
    expect(parseBackup(JSON.stringify({ ...b, tables: { ...b.tables, rigs: 'x' } }), 1)).toEqual({ ok: false, reason: 'damaged' });
    expect(parseBackup(JSON.stringify({ ...b, tables: { ...b.tables, rigs: [] } }), 1)).toEqual({ ok: false, reason: 'damaged' });
    expect(parseBackup(JSON.stringify({ ...b, tables: { ...b.tables, components: [{ a: { nested: 1 } }] } }), 1)).toEqual({
      ok: false,
      reason: 'damaged',
    });
  });

  it('drops photo paths that could escape the photo folder', () => {
    const b = { ...make(), photos: { 'log-photos/a.jpg': 'QUJD', '../rigkeep.db': 'x', 'log-photos/../../x.jpg': 'y', 'log-photos/sub/b.jpg': 'z' } };
    const r = parseBackup(JSON.stringify(b), 1);
    expect(r.ok && Object.keys(r.backup.photos)).toEqual(['log-photos/a.jpg']);
  });
});

describe('photoPaths', () => {
  it('collects log and warranty issue photos once each', () => {
    expect(photoPaths(tables())).toEqual(['log-photos/a.jpg', 'log-photos/missing.jpg', 'log-photos/gone.jpg', 'log-photos/card.jpg', 'log-photos/seal.jpg']);
  });
});

describe('older backups', () => {
  it('accept files made before warranty tables existed', () => {
    const b = make();
    const old: Partial<typeof b.tables> = { ...b.tables };
    delete old.warranties;
    delete old.warranty_issues;
    delete old.tires;
    delete old.seal_checks;
    delete old.documents;
    delete old.appliances;
    delete old.storage_periods;
    delete old.generators;
    const r = parseBackup(JSON.stringify({ ...b, tables: old }), 1);
    expect(r.ok && [r.backup.tables.warranties, r.backup.tables.warranty_issues, r.backup.tables.tires, r.backup.tables.seal_checks]).toEqual([
      [],
      [],
      [],
      [],
    ]);
  });
});

describe('summarize', () => {
  it('counts rigs, jobs that still stand, and photos', () => {
    expect(summarize(make())).toEqual({ createdOn: '2026-12-26', rigNames: ['Bigfoot'], jobs: 2, photos: 1 });
  });
});

describe('planRestore', () => {
  const columns: Record<BackupTable, string[]> = {
    rigs: ['id', 'name', 'type', 'model_year', 'created_at', 'new_column'],
    components: ['rig_id', 'kind', 'state', 'date'],
    task_instances: ['id', 'rig_id', 'template_id'],
    log_entries: ['id', 'rig_id', 'kind', 'title', 'done_on', 'photo_uri', 'undone_at'],
    warranties: ['id', 'rig_id', 'kind', 'title', 'starts_on', 'ends_on'],
    warranty_issues: ['id', 'rig_id', 'warranty_id', 'title', 'found_on', 'status', 'photos_json'],
    tires: ['rig_id', 'position', 'date', 'date_code', 'date_is_estimate'],
    seal_checks: ['id', 'rig_id', 'log_id', 'checked_on', 'areas_json'],
    documents: ['id', 'rig_id', 'kind', 'title', 'photos_json'],
    appliances: ['id', 'rig_id', 'kind', 'brand', 'photos_json'],
    storage_periods: ['id', 'rig_id', 'from_on', 'to_on'],
    generators: ['id', 'rig_id', 'kind', 'hours'],
    checklist_items: ['id', 'rig_id', 'position', 'label', 'checked'],
    notification_prefs: ['id', 'enabled', 'daily_time', 'permission'],
    settings: ['key', 'value'],
  };
  const plan = planRestore(make(), columns);

  it('deletes children before parents, then inserts parents first', () => {
    const deletes = plan.filter((s) => s.sql.startsWith('DELETE')).map((s) => s.sql.split(' ')[2]);
    expect(deletes).toEqual(['settings', 'checklist_items', 'generators', 'storage_periods', 'appliances', 'documents', 'seal_checks', 'tires', 'warranty_issues', 'warranties', 'log_entries', 'task_instances', 'components', 'rigs']);
    const inserts = plan.filter((s) => s.sql.startsWith('INSERT')).map((s) => s.sql.split(' ')[2]);
    expect([...new Set(inserts)]).toEqual([...BACKUP_TABLES]);
  });

  it('keeps this phone’s purchase cache, template hash and backup date', () => {
    const del = plan.find((s) => s.sql.startsWith('DELETE FROM settings'));
    expect(del?.params).toEqual(['templates.hash', 'pro.cache', 'pro.devOverride', 'backup.%']);
    const keys = plan.filter((s) => s.sql.startsWith('INSERT INTO settings')).map((s) => s.params[0]);
    expect(keys).toEqual(['rig.active', 'onboarding.complete']);
  });

  it('uses only live columns, ignoring unknown keys from the file', () => {
    const b = make();
    b.tables.rigs = [{ ...b.tables.rigs[0], evil: 'DROP TABLE rigs' } as Row];
    const rig = planRestore(b, columns).find((s) => s.sql.startsWith('INSERT INTO rigs'));
    expect(rig?.sql).toBe('INSERT INTO rigs (id, name, type, model_year, created_at) VALUES (?, ?, ?, ?, ?)');
  });

  it('keeps notification permission from this phone', () => {
    const prefs = plan.find((s) => s.sql.startsWith('INSERT INTO notification_prefs'));
    expect(prefs?.sql).toBe(
      'INSERT INTO notification_prefs (id, enabled, daily_time) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET enabled = excluded.enabled, daily_time = excluded.daily_time',
    );
  });

  it('clears seal photos that aren’t in the file', () => {
    const seal = plan.find((s) => s.sql.startsWith('INSERT INTO seal_checks'));
    expect(JSON.parse(String(seal?.params[4]))).toEqual([
      { area: 'roof', state: 'ok', photo: null },
      { area: 'sides', state: 'fix', photo: 'log-photos/a.jpg' },
    ]);
  });

  it('keeps only the document photos that are in the file', () => {
    const d = plan.find((s) => s.sql.startsWith('INSERT INTO documents'));
    expect(d?.params[4]).toBe('["log-photos/a.jpg"]');
  });

  it('keeps only the issue photos that are in the file', () => {
    const issue = plan.find((s) => s.sql.startsWith('INSERT INTO warranty_issues'));
    expect(issue?.params[6]).toBe('["log-photos/a.jpg"]');
  });

  it('clears a log’s photo when the photo isn’t in the file', () => {
    const logs = plan.filter((s) => s.sql.startsWith('INSERT INTO log_entries'));
    const photoIndex = 5;
    expect(logs.map((s) => s.params[photoIndex])).toEqual(['log-photos/a.jpg', null, null, null]);
  });
});

describe('backupDueOn', () => {
  it('waits a week after the first rig when never backed up', () => {
    expect(backupDueOn({ lastBackupAt: null, lastChangeAt: '2026-12-01T00:00:00Z', firstRigOn: '2026-12-01' })).toBe('2026-12-08');
  });

  it('is 30 days after the last backup once something changed', () => {
    expect(backupDueOn({ lastBackupAt: '2026-11-01T09:00:00Z', lastChangeAt: '2026-11-05T09:00:00Z', firstRigOn: '2026-01-01' })).toBe(
      '2026-12-01',
    );
  });

  it('is never due when nothing changed since the last backup, or there is nothing yet', () => {
    expect(backupDueOn({ lastBackupAt: '2026-11-05T09:00:00Z', lastChangeAt: '2026-11-01T09:00:00Z', firstRigOn: '2026-01-01' })).toBeNull();
    expect(backupDueOn({ lastBackupAt: null, lastChangeAt: null, firstRigOn: null })).toBeNull();
  });

  it('isBackupDue counts the due day itself', () => {
    expect(isBackupDue('2026-12-26', '2026-12-26')).toBe(true);
    expect(isBackupDue('2026-12-27', '2026-12-26')).toBe(false);
    expect(isBackupDue(null, '2026-12-26')).toBe(false);
  });
});
