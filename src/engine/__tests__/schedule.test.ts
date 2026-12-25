import { evaluateRig, previewCompletion } from '../evaluate';
import {
  completeInstance,
  computeNextDue,
  effectiveInterval,
  generateTasksForRig,
  isTripReady,
  rigHealth,
  startEvent,
  taskStatus,
  type ComponentMap,
  type ScoredTask,
} from '../schedule';
import { seedTemplates, templatesById } from '../seeds';
import type { Component, Rig, TaskInstance, TaskStatus, TaskTemplate } from '../types';

const TODAY = '2026-12-25';

const tpl = (id: string): TaskTemplate => {
  const t = templatesById.get(id);
  if (!t) throw new Error(id);
  return t;
};

const instance = (templateId: string, over: Partial<TaskInstance> = {}): TaskInstance => ({
  id: `i-${templateId}`,
  rigId: 'r1',
  templateId,
  lastDoneOn: null,
  lastDoneMiles: null,
  dueAnchorOn: null,
  eventAnchorMiles: null,
  eventStage: 0,
  overrideMonths: null,
  overrideMiles: null,
  status: 'active',
  ...over,
});

const rig = (over: Partial<Rig> = {}): Rig => ({
  id: 'r1',
  name: 'My Travel Trailer',
  type: 'travel_trailer',
  modelYear: 2021,
  miles: 18_420,
  milesUpdatedOn: TODAY,
  ...over,
});

const yes = (kind: Component['kind'], extra: Partial<Component> = {}): Component => ({ kind, state: 'yes', ...extra });

const due = (id: string, i: Partial<TaskInstance>, parts: ComponentMap = {}) =>
  computeNextDue(tpl(id), instance(id, i), { parts, today: TODAY });

const status = (id: string, i: Partial<TaskInstance>, miles = 18_420, parts: ComponentMap = {}, readings = [] as { date: string; miles: number }[]) =>
  taskStatus(due(id, i, parts), { today: TODAY, miles, readings });

describe('seed templates', () => {
  it('give every task a source note that defers to the owner’s manual', () => {
    for (const t of seedTemplates) expect(t.sourceNote).toMatch(/owner’s manual/);
  });

  it('mark fifth-wheel tasks "verify with a technician"', () => {
    const fifth = seedTemplates.filter((t) => t.rigTypes?.includes('fifth_wheel'));
    expect(fifth.map((t) => t.id).sort()).toEqual(['king_pin_lube', 'landing_gear_lube', 'pin_box_inspection']);
    for (const t of fifth) expect(t.sourceNote).toMatch(/Verify with a technician/);
  });

  it('never ship a torque number', () => {
    for (const t of seedTemplates) expect(`${t.title} ${t.sourceNote}`).not.toMatch(/\d+\s*(ft|lb|nm|n·m)/i);
  });

  it('have unique ids', () => {
    expect(new Set(seedTemplates.map((t) => t.id)).size).toBe(seedTemplates.length);
  });
});

describe('calendar trigger', () => {
  it('is due one interval after it was last done', () => {
    expect(due('roof_inspection', { lastDoneOn: '2026-06-13' }).date).toBe('2026-12-13');
  });

  it('matches the design: roof seal 12 days late scores 0.3', () => {
    const s = status('roof_inspection', { lastDoneOn: '2026-06-13' });
    expect(s).toMatchObject({ state: 'overdue', daysOverdue: 12, daysUntil: -12 });
    expect(s.score).toBeCloseTo(0.3);
  });

  it('scores 1 on time, 0.7 within 14 days (including today), 0 after 30 days late', () => {
    expect(status('roof_inspection', { lastDoneOn: '2026-07-09' })).toMatchObject({ score: 1, daysUntil: 15 });
    expect(status('roof_inspection', { lastDoneOn: '2026-07-08' })).toMatchObject({ score: 0.7, daysUntil: 14 });
    expect(status('roof_inspection', { lastDoneOn: '2026-06-25' })).toMatchObject({ state: 'soon', score: 0.7, daysUntil: 0 });
    expect(status('roof_inspection', { lastDoneOn: '2026-05-25' }).score).toBe(0); // 30 days late
    expect(status('roof_inspection', { lastDoneOn: '2026-01-01' }).score).toBe(0);
  });

  it('"Not sure" makes the job due now', () => {
    expect(status('roof_inspection', { dueAnchorOn: TODAY })).toMatchObject({ state: 'soon', daysUntil: 0 });
  });

  it('uses the edited interval and reports it as edited', () => {
    const i = instance('water_heater_flush', { lastDoneOn: '2026-01-10', overrideMonths: 18 });
    expect(computeNextDue(tpl('water_heater_flush'), i, { parts: {}, today: TODAY }).date).toBe('2027-07-10');
    expect(effectiveInterval(tpl('water_heater_flush'), i)).toMatchObject({ months: 18, defaultMonths: 12, edited: true });
    expect(effectiveInterval(tpl('water_heater_flush'), instance('water_heater_flush')).edited).toBe(false);
  });

  it('schedules annual jobs on their date, once per season', () => {
    expect(due('winterize', {}).date).toBe('2027-10-15');
    expect(due('winterize', { lastDoneOn: '2026-10-20' }).date).toBe('2027-10-15');
    expect(due('winterize', { lastDoneOn: '2026-10-01' }).date).toBe('2027-10-15');
    expect(due('battery_test', { lastDoneOn: '2026-03-20' }).date).toBe('2027-03-15');
  });
});

