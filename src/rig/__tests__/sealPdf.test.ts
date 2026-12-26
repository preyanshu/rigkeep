import { sealRecordHtml } from '../sealPdf';
import type { SealCheck } from '../seals';

const rig = { id: 'r', name: 'Bigfoot', type: 'travel_trailer' as const, modelYear: 2026, miles: 0, milesUpdatedOn: '2026-12-01' };
const check = (checkedOn: string, note: string | null = null): SealCheck => ({
  id: checkedOn,
  rigId: 'r',
  logId: null,
  checkedOn,
  note,
  areas: [
    { area: 'roof', state: 'ok', photo: 'log-photos/a.jpg' },
    { area: 'front_cap', state: 'fix', photo: 'log-photos/b.jpg' },
  ],
});

const html = sealRecordHtml(rig, [check('2026-09-01'), check('2026-12-01', 'Resealed <vent>')], { 'log-photos/a.jpg': 'data:image/jpeg;base64,QUJD', 'log-photos/b.jpg': 'x' }, '2026-12-27');

describe('sealRecordHtml', () => {
  it('lists checks newest first with each area and its verdict', () => {
    expect(html.indexOf('December 1, 2026')).toBeLessThan(html.indexOf('September 1, 2026'));
    expect(html).toContain('Front cap');
    expect(html).toContain('Needs work');
    expect(html).toContain('2 checks');
    expect(html).toContain('Resealed &lt;vent&gt;');
  });

  it('embeds only real image data', () => {
    expect(html).toContain('<img src="data:image/jpeg;base64,QUJD" />');
    expect(html.match(/<img /g)).toHaveLength(2);
  });
});
