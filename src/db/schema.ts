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
  // 2: warranty (P12). Purchase details live on the rig.
  `
  ALTER TABLE rigs ADD COLUMN purchased_on TEXT;
  ALTER TABLE rigs ADD COLUMN dealer_name TEXT;
  ALTER TABLE rigs ADD COLUMN dealer_phone TEXT;
  ALTER TABLE rigs ADD COLUMN warranty_registered INTEGER NOT NULL DEFAULT 0;

  CREATE TABLE warranties (
    id         TEXT PRIMARY KEY NOT NULL,
    rig_id     TEXT NOT NULL REFERENCES rigs(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL CHECK (kind IN ('base', 'structural', 'frame', 'appliance', 'extended', 'other')),
    title      TEXT NOT NULL,
    provider   TEXT,
    starts_on  TEXT NOT NULL,
    ends_on    TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX warranties_rig ON warranties (rig_id);

  CREATE TABLE warranty_issues (
    id           TEXT PRIMARY KEY NOT NULL,
    rig_id       TEXT NOT NULL REFERENCES rigs(id) ON DELETE CASCADE,
    warranty_id  TEXT REFERENCES warranties(id) ON DELETE SET NULL,
    title        TEXT NOT NULL,
    note         TEXT,
    found_on     TEXT NOT NULL,
    reported_on  TEXT,
    claim_number TEXT,
    status       TEXT NOT NULL DEFAULT 'found' CHECK (status IN ('found', 'reported', 'approved', 'fixed', 'denied')),
    resolved_on  TEXT,
    photos_json  TEXT NOT NULL DEFAULT '[]',
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
  );
  CREATE INDEX warranty_issues_rig ON warranty_issues (rig_id, found_on);
  `,
  // 3: tires by position and seal checks (P13).
  `
  ALTER TABLE rigs ADD COLUMN axles INTEGER NOT NULL DEFAULT 2;
  ALTER TABLE rigs ADD COLUMN has_spare INTEGER NOT NULL DEFAULT 1;

  CREATE TABLE tires (
    rig_id           TEXT NOT NULL REFERENCES rigs(id) ON DELETE CASCADE,
    position         TEXT NOT NULL CHECK (position IN ('L1', 'R1', 'L2', 'R2', 'L3', 'R3', 'spare')),
    date             TEXT,
    date_code        TEXT,
    date_is_estimate INTEGER NOT NULL DEFAULT 0,
    updated_at       TEXT NOT NULL,
    PRIMARY KEY (rig_id, position)
  );

  CREATE TABLE seal_checks (
    id         TEXT PRIMARY KEY NOT NULL,
    rig_id     TEXT NOT NULL REFERENCES rigs(id) ON DELETE CASCADE,
    log_id     TEXT,
    checked_on TEXT NOT NULL,
    areas_json TEXT NOT NULL DEFAULT '[]',
    note       TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX seal_checks_rig ON seal_checks (rig_id, checked_on);
  `,
  // 4: rig binder (P14): IDs, papers with renewals, appliance serials.
  `
  ALTER TABLE rigs ADD COLUMN vin TEXT;
  ALTER TABLE rigs ADD COLUMN make TEXT;
  ALTER TABLE rigs ADD COLUMN model TEXT;
  ALTER TABLE rigs ADD COLUMN plate TEXT;

  CREATE TABLE documents (
    id          TEXT PRIMARY KEY NOT NULL,
    rig_id      TEXT NOT NULL REFERENCES rigs(id) ON DELETE CASCADE,
    kind        TEXT NOT NULL CHECK (kind IN ('registration', 'insurance', 'roadside', 'inspection', 'other')),
    title       TEXT NOT NULL,
    provider    TEXT,
    number      TEXT,
    phone       TEXT,
    expires_on  TEXT,
    permanent   INTEGER NOT NULL DEFAULT 0,
    remind_days INTEGER NOT NULL DEFAULT 30,
    note        TEXT,
    photos_json TEXT NOT NULL DEFAULT '[]',
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
  );
  CREATE INDEX documents_rig ON documents (rig_id);

  CREATE TABLE appliances (
    id           TEXT PRIMARY KEY NOT NULL,
    rig_id       TEXT NOT NULL REFERENCES rigs(id) ON DELETE CASCADE,
    kind         TEXT NOT NULL,
    brand        TEXT,
    model        TEXT,
    serial       TEXT,
    note         TEXT,
    photos_json  TEXT NOT NULL DEFAULT '[]',
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
  );
  CREATE INDEX appliances_rig ON appliances (rig_id);
  `,
  // 5: storage stretches and an optional generator (P15).
  `
  CREATE TABLE storage_periods (
    id         TEXT PRIMARY KEY NOT NULL,
    rig_id     TEXT NOT NULL REFERENCES rigs(id) ON DELETE CASCADE,
    from_on    TEXT NOT NULL,
    to_on      TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX storage_periods_rig ON storage_periods (rig_id, from_on);

  CREATE TABLE generators (
    id                TEXT PRIMARY KEY NOT NULL,
    rig_id            TEXT NOT NULL UNIQUE REFERENCES rigs(id) ON DELETE CASCADE,
    kind              TEXT NOT NULL CHECK (kind IN ('onboard', 'portable')),
    hours             INTEGER NOT NULL DEFAULT 0,
    hours_updated_on  TEXT NOT NULL,
    oil_every_hours   INTEGER NOT NULL,
    oil_every_months  INTEGER NOT NULL DEFAULT 12,
    last_oil_hours    INTEGER,
    last_oil_on       TEXT,
    exercise_monthly  INTEGER NOT NULL DEFAULT 1,
    last_exercise_on  TEXT,
    created_at        TEXT NOT NULL,
    updated_at        TEXT NOT NULL
  );
  `,
];
