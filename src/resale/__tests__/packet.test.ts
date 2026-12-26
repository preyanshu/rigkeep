import { DEFAULT_OPTIONS, lastDoneByJob, packetPhotoPaths, resalePacketHtml, type PacketData } from '../packet';

const rig = { id: 'r', name: 'Bigfoot', type: 'travel_trailer' as const, modelYear: 2021, miles: 4200, milesUpdatedOn: '2026-12-01' };

const data = (over: Partial<PacketData> = {}): PacketData => ({
  rig,
  ids: { vin: '1M8GDM9AXKP042788', make: 'Grand Design', model: 'Imagine 2500RL', plate: 'TRL123' },
  purchase: { purchasedOn: '2021-04-10', dealerName: 'Camping World', dealerPhone: '555-0100', registered: true },
  health: 92.4,
  tripReady: true,
  logs: [
    { id: 'a', templateId: 'roof_inspection', title: 'Roof seal inspection', doneOn: '2026-06-01', miles: null, costCents: 0, note: 'Wife helped', photo: null },
    { id: 'b', templateId: 'roof_inspection', title: 'Roof seal inspection', doneOn: '2025-11-01', miles: null, costCents: null, note: null, photo: null },
    { id: 'c', templateId: 'wheel_bearings', title: 'Wheel bearings', doneOn: '2026-03-15', miles: 4000, costCents: 18000, note: null, photo: null },
  ],
  tires: [
    { label: 'Left', slot: { position: 'L1', date: '2024-01-01', dateCode: '0124', dateIsEstimate: false, inherited: false, age: { years: 2, months: 11, totalMonths: 35, stage: 'good', isEstimate: false, inspectFrom: '2029-01-01', replaceBy: '2031-01-01', lifeFraction: 0.4 } } },
  ],
  seals: [
    { id: 's', rigId: 'r', logId: null, checkedOn: '2026-12-01', note: null, areas: [{ area: 'roof', state: 'ok', photo: 'log-photos/roof.jpg' }] },
  ],
  appliances: [{ id: 'x', rigId: 'r', kind: 'fridge', brand: 'Dometic', model: 'DM2652', serial: 'SN-99', note: null, photos: [] }],
  coverages: [{ id: 'c1', rigId: 'r', kind: 'structural', title: 'Structural', provider: null, startsOn: '2021-04-10', endsOn: '2024-04-10' }],
  issues: [
    { id: 'i1', rigId: 'r', warrantyId: 'c1', title: 'Slide leak', note: null, foundOn: '2022-05-01', reportedOn: '2022-05-02', claimNumber: null, status: 'fixed', resolvedOn: '2022-06-01', photos: [] },
    { id: 'i2', rigId: 'r', warrantyId: null, title: 'Step squeak', note: null, foundOn: '2026-12-01', reportedOn: null, claimNumber: null, status: 'found', resolvedOn: null, photos: [] },
  ],
  generator: null,
  storage: [{ from: '2025-10-15', to: '2026-04-01' }],
  photos: { 'log-photos/roof.jpg': 'data:image/jpeg;base64,QUJD' },
  ...over,
});

describe('resalePacketHtml', () => {
  const html = resalePacketHtml(data(), DEFAULT_OPTIONS, '2026-12-27');

  it('opens with the rig’s IDs and today’s health', () => {
    expect(html).toContain('1M8GDM9AXKP042788');
    expect(html).toContain('Imagine 2500RL');
    expect(html).toContain('Owned since');
    expect(html).toContain('92%, Trip Ready');
  });

  it('never includes personal numbers, and leaves the plate and notes out by default', () => {
    expect(html).not.toContain('555-0100');
    expect(html).not.toContain('TRL123');
    expect(html).not.toContain('Wife helped');
  });

  it('shows key dates, tires, seals, serials, fixed warranty work and storage', () => {
    expect(html).toContain('June 1, 2026');
    expect(html).toContain('0124');
    expect(html).toContain('Checked about every 3 months');
    expect(html).toContain('SN-99');
    expect(html).toContain('Slide leak');
    expect(html).not.toContain('Step squeak');
    expect(html).toContain('Stored for 1 season');
    expect(html).toContain('$180');
  });

  it('embeds the latest seal photos only when asked', () => {
    expect(html).toContain('<img src="data:image/jpeg;base64,QUJD" />');
    expect(resalePacketHtml(data(), { ...DEFAULT_OPTIONS, photos: false }, '2026-12-27')).not.toContain('<img');
  });

  it('adds costs, notes, open issues and the plate only by choice', () => {
    const all = resalePacketHtml(data(), { costs: true, notes: true, photos: true, openIssues: true, plate: true }, '2026-12-27');
    expect(all).toContain('TRL123');
    expect(all).toContain('Wife helped');
    expect(all).toContain('Step squeak');
    const noCost = resalePacketHtml(data(), { ...DEFAULT_OPTIONS, costs: false }, '2026-12-27');
    expect(noCost).not.toContain('$180');
  });
});

describe('helpers', () => {
  it('finds the latest date per job', () => {
    expect(lastDoneByJob(data().logs).get('roof_inspection')).toBe('2026-06-01');
  });

  it('lists only the latest seal check’s photos, and none when photos are off', () => {
    expect(packetPhotoPaths(data().seals, DEFAULT_OPTIONS)).toEqual(['log-photos/roof.jpg']);
    expect(packetPhotoPaths(data().seals, { ...DEFAULT_OPTIONS, photos: false })).toEqual([]);
  });
});
