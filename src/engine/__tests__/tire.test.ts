import { parseTireDateCode, tireAge } from '../tire';

const TODAY = '2026-12-25';

describe('parseTireDateCode', () => {
  it('reads the last four digits of a full sidewall code', () => {
    expect(parseTireDateCode('DOT 4B9L 1223', TODAY)).toEqual({
      ok: true,
      code: '1223',
      week: 12,
      year: 2023,
      date: '2023-03-20',
    });
  });

  it('accepts a BIS prefix, no prefix, lowercase and run-together OCR text', () => {
    for (const raw of ['BIS 4B9L 1223', '4B9L 1223', '1223', 'dot 4b9l 1223', 'DOT4B9L1223', 'DOT-4B9L-1223.']) {
      expect(parseTireDateCode(raw, TODAY)).toMatchObject({ ok: true, week: 12, year: 2023 });
    }
  });

  it('finds a single date group before trailing words', () => {
    expect(parseTireDateCode('DOT 4B9L 1223 MADE IN USA', TODAY)).toMatchObject({ ok: true, code: '1223' });
  });

  it('ignores three-digit pre-2000 codes', () => {
    expect(parseTireDateCode('DOT 4B9L 129', TODAY)).toEqual({ ok: false, error: 'pre_2000' });
  });

  it('rejects weeks outside 01-53', () => {
    expect(parseTireDateCode('0023', TODAY)).toEqual({ ok: false, error: 'bad_week' });
    expect(parseTireDateCode('5423', TODAY)).toEqual({ ok: false, error: 'bad_week' });
  });

  it('accepts week 53 only in 53-week years', () => {
    expect(parseTireDateCode('5320', TODAY)).toMatchObject({ ok: true, date: '2020-12-28' });
    expect(parseTireDateCode('5321', TODAY)).toEqual({ ok: false, error: 'bad_week' });
  });

  it('rejects future dates', () => {
    expect(parseTireDateCode('0127', TODAY)).toEqual({ ok: false, error: 'future' });
    expect(parseTireDateCode('5226', TODAY)).toMatchObject({ ok: true, date: '2026-12-21' });
    expect(parseTireDateCode('5326', TODAY)).toEqual({ ok: false, error: 'future' });
  });

  it('rejects codes older than 20 years', () => {
    expect(parseTireDateCode('0105', TODAY)).toEqual({ ok: false, error: 'too_old' });
    expect(parseTireDateCode('0207', TODAY)).toMatchObject({ ok: true, year: 2007 });
  });

  it('never guesses between candidates', () => {
    expect(parseTireDateCode('12235', TODAY)).toEqual({ ok: false, error: 'ambiguous' });
    expect(parseTireDateCode('1223 4511 USA', TODAY)).toEqual({ ok: false, error: 'ambiguous' });
    expect(parseTireDateCode('', TODAY)).toEqual({ ok: false, error: 'not_found' });
    expect(parseTireDateCode('DOT ABCD', TODAY)).toEqual({ ok: false, error: 'not_found' });
  });
});

describe('tireAge', () => {
  it('matches the design: week 12 of 2023 is 3 years, 9 months old and looks good', () => {
    const age = tireAge('2023-03-20', TODAY);
    expect(age).toMatchObject({ years: 3, months: 9, stage: 'good', isEstimate: false });
    expect(age.inspectFrom).toBe('2028-03-20');
    expect(age.replaceBy).toBe('2030-03-20');
    expect(age.lifeFraction).toBeCloseTo(45 / 84);
  });

  it('starts yearly checks at year 5', () => {
    expect(tireAge('2021-12-20', TODAY).stage).toBe('inspect');
    expect(tireAge('2021-12-26', TODAY).stage).toBe('good');
  });

  it('flags replacement by year 7', () => {
    const age = tireAge('2019-06-03', TODAY);
    expect(age.stage).toBe('replace');
    expect(age.lifeFraction).toBe(1);
  });

  it('labels the "installed on" fallback as an estimate', () => {
    expect(tireAge('2024-05-01', TODAY, true).isEstimate).toBe(true);
  });
});
