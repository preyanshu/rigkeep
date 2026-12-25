/**
 * Ordered migrations. PRAGMA user_version records how many have run; never
 * edit a shipped migration, append a new one.
 */
export const migrations: readonly string[] = [
  `
  CREATE TABLE rigs (
    id               TEXT PRIMARY KEY NOT NULL,
    name             TEXT NOT NULL,
    type             TEXT NOT NULL CHECK (type IN ('travel_trailer', 'fifth_wheel')),
    model_year       INTEGER NOT NULL,
    miles            INTEGER NOT NULL DEFAULT 0,
    miles_updated_on TEXT NOT NULL,
    lug_torque_spec  TEXT,
    position         INTEGER NOT NULL DEFAULT 0,
    created_at       TEXT NOT NULL
  );

  CREATE TABLE components (
    rig_id           TEXT NOT NULL REFERENCES rigs(id) ON DELETE CASCADE,
    kind             TEXT NOT NULL,
    state            TEXT NOT NULL CHECK (state IN ('yes', 'no', 'unknown')),
    count            INTEGER,
    date             TEXT,
    date_is_estimate INTEGER NOT NULL DEFAULT 0,
    date_code        TEXT,
    updated_at       TEXT NOT NULL,
    PRIMARY KEY (rig_id, kind)
  );

  CREATE TABLE task_templates (
    id             TEXT PRIMARY KEY NOT NULL,
    title          TEXT NOT NULL,
    tier           TEXT NOT NULL CHECK (tier IN ('critical', 'seasonal', 'routine')),
    category       TEXT NOT NULL,
    icon           TEXT NOT NULL,
    trigger_json   TEXT NOT NULL,
    requires       TEXT,
    rig_types_json TEXT,
    source_note    TEXT NOT NULL,
    version        INTEGER NOT NULL
  );

  CREATE TABLE task_instances (
    id                 TEXT PRIMARY KEY NOT NULL,
    rig_id             TEXT NOT NULL REFERENCES rigs(id) ON DELETE CASCADE,
    template_id        TEXT NOT NULL REFERENCES task_templates(id),
    last_done_on       TEXT,
    last_done_miles    INTEGER,
    due_anchor_on      TEXT,
    event_anchor_miles INTEGER,
    event_stage        INTEGER NOT NULL DEFAULT 0,
    override_months    INTEGER,
    override_miles     INTEGER,
    status             TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'retired')),
    created_at         TEXT NOT NULL,
    UNIQUE (rig_id, template_id)
  );

  CREATE TABLE log_entries (
    id                 TEXT PRIMARY KEY NOT NULL,
    rig_id             TEXT NOT NULL REFERENCES rigs(id) ON DELETE CASCADE,
    instance_id        TEXT REFERENCES task_instances(id),
    template_id        TEXT,
    kind               TEXT NOT NULL CHECK (kind IN ('task', 'event', 'odometer')),
    title              TEXT NOT NULL,
    done_on            TEXT NOT NULL,
    miles              INTEGER,
    cost_cents         INTEGER,
    note               TEXT,
    photo_uri          TEXT,
    prev_instance_json TEXT,
    created_at         TEXT NOT NULL,
    undone_at          TEXT
  );
  CREATE INDEX log_entries_rig_done ON log_entries (rig_id, done_on);

  CREATE TABLE checklist_items (
    id         TEXT PRIMARY KEY NOT NULL,
    rig_id     TEXT NOT NULL REFERENCES rigs(id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,
    label      TEXT NOT NULL,
    checked    INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX checklist_items_rig ON checklist_items (rig_id, position);

  CREATE TABLE notification_prefs (
    id               INTEGER PRIMARY KEY CHECK (id = 1),
    enabled          INTEGER NOT NULL DEFAULT 0,
    daily_time       TEXT NOT NULL DEFAULT '09:00',
    permission       TEXT NOT NULL DEFAULT 'unknown' CHECK (permission IN ('unknown', 'granted', 'denied')),
    trip_prompts     INTEGER NOT NULL DEFAULT 1,
    tire_milestones  INTEGER NOT NULL DEFAULT 1,
    trial_reminder   INTEGER NOT NULL DEFAULT 1
  );
  INSERT INTO notification_prefs (id) VALUES (1);

  CREATE TABLE settings (
    key   TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
];
