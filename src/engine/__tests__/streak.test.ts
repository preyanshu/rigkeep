import { streak } from '../streak';

describe('streak', () => {
  it('counts weeks with nothing critical overdue', () => {
    expect(
      streak([
        { week: '2026-11-30', criticalOverdue: false },
        { week: '2026-12-07', criticalOverdue: false },
        { week: '2026-12-14', criticalOverdue: false },
      ]),
    ).toBe(3);
  });

  it('pauses on a missed week and never resets', () => {
    expect(
      streak([
        { week: '2026-11-23', criticalOverdue: false },
        { week: '2026-11-30', criticalOverdue: true },
        { week: '2026-12-07', criticalOverdue: true },
        { week: '2026-12-14', criticalOverdue: false },
      ]),
    ).toBe(2);
  });

  it('counts a week once and starts at zero', () => {
    expect(
      streak([
        { week: '2026-12-14', criticalOverdue: false },
        { week: '2026-12-14', criticalOverdue: false },
      ]),
    ).toBe(1);
    expect(streak([])).toBe(0);
    expect(streak([{ week: '2026-12-14', criticalOverdue: true }])).toBe(0);
  });
});
