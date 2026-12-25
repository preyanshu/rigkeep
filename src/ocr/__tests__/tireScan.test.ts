import { ConsecutiveReads, ocrAvailable, pickTireCode } from '../tireScan';

const TODAY = '2026-12-25';

describe('pickTireCode', () => {
  it('reads the date code from recognized sidewall lines', () => {
    expect(pickTireCode(['GOODYEAR', 'ENDURANCE', 'DOT 4B9L 1223'], TODAY)).toMatchObject({ code: '1223', week: 12, year: 2023 });
  });

  it('returns nothing when two lines disagree, instead of guessing', () => {
    expect(pickTireCode(['DOT 4B9L 1223', 'DOT 4B9L 1823'], TODAY)).toBeNull();
  });

  it('accepts the same code read twice in one frame', () => {
    expect(pickTireCode(['1223', 'DOT 4B9L 1223'], TODAY)).toMatchObject({ code: '1223' });
  });

  it('ignores lines with no valid code', () => {
    expect(pickTireCode(['LOAD RANGE E', 'MAX PRESS 80 PSI', '129'], TODAY)).toBeNull();
    expect(pickTireCode([], TODAY)).toBeNull();
  });
});

describe('ConsecutiveReads', () => {
  const read = (code: string) => ({ ok: true as const, code, week: 12, year: 2023, date: '2023-03-20' });

  it('confirms only after two matching frames in a row', () => {
    const r = new ConsecutiveReads(2);
    expect(r.push(read('1223'))).toBeNull();
    expect(r.push(read('1223'))).toMatchObject({ code: '1223' });
  });

  it('starts over when a frame disagrees or reads nothing', () => {
    const r = new ConsecutiveReads(2);
    r.push(read('1223'));
    expect(r.push(read('1823'))).toBeNull();
    expect(r.push(null)).toBeNull();
    expect(r.push(read('1823'))).toBeNull();
    expect(r.push(read('1823'))).toMatchObject({ code: '1823' });
  });
});

describe('OCR availability', () => {
  it('falls back cleanly when the native module is missing (tests, Expo Go)', () => {
    expect(ocrAvailable).toBe(false);
  });
});
