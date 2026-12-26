import { warrantyIssuesHtml } from '../pdf';
import type { Coverage, Issue } from '../warranty';

const rig = { id: 'r', name: 'Bigfoot <TT>', type: 'travel_trailer' as const, modelYear: 2026, miles: 0, milesUpdatedOn: '2026-12-01' };
const coverage: Coverage = { id: 'c1', rigId: 'r', kind: 'base', title: 'Base warranty', provider: 'Grand Design', startsOn: '2026-03-01', endsOn: '2027-03-01' };
const issue = (over: Partial<Issue>): Issue => ({
  id: 'i',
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

const html = warrantyIssuesHtml({
  rig,
  purchase: { purchasedOn: '2026-03-01', dealerName: 'Camping World', dealerPhone: null, registered: true },
  coverages: [coverage],
  issues: [
    issue({ id: 'a', photos: ['log-photos/a.jpg', 'log-photos/b.jpg'], note: 'Drips at the <seal>' }),
    issue({ id: 'b', title: 'Step bent', status: 'reported', reportedOn: '2026-12-12', claimNumber: 'RO-77' }),
    issue({ id: 'c', title: 'Fixed thing', status: 'fixed', resolvedOn: '2026-11-01' }),
  ],
  photos: { 'log-photos/a.jpg': 'data:image/jpeg;base64,QUJD', 'log-photos/b.jpg': 'javascript:alert(1)' },
  today: '2026-12-26',
});

describe('warrantyIssuesHtml', () => {
  it('lists the rig, purchase, dealer and coverage', () => {
    expect(html).toContain('Bigfoot &lt;TT&gt;');
    expect(html).toContain('Purchased March 1, 2026');
    expect(html).toContain('Dealer: Camping World');
    expect(html).toContain('Grand Design');
  });

  it('numbers open issues with their dates, claim and status', () => {
    expect(html).toContain('1. Slide leak');
    expect(html).toContain('2. Step bent');
    expect(html).toContain('RO-77');
    expect(html).toContain('Drips at the &lt;seal&gt;');
  });

  it('embeds only real image data and keeps closed issues in their own table', () => {
    expect(html).toContain('<img src="data:image/jpeg;base64,QUJD" />');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('Closed issues');
    expect(html).not.toContain('3. Fixed thing');
  });
});
