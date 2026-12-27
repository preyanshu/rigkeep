import {
  coverageStatus,
  coveredUntil,
  endsOnFor,
  foundWhileCovered,
  registerBy,
  reportBy,
  sortIssues,
  warrantyAlerts,
  type Coverage,
  type Issue,
  type Purchase,
} from '../warranty';

const coverage = (over: Partial<Coverage> = {}): Coverage => ({
  id: 'c1',
  rigId: 'r',
  kind: 'base',
  title: 'Base warranty',
  provider: null,
  startsOn: '2026-03-01',
  endsOn: '2027-03-01',
  ...over,
});

const issue = (over: Partial<Issue> = {}): Issue => ({
  id: 'i1',
  rigId: 'r',
  warrantyId: 'c1',
  title: 'Slide leak',
  note: null,
  foundOn: '2026-12-10',
  reportedOn: null,
  claimNumber: null,
  status: 'found',
  resolvedOn: null,
  photos: [],
  ...over,
});

const purchase = (over: Partial<Purchase> = {}): Purchase => ({
  purchasedOn: '2026-12-01',
  dealerName: null,
  dealerPhone: null,
  registered: false,
  ...over,
});

describe('coverageStatus', () => {
  it('is active with time left and the share used', () => {
    const s = coverageStatus(coverage(), '2026-09-01');
    expect(s.state).toBe('active');
    expect(s.daysLeft).toBe(181);
    expect(s.used).toBeCloseTo(184 / 365, 3);
  });

  it('is ending in its last 60 days, ended after, upcoming before it starts', () => {
    expect(coverageStatus(coverage(), '2027-01-01').state).toBe('ending');
    expect(coverageStatus(coverage(), '2027-03-01').state).toBe('ending');
    expect(coverageStatus(coverage(), '2027-03-02')).toEqual({ state: 'ended', daysLeft: -1, used: 1 });
    expect(coverageStatus(coverage(), '2026-02-01')).toMatchObject({ state: 'upcoming', used: 0 });
  });

  it('builds end dates from a length in months', () => {
    expect(endsOnFor('2026-03-01', 36)).toBe('2029-03-01');
    expect(endsOnFor('2026-08-31', 6)).toBe('2027-02-28');
  });
});

describe('registration and reporting deadlines', () => {
  it('asks for registration within 30 days of purchase until marked registered', () => {
    expect(registerBy(purchase())).toBe('2026-12-31');
    expect(registerBy(purchase({ registered: true }))).toBeNull();
    expect(registerBy(purchase({ purchasedOn: null }))).toBeNull();
  });

  it('asks for a found issue to be reported within 20 days', () => {
    expect(reportBy(issue())).toBe('2026-12-30');
    expect(reportBy(issue({ status: 'reported' }))).toBeNull();
    expect(reportBy(issue({ status: 'fixed' }))).toBeNull();
  });

  it('knows whether an issue was found while its coverage was in force', () => {
    expect(foundWhileCovered(issue(), [coverage()])).toBe(true);
    expect(foundWhileCovered(issue({ foundOn: '2027-03-02' }), [coverage()])).toBe(false);
    expect(foundWhileCovered(issue({ warrantyId: null }), [coverage()])).toBeNull();
  });
});

describe('warrantyAlerts', () => {
  it('lists what needs doing, most urgent first', () => {
    const alerts = warrantyAlerts(
      {
        purchase: purchase(),
        coverages: [coverage({ endsOn: '2027-01-20' }), coverage({ id: 'c2', endsOn: '2029-01-01' })],
        issues: [issue(), issue({ id: 'i2', status: 'reported' })],
      },
      '2026-12-26',
    );
    expect(alerts.map((a) => [a.kind, a.daysLeft])).toEqual([
      ['report', 4],
      ['register', 5],
      ['ending', 25],
    ]);
  });

  it('drops a registration deadline that passed long ago', () => {
    expect(warrantyAlerts({ purchase: purchase({ purchasedOn: '2025-01-01' }), coverages: [], issues: [] }, '2026-12-26')).toEqual([]);
  });
});

describe('sortIssues and coveredUntil', () => {
  it('puts open issues first, oldest first, then closed ones newest first', () => {
    const sorted = sortIssues([
      issue({ id: 'closedOld', status: 'fixed', resolvedOn: '2026-05-01' }),
      issue({ id: 'openNew', foundOn: '2026-12-20' }),
      issue({ id: 'closedNew', status: 'denied', resolvedOn: '2026-11-01' }),
      issue({ id: 'openOld', foundOn: '2026-12-01', status: 'reported' }),
    ]);
    expect(sorted.map((i) => i.id)).toEqual(['openOld', 'openNew', 'closedNew', 'closedOld']);
  });

  it('gives the latest end date still in force', () => {
    expect(coveredUntil([coverage(), coverage({ id: 'c2', endsOn: '2029-03-01' })], '2026-12-26')).toBe('2029-03-01');
    expect(coveredUntil([coverage({ endsOn: '2026-01-01' })], '2026-12-26')).toBeNull();
  });
});
