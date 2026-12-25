import {
  addMonths,
  diffDays,
  isoWeekMonday,
  isoWeeksInYear,
  monthsBetween,
  todayISO,
  weekStart,
} from '../dates';

describe('dates', () => {
  it('adds months and clamps to the last day of the month', () => {
    expect(addMonths('2026-06-13', 6)).toBe('2026-12-13');
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29');
    expect(addMonths('2026-03-15', -3)).toBe('2025-12-15');
  });

  it('counts days across years', () => {
    expect(diffDays('2026-12-13', '2026-12-25')).toBe(12);
    expect(diffDays('2026-12-25', '2027-01-01')).toBe(7);
  });

  it('counts whole months only once the day is reached', () => {
    expect(monthsBetween('2023-03-20', '2026-12-25')).toBe(45);
    expect(monthsBetween('2023-03-20', '2026-12-19')).toBe(44);
  });

  it('finds the Monday of an ISO week', () => {
    expect(isoWeekMonday(2023, 12)).toBe('2023-03-20');
    expect(isoWeekMonday(2021, 1)).toBe('2021-01-04');
    expect(isoWeekMonday(2026, 52)).toBe('2026-12-21');
  });

  it('knows which years have 53 ISO weeks', () => {
    expect(isoWeeksInYear(2020)).toBe(53);
    expect(isoWeeksInYear(2026)).toBe(53);
    expect(isoWeeksInYear(2021)).toBe(52);
    expect(isoWeeksInYear(2023)).toBe(52);
  });

  it('buckets dates into Monday-start weeks', () => {
    expect(weekStart('2026-12-25')).toBe('2026-12-21');
    expect(weekStart('2026-12-21')).toBe('2026-12-21');
  });

  it('reads the local calendar date', () => {
    expect(todayISO(new Date(2026, 11, 25, 23, 59))).toBe('2026-12-25');
  });
});
