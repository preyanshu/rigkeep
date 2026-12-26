import type { Component } from '@/engine/types';
import { oldestRoadTire, positionsFor, rowsAfterChange, rowsAllSame, tiresComponent, tireSlots } from '../tires';

const today = '2026-12-27';
const fallback: Component = { kind: 'tires', state: 'yes', date: '2023-03-20', dateCode: '1223', dateIsEstimate: false };

describe('positionsFor', () => {
  it('lists road tires by axle, then the spare', () => {
    expect(positionsFor({ axles: 2, spare: true })).toEqual(['L1', 'R1', 'L2', 'R2', 'spare']);
    expect(positionsFor({ axles: 1, spare: false })).toEqual(['L1', 'R1']);
    expect(positionsFor({ axles: 3, spare: false })).toHaveLength(6);
  });
});

describe('tireSlots', () => {
  it('gives every tire the setup date until one gets its own', () => {
    const slots = tireSlots({ axles: 2, spare: true }, [], fallback, today);
    expect(slots.every((s) => s.inherited && s.date === '2023-03-20' && s.dateCode === '1223')).toBe(true);
    expect(slots[0]?.age?.years).toBe(3);
  });

  it('uses a tire’s own date once set', () => {
    const slots = tireSlots(
      { axles: 2, spare: true },
      [{ position: 'R2', date: '2026-06-01', dateCode: '2226', dateIsEstimate: false }],
      fallback,
      today,
    );
    const r2 = slots.find((s) => s.position === 'R2');
    expect(r2).toMatchObject({ inherited: false, date: '2026-06-01', dateCode: '2226' });
  });

  it('has no dates when the setup tire date is unknown', () => {
    const slots = tireSlots({ axles: 1, spare: false }, [], { kind: 'tires', state: 'unknown' }, today);
    expect(slots.map((s) => s.date)).toEqual([null, null]);
  });
});

describe('oldest road tire', () => {
  const rows = [
    { position: 'L1' as const, date: '2025-01-06', dateCode: '0225', dateIsEstimate: false },
    { position: 'R1' as const, date: '2024-05-06', dateCode: '1924', dateIsEstimate: false },
    { position: 'spare' as const, date: '2016-01-04', dateCode: '0116', dateIsEstimate: false },
  ];
  const slots = tireSlots({ axles: 1, spare: true }, rows, fallback, today);

  it('ignores the spare', () => {
    expect(oldestRoadTire(slots)?.position).toBe('R1');
  });

  it('becomes the rig’s tire part', () => {
    expect(tiresComponent(slots)).toEqual({ kind: 'tires', state: 'yes', date: '2024-05-06', dateIsEstimate: false, dateCode: '1924' });
  });
});

describe('saving changes', () => {
  it('writes down inherited dates so replacing one tire leaves the others as they were', () => {
    const slots = tireSlots({ axles: 1, spare: true }, [], fallback, today);
    const rows = rowsAfterChange(slots, { position: 'L1', date: '2026-10-05', dateCode: '4126', dateIsEstimate: false });
    expect(rows).toEqual([
      { position: 'L1', date: '2026-10-05', dateCode: '4126', dateIsEstimate: false },
      { position: 'R1', date: '2023-03-20', dateCode: '1223', dateIsEstimate: false },
      { position: 'spare', date: '2023-03-20', dateCode: '1223', dateIsEstimate: false },
    ]);
  });

  it('sets every tire at once', () => {
    const rows = rowsAllSame({ axles: 1, spare: false }, { date: '2026-10-05', dateCode: '4126', dateIsEstimate: false });
    expect(rows.map((r) => r.position)).toEqual(['L1', 'R1']);
  });
});
