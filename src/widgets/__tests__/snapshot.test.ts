import { templatesById } from '@/engine/seeds';
import type { Component, TaskInstance } from '@/engine/types';
import { SETUP_PROPS, TIMELINE_DAYS, widgetSnapshot, widgetTimeline } from '../snapshot';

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

const input = (instances: TaskInstance[], components: Component[] = []) => ({
  rig: { id: 'r', name: 'My Travel Trailer', type: 'travel_trailer' as const, modelYear: 2021, miles: 0, milesUpdatedOn: '2026-12-25' },
  components,
  instances,
  templates: templatesById,
  today: '2026-12-25',
});

const design = input(
  [
    instance('roof_inspection', { lastDoneOn: '2026-06-13' }),
    instance('battery_test', { dueAnchorOn: '2027-01-03' }),
    instance('propane_leak_check', { lastDoneOn: '2026-10-15' }),
  ],
  [{ kind: 'tires', state: 'yes', date: '2023-03-20', dateCode: '1223' }],
);

describe('widgetSnapshot', () => {
  it('matches the design: next job and the three rows', () => {
    const p = widgetSnapshot(design, '2026-12-25');
    expect(p.state).toBe('ready');
    expect(p.next).toMatchObject({ title: 'Roof seal', line: '12 days late', late: true, symbol: 'house' });
    expect(p.upcoming.map((j) => [j.title, j.line])).toEqual([
      ['Roof seal', '12 days late'],
      ['Battery test', 'In 9 days'],
      ['Propane check', 'In 3 weeks'],
    ]);
    expect(p.overdueDays).toBe(12);
    expect(p.tireLine).toBe('3 yr 9 mo old');
  });

  it('builds the inline Lock Screen text', () => {
    const p = widgetSnapshot(design, '2026-12-25');
    expect(p.inline).toBe(`${p.health}% · Roof seal, 12 days late`);
  });

  it('deep-links each job to its Log sheet', () => {
    expect(widgetSnapshot(design, '2026-12-25').next?.url).toBe('rigkeep:///home?log=roof_inspection');
  });
});

describe('widgetTimeline', () => {
  it('pushes 14 daily entries so day rollovers work without the app', () => {
    const t = widgetTimeline(design, '2026-12-25');
    expect(t).toHaveLength(TIMELINE_DAYS);
    expect(t[0]?.date).toBe('2026-12-25');
    expect(t[13]?.date).toBe('2027-01-07');
    // A day later, the roof is a day later too.
    expect(t[1]?.props.next?.line).toBe('13 days late');
  });

  it('shows the setup state before a rig exists', () => {
    expect(widgetTimeline(null, '2026-12-25')).toEqual([{ date: '2026-12-25', props: SETUP_PROPS }]);
  });
});
