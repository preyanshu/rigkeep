import { computeNextDue, taskStatus } from '@/engine/schedule';
import { templatesById } from '@/engine/seeds';
import type { TaskInstance } from '@/engine/types';
import { lastDoneFromAnswer } from '../lastDone';

const TODAY = '2026-12-25';

describe('lastDoneFromAnswer', () => {
  it('dates "This year" halfway between Jan 1 and today', () => {
    expect(lastDoneFromAnswer('this_year', TODAY)).toEqual({ doneOn: '2026-06-29' });
    expect(lastDoneFromAnswer('this_year', '2026-01-03')).toEqual({ doneOn: '2026-01-02' });
  });

  it('makes "Before that", "Not sure" and no answer due now', () => {
    expect(lastDoneFromAnswer('before_that', TODAY)).toBe('due_now');
    expect(lastDoneFromAnswer('not_sure', TODAY)).toBe('due_now');
    expect(lastDoneFromAnswer(undefined, TODAY)).toBe('due_now');
  });

  it('"Not sure" shows the job as due now on the plan', () => {
    const t = templatesById.get('roof_inspection');
    if (!t) throw new Error('missing template');
    const i: TaskInstance = {
      id: 'x',
      rigId: 'r',
      templateId: t.id,
      lastDoneOn: null,
      lastDoneMiles: null,
      dueAnchorOn: TODAY,
      eventAnchorMiles: null,
      eventStage: 0,
      overrideMonths: null,
      overrideMiles: null,
      status: 'active',
    };
    const s = taskStatus(computeNextDue(t, i, { parts: {}, today: TODAY }), { today: TODAY, miles: 0 });
    expect(s).toMatchObject({ state: 'soon', daysUntil: 0 });
  });
});
