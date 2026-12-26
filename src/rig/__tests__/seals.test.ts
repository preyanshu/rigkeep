import { areasNeedingWork, sealAreasFor, sealRecord, sealSummary, type SealCheck } from '../seals';

const check = (checkedOn: string, over: Partial<SealCheck> = {}): SealCheck => ({
  id: checkedOn,
  rigId: 'r',
  logId: null,
  checkedOn,
  areas: [
    { area: 'roof', state: 'ok', photo: 'log-photos/a.jpg' },
    { area: 'front_cap', state: 'fix', photo: 'log-photos/b.jpg' },
    { area: 'rear_cap', state: 'skipped', photo: null },
  ],
  note: null,
  ...over,
});

describe('sealAreasFor', () => {
  it('walks the roof first, adds slides and the pin box only where they exist', () => {
    expect(sealAreasFor('travel_trailer', false)).toEqual(['roof', 'front_cap', 'rear_cap', 'windows_vents', 'sides']);
    expect(sealAreasFor('fifth_wheel', true)).toEqual(['roof', 'front_cap', 'rear_cap', 'windows_vents', 'slides', 'sides', 'pin_box']);
  });
});

describe('sealSummary and areasNeedingWork', () => {
  it('counts ok, needs work and photos', () => {
    expect(sealSummary(check('2026-12-01'))).toEqual({ ok: 1, fix: 1, photos: 2 });
  });

  it('reads needs-work areas from the latest check only', () => {
    const latest = check('2026-12-20', { areas: [{ area: 'roof', state: 'fix', photo: null }] });
    expect(areasNeedingWork([check('2026-12-01'), latest]).map((a) => a.area)).toEqual(['roof']);
  });
});

describe('sealRecord', () => {
  it('is regular when no gap tops about 3 months', () => {
    const r = sealRecord([check('2026-04-01'), check('2026-07-01'), check('2026-10-01')], '2026-12-27');
    expect(r).toEqual({ lastOn: '2026-10-01', daysSince: 87, regular: true, longestGap: 92 });
  });

  it('is not regular after a long gap, including the time since the last check', () => {
    expect(sealRecord([check('2026-01-01'), check('2026-07-01')], '2026-08-01').regular).toBe(false);
    expect(sealRecord([check('2026-07-01')], '2026-12-27').regular).toBe(false);
  });

  it('is empty with no checks', () => {
    expect(sealRecord([], '2026-12-27')).toEqual({ lastOn: null, daysSince: null, regular: false, longestGap: 0 });
  });
});
