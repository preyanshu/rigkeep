import { exerciseDue, generatorState, oilDue, type Generator } from '../generator';

const gen = (over: Partial<Generator> = {}): Generator => ({
  id: 'g',
  rigId: 'r',
  kind: 'onboard',
  hours: 100,
  hoursUpdatedOn: '2026-12-20',
  oilEveryHours: 150,
  oilEveryMonths: 12,
  lastOilHours: 40,
  lastOilOn: '2026-05-01',
  exerciseMonthly: true,
  lastExerciseOn: '2026-12-10',
  ...over,
});

describe('oilDue', () => {
  it('is due by hours or by months, whichever comes first', () => {
    expect(oilDue(gen(), '2026-12-27')).toMatchObject({ atHours: 190, hoursLeft: 90, byDate: '2027-05-01', state: 'ok', breakIn: false });
    expect(oilDue(gen({ hours: 176 }), '2026-12-27').state).toBe('soon');
    expect(oilDue(gen({ hours: 191 }), '2026-12-27').state).toBe('due');
    expect(oilDue(gen(), '2027-05-01').state).toBe('due');
  });

  it('asks for the break-in change at 20 hours on a new generator', () => {
    expect(oilDue(gen({ hours: 12, lastOilHours: null, lastOilOn: null }), '2026-12-27')).toMatchObject({
      atHours: 20,
      hoursLeft: 8,
      byDate: null,
      breakIn: true,
      state: 'ok',
    });
    expect(oilDue(gen({ hours: 16, lastOilHours: null, lastOilOn: null }), '2026-12-27').state).toBe('soon');
  });
});

describe('exerciseDue', () => {
  it('comes 30 days after the last run', () => {
    expect(exerciseDue(gen(), '2026-12-27')).toEqual({ dueOn: '2027-01-09', daysLeft: 13, state: 'ok' });
    expect(exerciseDue(gen(), '2027-01-09')?.state).toBe('due');
  });

  it('is off for generators that don’t need it', () => {
    expect(exerciseDue(gen({ exerciseMonthly: false }), '2026-12-27')).toBeNull();
  });

  it('reports the most pressing state', () => {
    expect(generatorState(gen({ lastExerciseOn: '2026-10-01' }), '2026-12-27')).toBe('due');
    expect(generatorState(gen(), '2026-12-27')).toBe('ok');
  });
});
