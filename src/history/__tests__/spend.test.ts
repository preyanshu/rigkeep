import type { LogEntry } from '@/db/repo';
import { categoriesIn, monthlySpend, windowStart } from '../spend';

const TODAY = '2026-12-25';
const log = (doneOn: string, costCents: number | null, templateId = 'roof_inspection'): LogEntry => ({
  id: `${doneOn}-${templateId}`,
  templateId,
  title: 'x',
  doneOn,
  miles: null,
  costCents,
  note: null,
  photo: null,
});

describe('monthlySpend', () => {
  it('matches the design: $513 across 4 jobs since July', () => {
    const r = monthlySpend(
      [
        log('2026-12-03', 13000, 'water_heater_flush'),
        log('2026-11-12', 3800, 'winterize'),
        log('2026-10-09', 31000, 'brake_inspection'),
        log('2026-08-16', 3500, 'ac_filter'),
      ],
      TODAY,
    );
    expect(windowStart(TODAY)).toBe('2026-07-01');
    expect(r.total).toBe(51300);
    expect(r.count).toBe(4);
    expect(r.bars.map((b) => [b.month, b.cents])).toEqual([
      [7, 0],
      [8, 3500],
      [9, 0],
      [10, 31000],
      [11, 3800],
      [12, 13000],
    ]);
  });

  it('counts jobs without a cost but leaves out ones before the window', () => {
    const r = monthlySpend([log('2026-12-01', null), log('2026-06-30', 9900)], TODAY);
    expect(r.count).toBe(1);
    expect(r.total).toBe(0);
  });

  it('spans a year boundary', () => {
    expect(monthlySpend([], '2027-02-10').bars.map((b) => b.key)).toEqual([
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
  });
});

describe('categoriesIn', () => {
  it('offers only categories that were logged, in a stable order', () => {
    expect(categoriesIn([log('2026-12-01', null, 'winterize'), log('2026-11-01', null, 'tire_pressure')])).toEqual([
      'tires',
      'water',
    ]);
  });
});
