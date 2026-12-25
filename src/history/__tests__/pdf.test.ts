import type { LogEntry } from '@/db/repo';
import { serviceHistoryHtml } from '../pdf';

const rig = { id: 'r', name: 'My <Trailer>', type: 'travel_trailer' as const, modelYear: 2021, miles: 18_420, milesUpdatedOn: '2026-12-25' };
const log = (id: string, doneOn: string, title: string, over: Partial<LogEntry> = {}): LogEntry => ({
  id,
  templateId: null,
  title,
  doneOn,
  miles: null,
  costCents: null,
  note: null,
  photo: null,
  ...over,
});

describe('serviceHistoryHtml', () => {
  it('lists every entry oldest first with miles, cost and note, plus the total', () => {
    const html = serviceHistoryHtml(
      rig,
      [
        log('b', '2026-12-03', 'Water heater flush', { costCents: 13000, miles: 18_400, note: 'New anode' }),
        log('a', '2026-08-16', 'A/C filter', { costCents: 3500 }),
      ],
      '2026-12-25',
    );
    expect(html.indexOf('August 16, 2026')).toBeLessThan(html.indexOf('December 3, 2026'));
    expect(html).toContain('$130');
    expect(html).toContain('18,400');
    expect(html).toContain('New anode');
    expect(html).toContain('2 jobs logged · $165 spent');
    expect(html).toContain('Travel trailer · 2021 · 18,420 miles');
    expect(html).toContain('follow your owner’s manual');
  });

  it('escapes owner-typed text', () => {
    const html = serviceHistoryHtml(rig, [log('x', '2026-12-01', 'Roof', { note: '<script>alert(1)</script>' })], '2026-12-25');
    expect(html).toContain('My &lt;Trailer&gt;');
    expect(html).not.toContain('<script>');
  });

  it('says so when nothing is logged', () => {
    expect(serviceHistoryHtml(rig, [], '2026-12-25')).toContain('No jobs logged yet.');
  });
});