describe('mileage trigger (whichever comes first)', () => {
  const bearings = { lastDoneOn: '2026-03-01', lastDoneMiles: 10_000 };

  it('is on time well before both limits', () => {
    expect(status('wheel_bearings', bearings, 15_000)).toMatchObject({ state: 'ok', milesUntil: 7_000 });
  });

  it('is due soon in the last 10% of the miles', () => {
    expect(status('wheel_bearings', bearings, 20_800)).toMatchObject({ state: 'soon', score: 0.7, milesUntil: 1_200 });
    expect(status('wheel_bearings', bearings, 20_799).state).toBe('ok');
  });

  it('decays from the day the odometer first passed the limit', () => {
    const readings = [
      { date: '2026-11-15', miles: 21_500 },
      { date: '2026-12-01', miles: 22_100 },
      { date: '2026-12-20', miles: 22_500 },
    ];
    const s = status('wheel_bearings', bearings, 22_500, {}, readings);
    expect(s).toMatchObject({ state: 'overdue', daysOverdue: 24 });
    expect(s.score).toBeCloseTo(0.1);
  });

  it('goes overdue by date even when the miles are fine', () => {
    const s = status('wheel_bearings', { lastDoneOn: '2025-12-01', lastDoneMiles: 18_000 });
    expect(s).toMatchObject({ state: 'overdue', daysOverdue: 24, milesUntil: 11_580 });
  });

  it('falls back to the date when the miles at service are unknown', () => {
    expect(due('wheel_bearings', { lastDoneOn: '2026-05-01' })).toMatchObject({ date: '2027-05-01', miles: null });
  });
});

describe('event trigger (lug nuts at 10, 25, 50 miles)', () => {
  it('does nothing until a wheel is mounted', () => {
    expect(due('lug_nut_retorque', {})).toMatchObject({ inactive: true });
    expect(status('lug_nut_retorque', {}).state).toBe('inactive');
  });

  it('walks the checkpoints, then goes quiet', () => {
    const t = tpl('lug_nut_retorque');
    let i = startEvent(instance('lug_nut_retorque'), 18_400);
    const parts = {};
    expect(computeNextDue(t, i, { parts, today: TODAY })).toMatchObject({ miles: 18_410, milesInterval: 10 });
    expect(taskStatus(computeNextDue(t, i, { parts, today: TODAY }), { today: TODAY, miles: 18_405 }).state).toBe('ok');
    expect(taskStatus(computeNextDue(t, i, { parts, today: TODAY }), { today: TODAY, miles: 18_409 }).state).toBe('soon');
    expect(taskStatus(computeNextDue(t, i, { parts, today: TODAY }), { today: TODAY, miles: 18_412 }).state).toBe('overdue');

    i = completeInstance(t, i, { date: TODAY, miles: 18_411 });
    expect(computeNextDue(t, i, { parts, today: TODAY })).toMatchObject({ miles: 18_425, milesInterval: 15 });
    i = completeInstance(t, i, { date: TODAY, miles: 18_425 });
    expect(computeNextDue(t, i, { parts, today: TODAY })).toMatchObject({ miles: 18_450, milesInterval: 25 });
    i = completeInstance(t, i, { date: TODAY, miles: 18_450 });
    expect(computeNextDue(t, i, { parts, today: TODAY }).inactive).toBe(true);
  });
});

