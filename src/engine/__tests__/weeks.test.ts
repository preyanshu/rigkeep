import { templatesById } from '../seeds';
import { streak } from '../streak';
import type { TaskInstance } from '../types';
import { criticalWeeks } from '../weeks';

const instance = (templateId: string, over: Partial<TaskInstance> = {}): TaskInstance => ({
  id: templateId,
  rigId: 'r',
  templateId,
  lastDoneOn: null,
  lastDoneMiles: null,
  dueAnchorOn: null,
  eventAnchorMiles: null,
  eventStage: 0,
  overrideMonths: null,
  overrideMiles: null,
  status: 'active',
  ...over,
});

describe('criticalWeeks (forgiving streak input)', () => {
  // Roof was last done June 13, so it is due Dec 13.
  const roofBefore = instance('roof_inspection', { lastDoneOn: '2026-06-13' });

  it('counts finished weeks and flags the one with a critical job overdue', () => {
    const weeks = criticalWeeks({
      instances: [roofBefore],
      templates: templatesById,
      components: [],
      logs: [],
      start: '2026-11-02',
      today: '2026-12-25',
    });
    expect(weeks.map((w) => [w.week, w.criticalOverdue])).toEqual([
      ['2026-11-02', false],
      ['2026-11-09', false],
      ['2026-11-16', false],
      ['2026-11-23', false],
      ['2026-11-30', false],
      ['2026-12-07', false],
      ['2026-12-14', true],
    ]);
    expect(streak(weeks)).toBe(6);
  });

  it('a late week pauses the streak; logging the job lets it grow again', () => {
    const roofNow = instance('roof_inspection', { lastDoneOn: '2026-12-16' });
    const weeks = criticalWeeks({
      instances: [roofNow],
      templates: templatesById,
      components: [],
      logs: [{ instanceId: 'roof_inspection', doneOn: '2026-12-16', miles: null, prev: roofBefore }],
      start: '2026-11-02',
      today: '2027-01-05',
    });
    // Dec 14 and 15 were overdue (done on the 16th), so that week adds nothing.
    expect(weeks.find((w) => w.week === '2026-12-14')?.criticalOverdue).toBe(true);
    expect(weeks.find((w) => w.week === '2026-12-21')?.criticalOverdue).toBe(false);
    expect(streak(weeks)).toBe(8);
  });

  it('ignores routine jobs and jobs only waiting for a date', () => {
    const weeks = criticalWeeks({
      instances: [instance('hitch_lube', { dueAnchorOn: '2026-11-01' }), instance('lp_detector_replace')],
      templates: templatesById,
      components: [],
      logs: [],
      start: '2026-11-02',
      today: '2026-11-25',
    });
    expect(weeks.every((w) => !w.criticalOverdue)).toBe(true);
    expect(weeks).toHaveLength(3);
  });

  it('has no finished weeks on day one', () => {
    expect(
      criticalWeeks({ instances: [roofBefore], templates: templatesById, components: [], logs: [], start: '2026-12-25', today: '2026-12-25' }),
    ).toEqual([]);
  });
});
