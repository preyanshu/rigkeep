import { evaluateRig } from '@/engine/evaluate';
import { templatesById } from '@/engine/seeds';
import type { TaskInstance } from '@/engine/types';
import { cadence, dueLine, dueTag, formatMiles, formatMoney, longDate, planTag, relativeDay, sheetLine } from '@/format';
import { strings } from '@/strings';

const TODAY = '2026-12-25';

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

const evaluate = (instances: TaskInstance[], miles = 18_420) =>
  evaluateRig({
    rig: { id: 'r', name: 'My Travel Trailer', type: 'travel_trailer', modelYear: 2021, miles, milesUpdatedOn: TODAY },
    components: [],
    instances,
    templates: templatesById,
    today: TODAY,
  });

const task = (templateId: string, over: Partial<TaskInstance> = {}, miles?: number) => {
  const t = evaluate([instance(templateId, over)], miles).tasks[0];
  if (!t) throw new Error('no task');
  return t;
};

describe('numbers and dates', () => {
  it('formats miles and money without Intl', () => {
    expect(formatMiles(18420)).toBe('18,420');
    expect(formatMiles(950)).toBe('950');
    expect(formatMoney(13000)).toBe('$130');
    expect(formatMoney(1250)).toBe('$12.50');
  });

  it('labels relative days and long dates', () => {
    expect(relativeDay(TODAY, TODAY)).toBe('Today, Dec 25');
    expect(relativeDay('2026-12-24', TODAY)).toBe('Yesterday, Dec 24');
    expect(relativeDay('2026-12-20', TODAY)).toBe('Dec 20');
    expect(longDate('2027-06-25', TODAY)).toBe('June 25');
    expect(longDate('2028-06-25', TODAY)).toBe('June 25, 2028');
  });
});

describe('due labels match the designs', () => {
  it('Home card: "12 days late. Last done in June."', () => {
    const t = task('roof_inspection', { lastDoneOn: '2026-06-13' });
    expect(dueLine(t)).toEqual({ lead: '12 days late.', rest: ' Last done in June.' });
    expect(dueTag(t)).toBe('12 days late');
    expect(sheetLine(t)).toBe('Critical, 12 days late');
  });

  it('Coming up tags: days, weeks, then a date', () => {
    expect(dueTag(task('battery_test', { dueAnchorOn: '2027-01-03' }))).toBe('9 days');
    expect(dueTag(task('propane_leak_check', { lastDoneOn: '2026-10-15' }))).toBe('3 weeks');
    expect(dueTag(task('brake_inspection', { lastDoneOn: '2026-10-09' }))).toBe('Apr 9');
    expect(dueTag(task('roof_inspection', { dueAnchorOn: TODAY }))).toBe('Due now');
    expect(dueTag(task('roof_inspection', { lastDoneOn: '2026-06-26' }))).toBe('Tomorrow');
  });

  it('mileage-only tags', () => {
    const lug = task('lug_nut_retorque', { eventAnchorMiles: 18_400 }, 18_405);
    expect(dueTag(lug)).toBe('In 5 mi');
    expect(dueTag(task('lug_nut_retorque', { eventAnchorMiles: 18_400 }, 18_430))).toBe('20 mi over');
  });

  it('Plan tags: Due now, This month, Next month, then the month', () => {
    expect(planTag(task('roof_inspection', { dueAnchorOn: TODAY }), TODAY)).toBe('Due now');
    expect(planTag(task('battery_test', { dueAnchorOn: '2026-12-30' }), TODAY)).toBe('This month');
    expect(planTag(task('propane_leak_check', { dueAnchorOn: '2027-01-24' }), TODAY)).toBe('Next month');
    expect(planTag(task('hitch_lube', { dueAnchorOn: '2027-03-25' }), TODAY)).toBe('March');
  });
});

describe('jobs waiting for a date', () => {
  it('say "Add date" everywhere instead of "Due now"', () => {
    const t = task('lp_detector_replace');
    expect(dueTag(t)).toBe('Add date');
    expect(planTag(t, TODAY)).toBe('Add date');
    expect(dueLine(t)).toEqual({ lead: null, rest: 'Add its date to schedule this.' });
    expect(sheetLine(t)).toBe('Critical, add date');
  });
});

describe('cadence', () => {
  it('reads like the designs', () => {
    expect(cadence(templatesById.get('roof_inspection')!, instance('roof_inspection'))).toBe('Every 6 months');
    expect(cadence(templatesById.get('propane_leak_check')!, instance('propane_leak_check'))).toBe('Each season');
    expect(cadence(templatesById.get('battery_test')!, instance('battery_test'))).toBe('Once a year');
    expect(cadence(templatesById.get('roof_reseal')!, instance('roof_reseal'))).toBe('Every 2 years');
    expect(cadence(templatesById.get('wheel_bearings')!, instance('wheel_bearings'))).toBe('Every 12,000 mi or 12 months');
    expect(cadence(templatesById.get('tire_age')!, instance('tire_age'))).toBe('Yearly from year 5');
  });
});

describe('reminder preview text', () => {
  it('joins job names like the design', () => {
    expect(strings.reminders.weekBody(['Roof seal inspection', 'Battery load test'])).toBe(
      'Roof seal inspection and battery load test.',
    );
    expect(strings.reminders.weekTitle(2)).toBe('2 jobs due this week');
    expect(strings.reminders.weekBody(['Roof seal inspection', 'Battery load test', 'A/C filter'])).toBe(
      'Roof seal inspection, battery load test and A/C filter.',
    );
  });
});