describe('manufacture_date trigger', () => {
  const tires = (date: string): ComponentMap => ({ tires: yes('tires', { date, dateCode: '1223' }) });

  it('waits until year 5 to inspect', () => {
    expect(due('tire_age', {}, tires('2023-03-20'))).toMatchObject({ date: '2028-03-20', kind: 'inspect' });
  });

  it('inspects yearly from year 5', () => {
    expect(status('tire_age', {}, 18_420, tires('2021-01-04')).state).toBe('overdue');
    expect(due('tire_age', { lastDoneOn: '2026-02-01' }, tires('2021-01-04'))).toMatchObject({ date: '2027-02-01', kind: 'inspect' });
  });

  it('switches to replacement by year 7', () => {
    expect(due('tire_age', { lastDoneOn: '2026-06-01' }, tires('2020-01-06'))).toMatchObject({ date: '2027-01-06', kind: 'replace' });
    expect(status('tire_age', {}, 18_420, tires('2019-06-03'))).toMatchObject({ state: 'overdue' });
  });

  it('asks for the date when it is unknown, and treats the job as due now', () => {
    expect(due('tire_age', {})).toMatchObject({ date: TODAY, needsAnswer: 'tires', awaitingDate: true });
    expect(due('tire_age', {}, tires('2023-03-20')).awaitingDate).toBe(false);
    expect(due('roof_inspection', { dueAnchorOn: TODAY }).awaitingDate).toBe(false);
  });

  it('replaces propane tanks at 10 years, and restarts after a logged replacement', () => {
    const tanks = { propane_tanks: yes('propane_tanks', { date: '2019-05-01', count: 2 }) };
    expect(due('propane_tank_replace', {}, tanks)).toMatchObject({ date: '2029-05-01', kind: 'replace' });
    expect(due('propane_tank_replace', { lastDoneOn: '2029-04-20' }, tanks).date).toBe('2039-04-20');
  });

  it('uses the printed expiry date for smoke/CO alarms', () => {
    const alarm = { smoke_co_alarm: yes('smoke_co_alarm', { date: '2027-01-10' }) };
    expect(status('smoke_co_alarm_replace', {}, 0, alarm)).toMatchObject({ state: 'ok', daysUntil: 16 });
    const soon = { smoke_co_alarm: yes('smoke_co_alarm', { date: '2027-01-08' }) };
    expect(status('smoke_co_alarm_replace', {}, 0, soon)).toMatchObject({ state: 'soon', daysUntil: 14 });
    expect(due('smoke_co_alarm_replace', { lastDoneOn: '2027-01-05' }, alarm)).toMatchObject({
      inactive: true,
      needsAnswer: 'smoke_co_alarm',
    });
  });
});

