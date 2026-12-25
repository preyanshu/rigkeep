import { evaluateRig } from '@/engine/evaluate';
import { templatesById } from '@/engine/seeds';
import type { Component, TaskInstance } from '@/engine/types';
import { needsAttention, partRow, PARTS, partsFor, partTag } from '../parts';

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

const evaluate = (instances: TaskInstance[], components: Component[] = []) =>
  evaluateRig({
    rig: { id: 'r', name: 'My Travel Trailer', type: 'travel_trailer', modelYear: 2021, miles: 18_420, milesUpdatedOn: TODAY },
    components,
    instances,
    templates: templatesById,
    today: TODAY,
  }).tasks;

const spec = (kind: string) => {
  const p = PARTS.find((x) => x.kind === kind);
  if (!p) throw new Error(kind);
  return p;
};

describe('parts list rows', () => {
  it('matches the design for propane tanks: "2 propane tanks, 2019" / "Replace in 2029, default"', () => {
    const tanks: Component = { kind: 'propane_tanks', state: 'yes', count: 2, date: '2019-05-01' };
    const tasks = evaluate([instance('propane_tank_replace')], [tanks]);
    expect(partRow(spec('propane_tanks'), tanks, tasks)).toEqual({
      title: '2 propane tanks, 2019',
      subtitle: 'Replace in 2029, default',
    });
  });

  it('shows the interval and whether it was edited', () => {
    const brakes: Component = { kind: 'electric_brakes', state: 'yes' };
    expect(partRow(spec('electric_brakes'), brakes, evaluate([instance('brake_inspection')], [brakes])).subtitle).toBe(
      'Every 6 months, default',
    );
    const heater: Component = { kind: 'water_heater', state: 'yes' };
    expect(
      partRow(spec('water_heater'), heater, evaluate([instance('water_heater_flush', { overrideMonths: 18 })], [heater])).subtitle,
    ).toBe('Every 18 months, edited');
  });

  it('says when a part is not set or not on the rig, or needs a date', () => {
    expect(partRow(spec('slide_outs'), undefined, []).subtitle).toBe('Not set yet');
    expect(partRow(spec('slide_outs'), { kind: 'slide_outs', state: 'no' }, []).subtitle).toBe('Not on this rig');
    expect(partRow(spec('lp_detector'), { kind: 'lp_detector', state: 'yes' }, []).subtitle).toBe('Add date');
    expect(partRow(spec('smoke_co_alarm'), { kind: 'smoke_co_alarm', state: 'yes', date: '2031-04-01' }, []).subtitle).toBe(
      'Expires April 2031',
    );
  });

  it('shows the king pin hitch only for fifth wheels', () => {
    expect(partsFor('travel_trailer').map((p) => p.kind)).not.toContain('king_pin_hitch');
    expect(partsFor('fifth_wheel').map((p) => p.kind)).toContain('king_pin_hitch');
  });
});

describe('needs attention', () => {
  it('lists late and soon jobs from any system plus the one waiting date, nothing on track', () => {
    const queue = evaluateRig({
      rig: { id: 'r', name: 'My Travel Trailer', type: 'travel_trailer', modelYear: 2021, miles: 18_420, milesUpdatedOn: TODAY },
      components: [],
      instances: [
        instance('brake_inspection', { lastDoneOn: '2026-06-13' }), // late
        instance('roof_inspection', { dueAnchorOn: '2027-01-03' }), // 9 days
        instance('hitch_lube', { dueAnchorOn: '2027-03-25' }), // far off
        instance('lp_detector_replace'), // waiting for a date
        instance('propane_tank_replace'), // waiting too, but asked later
      ],
      templates: templatesById,
      today: TODAY,
    }).queue;
    expect(needsAttention(queue).map((t) => t.template.id)).toEqual([
      'brake_inspection',
      'roof_inspection',
      'propane_tank_replace',
    ]);
  });
});

describe('part tile tags', () => {
  it('only appear when the part needs attention or was edited', () => {
    expect(partTag(spec('slide_outs'), undefined, [])).toEqual({ label: 'Not set', tone: 'neutral' });
    expect(partTag(spec('slide_outs'), { kind: 'slide_outs', state: 'no' }, [])).toBeNull();
    expect(partTag(spec('lp_detector'), { kind: 'lp_detector', state: 'yes' }, [])).toEqual({ label: 'Add date', tone: 'seasonal' });
    const heater: Component = { kind: 'water_heater', state: 'yes' };
    expect(partTag(spec('water_heater'), heater, evaluate([instance('water_heater_flush')], [heater]))).toBeNull();
    expect(
      partTag(spec('water_heater'), heater, evaluate([instance('water_heater_flush', { overrideMonths: 18 })], [heater])),
    ).toEqual({ label: 'Edited', tone: 'seasonal' });
  });
});
