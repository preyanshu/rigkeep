import { templatesById } from '@/engine/seeds';
import type { Component, TaskInstance } from '@/engine/types';
import { clampDailyTime, planNotifications, PLAN_DAYS, type NotifyPrefs } from '../plan';

const instance = (templateId: string, over: Partial<TaskInstance> = {}): TaskInstance => ({
  id: templateId,
  rigId: 'r',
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

const input = (instances: TaskInstance[], components: Component[] = [], today = '2026-12-25') => ({
  rig: { id: 'r', name: 'My Travel Trailer', type: 'travel_trailer' as const, modelYear: 2021, miles: 0, milesUpdatedOn: today },
  components,
  instances,
  templates: templatesById,
  today,
});

const prefs: NotifyPrefs = { enabled: true, dailyTime: '09:00', tripPrompts: true, tireMilestones: true };
const EARLY = 7 * 60; // 7:00, before the 9:00 summary

describe('clampDailyTime', () => {
  it('never lands in quiet hours (21:00 to 08:00) and rounds to 30 minutes', () => {
    expect(clampDailyTime('09:00')).toBe('09:00');
    expect(clampDailyTime('06:30')).toBe('08:00');
    expect(clampDailyTime('21:00')).toBe('20:30');
    expect(clampDailyTime('23:45')).toBe('20:30');
    expect(clampDailyTime('09:10')).toBe('09:00');
    expect(clampDailyTime('09:20')).toBe('09:30');
  });
});

describe('planNotifications', () => {
  it('matches the design: "2 jobs due this week" naming both jobs', () => {
    const plan = planNotifications({
      input: input([
        instance('roof_inspection', { lastDoneOn: '2026-06-13' }),
        instance('battery_test', { dueAnchorOn: '2026-12-29' }),
      ]),
      prefs,
      snoozed: {},
      today: '2026-12-25',
      nowMinutes: EARLY,
    });
    const first = plan.find((p) => p.id === 'jobs-2026-12-25');
    expect(first).toMatchObject({
      hour: 9,
      minute: 0,
      title: '2 jobs due this week',
      body: 'Roof seal inspection and battery load test.',
      category: 'jobs',
      data: { kind: 'jobs', instanceIds: ['roof_inspection', 'battery_test'] },
    });
  });

  it('sends one summary a day at most, only on days with something due, within 14 days', () => {
    const plan = planNotifications({
      input: input([instance('roof_inspection', { lastDoneOn: '2026-06-13' })]),
      prefs: { ...prefs, tripPrompts: false },
      snoozed: {},
      today: '2026-12-25',
      nowMinutes: EARLY,
    });
    const days = plan.map((p) => p.date);
    expect(new Set(days).size).toBe(days.length);
    expect(days).toHaveLength(PLAN_DAYS);
    expect(new Set(plan.map((p) => p.id)).size).toBe(plan.length);
  });

  it('skips today once the daily time has passed, and days with nothing due', () => {
    const plan = planNotifications({
      input: input([instance('roof_inspection', { dueAnchorOn: '2027-01-10' })]),
      prefs: { ...prefs, tripPrompts: false },
      snoozed: {},
      today: '2026-12-25',
      nowMinutes: 10 * 60,
    });
    // Due Jan 10: in the summary from Jan 3 (7 days before) on.
    expect(plan[0]?.date).toBe('2027-01-03');
    expect(plan.some((p) => p.date === '2026-12-25')).toBe(false);
  });

  it('keeps snoozed jobs out until the snooze ends', () => {
    const plan = planNotifications({
      input: input([instance('roof_inspection', { lastDoneOn: '2026-06-13' })]),
      prefs: { ...prefs, tripPrompts: false },
      snoozed: { roof_inspection: '2026-12-26' },
      today: '2026-12-25',
      nowMinutes: EARLY,
    });
    expect(plan[0]?.date).toBe('2026-12-26');
  });

  it('does not notify about jobs only waiting for a date', () => {
    const plan = planNotifications({ input: input([instance('lp_detector_replace')]), prefs, snoozed: {}, today: '2026-12-25', nowMinutes: EARLY });
    expect(plan.filter((p) => p.category === 'jobs')).toEqual([]);
  });

  it('prompts on Fridays in trip season only', () => {
    const summer = planNotifications({ input: input([], [], '2027-06-01'), prefs, snoozed: {}, today: '2027-06-01', nowMinutes: EARLY });
    expect(summer.filter((p) => p.category === 'trip').map((p) => p.date)).toEqual(['2027-06-04', '2027-06-11']);
    const winter = planNotifications({ input: input([]), prefs, snoozed: {}, today: '2026-12-25', nowMinutes: EARLY });
    expect(winter.filter((p) => p.category === 'trip')).toEqual([]);
  });

  it('gives a tire heads-up a month before the tires turn a year older', () => {
    const tires: Component = { kind: 'tires', state: 'yes', date: '2023-01-30' };
    const plan = planNotifications({ input: input([], [tires]), prefs, snoozed: {}, today: '2026-12-25', nowMinutes: EARLY });
    expect(plan.find((p) => p.category === 'tire')).toMatchObject({
      date: '2026-12-31',
      title: 'Your tires turn 4 in January',
      body: 'Yearly checks start at year 5.',
    });
  });

  it('sends nothing when reminders are off, and honors the toggles', () => {
    expect(planNotifications({ input: input([instance('roof_inspection', { lastDoneOn: '2026-06-13' })]), prefs: { ...prefs, enabled: false }, snoozed: {}, today: '2026-12-25', nowMinutes: EARLY })).toEqual([]);
    const tires: Component = { kind: 'tires', state: 'yes', date: '2023-01-30' };
    const plan = planNotifications({ input: input([], [tires], '2027-06-01'), prefs: { ...prefs, tripPrompts: false, tireMilestones: false }, snoozed: {}, today: '2027-06-01', nowMinutes: EARLY });
    expect(plan).toEqual([]);
  });
});

describe('Pro rules in the planner', () => {
  it('Free reminders go by date only; Pro adds mileage', () => {
    // Lug nuts are a mileage-only job: 10 miles after a wheel goes on. Mounted at 0, now at 25 miles.
    const lug = instance('lug_nut_retorque', { eventAnchorMiles: 0 });
    const rigAt25 = { ...input([lug]), rig: { ...input([lug]).rig, miles: 25 } };
    const base = { input: rigAt25, prefs: { ...prefs, tripPrompts: false }, snoozed: {}, today: '2026-12-25', nowMinutes: EARLY };
    expect(planNotifications({ ...base, mileageReminders: true }).length).toBeGreaterThan(0);
    expect(planNotifications({ ...base, mileageReminders: false })).toEqual([]);
  });

  it('sends the Day 5 trial reminder two days before the trial ends', () => {
    const plan = planNotifications({
      input: input([]),
      prefs: { ...prefs, tripPrompts: false },
      snoozed: {},
      today: '2026-12-25',
      nowMinutes: EARLY,
      trialEndsOn: '2027-01-01',
    });
    expect(plan).toEqual([
      expect.objectContaining({
        id: 'trial-2027-01-01',
        date: '2026-12-30',
        category: 'trial',
        title: 'Your RigKeep Pro trial ends in 2 days',
        body: 'Keep it and do nothing, or cancel in Settings before January 1.',
      }),
    ]);
  });
});

describe('backup nudge', () => {
  const base = { input: input([]), prefs, snoozed: {}, today: '2026-12-25' };
  const backups = (p: ReturnType<typeof planNotifications>) => p.filter((n) => n.category === 'backup');

  it('goes out once, on the due day', () => {
    const b = backups(planNotifications({ ...base, nowMinutes: EARLY, backupDueOn: '2026-12-30' }));
    expect(b.map((n) => [n.id, n.date, n.hour])).toEqual([['backup', '2026-12-30', 9]]);
  });

  it('moves to the next slot once the due day has passed', () => {
    expect(backups(planNotifications({ ...base, nowMinutes: EARLY, backupDueOn: '2026-12-01' }))[0]?.date).toBe('2026-12-25');
    expect(backups(planNotifications({ ...base, nowMinutes: 10 * 60, backupDueOn: '2026-12-01' }))[0]?.date).toBe('2026-12-26');
  });

  it('waits when the due day is beyond the plan, or nothing is due', () => {
    expect(backups(planNotifications({ ...base, nowMinutes: EARLY, backupDueOn: '2027-02-01' }))).toEqual([]);
    expect(backups(planNotifications({ ...base, nowMinutes: EARLY, backupDueOn: null }))).toEqual([]);
  });
});

describe('warranty heads-ups', () => {
  const base = { input: input([]), prefs, snoozed: {}, today: '2026-12-25', nowMinutes: EARLY };
  const warranty = {
    purchase: { purchasedOn: '2026-12-08', dealerName: null, dealerPhone: null, registered: false },
    coverages: [{ id: 'c1', rigId: 'r', kind: 'base' as const, title: 'Base warranty', provider: null, startsOn: '2026-01-30', endsOn: '2027-01-30' }],
    issues: [
      {
        id: 'i1',
        rigId: 'r',
        warrantyId: 'c1',
        title: 'Slide leak',
        note: null,
        foundOn: '2026-12-20',
        reportedOn: null,
        claimNumber: null,
        status: 'found' as const,
        resolvedOn: null,
        photos: [],
      },
    ],
  };
  const ids = () =>
    planNotifications({ ...base, warranty })
      .filter((n) => n.category === 'warranty')
      .map((n) => [n.id, n.date]);

  it('warns a week before the registration deadline and on the day', () => {
    expect(ids()).toContainEqual(['warranty-register-7-2027-01-07', '2026-12-31']);
    expect(ids()).toContainEqual(['warranty-register-0-2027-01-07', '2027-01-07']);
  });

  it('nudges to report a found issue six days before its 20-day mark', () => {
    expect(ids()).toContainEqual(['warranty-report-6-i1', '2027-01-03']);
    // The day itself (Jan 9) is past the 14-day plan.
    expect(ids().some(([id]) => id === 'warranty-report-0-i1')).toBe(false);
  });

  it('gives 30 days notice before coverage ends', () => {
    expect(ids()).toContainEqual(['warranty-ending-c1-2027-01-30', '2026-12-31']);
  });

  it('stops once registered and reported', () => {
    const done = {
      ...warranty,
      purchase: { ...warranty.purchase, registered: true },
      issues: warranty.issues.map((i) => ({ ...i, status: 'reported' as const })),
    };
    const left = planNotifications({ ...base, warranty: done }).filter((n) => n.category === 'warranty');
    expect(left.map((n) => n.id)).toEqual(['warranty-ending-c1-2027-01-30']);
  });
});

describe('renewal reminders', () => {
  const base = { input: input([]), prefs, snoozed: {}, today: '2026-12-25', nowMinutes: EARLY };
  const doc = {
    id: 'reg',
    rigId: 'r',
    kind: 'registration' as const,
    title: 'Registration',
    provider: null,
    number: null,
    phone: null,
    expiresOn: '2027-01-03',
    permanent: false,
    remindDays: 30,
    note: null,
    photos: [],
  };
  const renewals = (docs: (typeof doc)[]) =>
    planNotifications({ ...base, docs })
      .filter((n) => n.category === 'binder')
      .map((n) => [n.date, n.title]);

  it('reminds a week before and on the day (the 30-day mark has passed)', () => {
    expect(renewals([doc])).toEqual([
      ['2026-12-27', 'Registration expires in 7 days'],
      ['2027-01-03', 'Registration expires today'],
    ]);
  });

  it('never reminds for permanent plates', () => {
    expect(renewals([{ ...doc, permanent: true }])).toEqual([]);
  });
});

describe('storage and generator', () => {
  const base = { prefs, snoozed: {}, today: '2026-12-25', nowMinutes: EARLY };

  it('stops trip prompts while stored', () => {
    // Late spring: Fridays have trip prompts unless stored.
    const spring = { ...base, today: '2027-05-03' };
    const trips = (storage: { from: string; to: string | null }[]) =>
      planNotifications({ ...spring, input: { ...input([], [], '2027-05-03'), storage } }).filter((n) => n.category === 'trip').length;
    expect(trips([])).toBeGreaterThan(0);
    expect(trips([{ from: '2027-04-01', to: null }])).toBe(0);
  });

  it('reminds for the monthly run and a time-based oil change', () => {
    const generator = {
      id: 'g',
      rigId: 'r',
      kind: 'onboard' as const,
      hours: 100,
      hoursUpdatedOn: '2026-12-01',
      oilEveryHours: 150,
      oilEveryMonths: 12,
      lastOilHours: 60,
      lastOilOn: '2025-12-30',
      exerciseMonthly: true,
      lastExerciseOn: '2025-12-28',
    };
    const g = planNotifications({ ...base, input: input([]), generator }).filter((n) => n.category === 'generator');
    expect(g.map((n) => [n.id, n.date])).toEqual([
      ['generator-oil-2026-12-30', '2026-12-30'],
      ['generator-run-2026-01-27', '2026-12-25'],
    ]);
  });
});