describe('generateTasksForRig and component gating', () => {
  const base = { templates: seedTemplates, existing: [] as TaskInstance[], today: TODAY };
  const ids = (r: ReturnType<typeof generateTasksForRig>) => r.add.map((i) => i.templateId);

  it('gives a travel trailer no fifth-wheel tasks', () => {
    const r = generateTasksForRig({ ...base, rig: rig(), components: [] });
    expect(ids(r)).not.toContain('king_pin_lube');
    expect(ids(r)).not.toContain('landing_gear_lube');
    expect(ids(r)).toContain('roof_inspection');
  });

  it('adds fifth-wheel tasks for a fifth wheel', () => {
    const r = generateTasksForRig({ ...base, rig: rig({ type: 'fifth_wheel' }), components: [] });
    expect(ids(r)).toEqual(expect.arrayContaining(['king_pin_lube', 'landing_gear_lube', 'pin_box_inspection']));
  });

  it('keeps tasks for parts not asked about yet, flagged to ask', () => {
    const r = generateTasksForRig({ ...base, rig: rig(), components: [] });
    expect(ids(r)).toContain('brake_inspection');
    const brakes = r.add.find((i) => i.templateId === 'brake_inspection') as TaskInstance;
    expect(computeNextDue(tpl('brake_inspection'), { ...brakes, id: 'x' }, { parts: {}, today: TODAY }).needsAnswer).toBe(
      'electric_brakes',
    );
  });

  it('drops tasks for parts the owner said "No" to', () => {
    const r = generateTasksForRig({
      ...base,
      rig: rig(),
      components: [{ kind: 'slide_outs', state: 'no' }, { kind: 'electric_brakes', state: 'no' }],
    });
    expect(ids(r)).not.toContain('slide_lube');
    expect(ids(r)).not.toContain('brake_inspection');
  });

  it('retires instead of deleting, and brings a task back with its history', () => {
    const existing = [instance('slide_lube', { lastDoneOn: '2026-05-01' })];
    const off = generateTasksForRig({ ...base, existing, rig: rig(), components: [{ kind: 'slide_outs', state: 'no' }] });
    expect(off.retire).toEqual(['i-slide_lube']);
    expect(off.add.map((i) => i.templateId)).not.toContain('slide_lube');

    const retired = [instance('slide_lube', { lastDoneOn: '2026-05-01', status: 'retired' })];
    const on = generateTasksForRig({ ...base, existing: retired, rig: rig(), components: [yes('slide_outs', { count: 2 })] });
    expect(on.reactivate).toEqual(['i-slide_lube']);
  });

  it('applies "Last done" answers: a date, or due now', () => {
    const r = generateTasksForRig({
      ...base,
      rig: rig(),
      components: [],
      lastDone: { roof_inspection: 'due_now', wheel_bearings: { doneOn: '2026-07-01' } },
    });
    const roof = r.add.find((i) => i.templateId === 'roof_inspection');
    const bearings = r.add.find((i) => i.templateId === 'wheel_bearings');
    expect(roof).toMatchObject({ dueAnchorOn: TODAY, lastDoneOn: null });
    expect(bearings).toMatchObject({ lastDoneOn: '2026-07-01', dueAnchorOn: null });
  });

  it('spreads first due dates for jobs nobody was asked about', () => {
    const r = generateTasksForRig({ ...base, rig: rig(), components: [] });
    const anchor = (id: string) => r.add.find((i) => i.templateId === id)?.dueAnchorOn;
    expect(anchor('propane_leak_check')).toBe('2027-01-24'); // critical: 30 days
    expect(anchor('slide_lube')).toBe('2027-02-23'); // seasonal: 60 days
    expect(anchor('hitch_lube')).toBe('2027-03-25'); // routine: 90 days
    expect(anchor('ac_filter')).toBe('2027-03-25'); // routine, capped at one 3-month interval
    expect(anchor('winterize')).toBeNull(); // annual date instead
    expect(anchor('lug_nut_retorque')).toBeNull(); // waits for the event
  });

  it('does not add a task twice', () => {
    const existing = [instance('roof_inspection')];
    const r = generateTasksForRig({ ...base, existing, rig: rig(), components: [] });
    expect(r.add.filter((i) => i.templateId === 'roof_inspection')).toHaveLength(0);
  });
});

describe('rigHealth and Trip Ready', () => {
  const s = (state: TaskStatus['state'], score: number): TaskStatus => ({
    state,
    score,
    daysUntil: null,
    milesUntil: null,
    daysOverdue: 0,
  });

  it('weights critical 3, seasonal 2, routine 1', () => {
    const tasks: ScoredTask[] = [
      { tier: 'critical', status: s('overdue', 0.3) },
      { tier: 'seasonal', status: s('soon', 0.7) },
      { tier: 'routine', status: s('ok', 1) },
    ];
    expect(rigHealth(tasks)).toBeCloseTo(((3 * 0.3 + 2 * 0.7 + 1 * 1) / 6) * 100);
  });

  it('leaves out inactive tasks and is 100 with nothing to do', () => {
    expect(rigHealth([{ tier: 'critical', status: s('inactive', 1) }, { tier: 'routine', status: s('soon', 0.7) }])).toBeCloseTo(70);
    expect(rigHealth([])).toBe(100);
  });

  it('needs no critical task overdue and health of at least 90', () => {
    const ok = Array.from({ length: 20 }, () => ({ tier: 'seasonal' as const, status: s('ok', 1) }));
    expect(isTripReady(ok)).toBe(true);
    expect(isTripReady([...ok, { tier: 'critical', status: s('overdue', 0.45) }])).toBe(false);
    expect(isTripReady([...ok, { tier: 'routine', status: s('overdue', 0) }])).toBe(true);
    expect(isTripReady([{ tier: 'seasonal', status: s('soon', 0.7) }, { tier: 'routine', status: s('ok', 1) }])).toBe(false);
  });
});

