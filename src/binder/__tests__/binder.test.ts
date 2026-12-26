import { checkVin, docStatus, nextRenewal, nhtsaRecallUrl, renewalReminderDays, renewalsDue, type Doc } from '../binder';

const doc = (over: Partial<Doc> = {}): Doc => ({
  id: 'd',
  rigId: 'r',
  kind: 'registration',
  title: 'Registration',
  provider: null,
  number: null,
  phone: null,
  expiresOn: '2027-03-01',
  permanent: false,
  remindDays: 30,
  note: null,
  photos: [],
  ...over,
});

describe('docStatus', () => {
  it('is ok, then soon inside its reminder window, then expired', () => {
    expect(docStatus(doc(), '2026-12-27')).toEqual({ state: 'ok', daysLeft: 64 });
    expect(docStatus(doc(), '2027-02-01')).toEqual({ state: 'soon', daysLeft: 28 });
    expect(docStatus(doc(), '2027-03-02')).toEqual({ state: 'expired', daysLeft: -1 });
  });

  it('never expires when permanent or undated', () => {
    expect(docStatus(doc({ permanent: true }), '2030-01-01').state).toBe('permanent');
    expect(docStatus(doc({ expiresOn: null }), '2030-01-01').state).toBe('none');
  });
});

describe('renewals', () => {
  const docs = [
    doc({ id: 'reg', expiresOn: '2027-01-20' }),
    doc({ id: 'ins', kind: 'insurance', expiresOn: '2026-12-20' }),
    doc({ id: 'road', kind: 'roadside', expiresOn: '2027-09-01' }),
    doc({ id: 'perm', permanent: true, expiresOn: null }),
  ];

  it('lists lapsed and soon papers, most urgent first', () => {
    expect(renewalsDue(docs, '2026-12-27').map((d) => [d.id, d.daysLeft, d.expired])).toEqual([
      ['ins', -7, true],
      ['reg', 24, false],
    ]);
  });

  it('names the next paper to expire', () => {
    expect(nextRenewal(docs, '2026-12-27')?.id).toBe('reg');
    expect(nextRenewal([docs[1] as Doc], '2026-12-27')?.id).toBe('ins');
    expect(nextRenewal([docs[3] as Doc], '2026-12-27')).toBeNull();
  });

  it('reminds at its lead time, a week before and on the day', () => {
    expect(renewalReminderDays(doc())).toEqual(['2027-01-30', '2027-02-22', '2027-03-01']);
    expect(renewalReminderDays(doc({ remindDays: 7 }))).toEqual(['2027-02-22', '2027-03-01']);
    expect(renewalReminderDays(doc({ permanent: true }))).toEqual([]);
  });
});

describe('checkVin', () => {
  it('accepts a valid VIN and verifies its check digit', () => {
    expect(checkVin('1m8gdm9a-xkp042788')).toEqual({ ok: true, vin: '1M8GDM9AXKP042788', checkDigitOk: true });
  });

  it('flags a likely typo through the check digit', () => {
    const r = checkVin('1M8GDM9A1KP042788');
    expect(r.ok && r.checkDigitOk).toBe(false);
  });

  it('rejects wrong lengths and the letters I, O and Q', () => {
    expect(checkVin('1M8GDM9AXKP04278')).toEqual({ ok: false, error: 'length' });
    expect(checkVin('1M8GDM9AXKP04278O')).toEqual({ ok: false, error: 'letters' });
  });

  it('builds the NHTSA lookup link', () => {
    expect(nhtsaRecallUrl('1m8gdm9axkp042788')).toBe('https://www.nhtsa.gov/recalls?vin=1M8GDM9AXKP042788');
  });
});