describe('evaluateRig', () => {
  it('puts the longest-overdue job first and computes health', () => {
    const ev = evaluateRig({
      rig: rig(),
      components: [],
      instances: [
        instance('roof_inspection', { lastDoneOn: '2026-06-13' }), // 12 days late
        instance('battery_test', { dueAnchorOn: '2027-01-03' }), // 9 days
        instance('propane_leak_check', { lastDoneOn: '2026-10-15' }), // 3 weeks
        instance('lug_nut_retorque'), // inactive
        instance('hitch_lube', { status: 'retired' }),
      ],
      templates: templatesById,
      today: TODAY,
    });
    expect(ev.queue.map((t) => t.template.id)).toEqual(['roof_inspection', 'battery_test', 'propane_leak_check']);
    expect(ev.tasks).toHaveLength(4);
    expect(ev.health).toBeCloseTo(((3 * 0.3 + 2 * 0.7 + 3 * 1) / 8) * 100);
    expect(ev.tripReady).toBe(false);
  });
});

describe('previewCompletion', () => {
  it('raises health by exactly what logging the job will do', () => {
    const input = {
      rig: rig(),
      components: [],
      instances: [
        instance('roof_inspection', { lastDoneOn: '2026-06-13' }),
        instance('battery_test', { dueAnchorOn: '2027-01-03' }),
      ],
      templates: templatesById,
      today: TODAY,
    };
    const before = evaluateRig(input);
    const after = previewCompletion(input, 'i-roof_inspection', { date: TODAY, miles: null });
    expect(before.health).toBeCloseTo(((3 * 0.3 + 2 * 0.7) / 5) * 100);
    expect(after.health).toBeCloseTo(((3 * 1 + 2 * 0.7) / 5) * 100);
    expect(after.tasks.find((t) => t.template.id === 'roof_inspection')?.due.date).toBe('2027-06-25');
    expect(before.tasks.find((t) => t.template.id === 'roof_inspection')?.due.date).toBe('2026-12-13');
  });
});

describe('jobs waiting for a date', () => {
  it('sort after real due jobs but before ones far off', () => {
    const ev = evaluateRig({
      rig: rig(),
      components: [],
      instances: [
        instance('lp_detector_replace'), // no date: waiting
        instance('roof_inspection', { dueAnchorOn: '2027-01-03' }), // due in 9 days
        instance('hitch_lube', { dueAnchorOn: '2027-03-25' }), // far off
        instance('brake_inspection', { lastDoneOn: '2026-06-13' }), // overdue
      ],
      templates: templatesById,
      today: TODAY,
    });
    expect(ev.queue.map((t) => t.template.id)).toEqual([
      'brake_inspection',
      'roof_inspection',
      'lp_detector_replace',
      'hitch_lube',
    ]);
  });
});

describe('one date question at a time', () => {
  it('queues only the most important missing date, gas first', () => {
    const ev = evaluateRig({
      rig: rig(),
      components: [],
      instances: [
        instance('tire_age'),
        instance('smoke_co_alarm_replace'),
        instance('lp_detector_replace'),
        instance('propane_tank_replace'),
        instance('roof_inspection', { dueAnchorOn: '2027-01-03' }),
      ],
      templates: templatesById,
      today: TODAY,
    });
    expect(ev.queue.map((t) => t.template.id)).toEqual(['roof_inspection', 'propane_tank_replace']);
    // The others wait their turn but still count toward Rig Health.
    expect(ev.tasks).toHaveLength(5);
    expect(ev.health).toBeCloseTo(70);
  });

  it('moves to the next question once a date is answered', () => {
    const ev = evaluateRig({
      rig: rig(),
      components: [{ kind: 'propane_tanks', state: 'yes', date: '2020-05-01' }],
      instances: [instance('lp_detector_replace'), instance('propane_tank_replace'), instance('smoke_co_alarm_replace')],
      templates: templatesById,
      today: TODAY,
    });
    expect(ev.queue.filter((t) => t.due.awaitingDate).map((t) => t.template.id)).toEqual(['lp_detector_replace']);
  });
});
