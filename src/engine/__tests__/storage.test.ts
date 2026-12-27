import { templatesById } from '../seeds';
import { evaluateRig } from '../evaluate';
import type { TaskInstance } from '../types';
import { currentStorage, extendForStorage, storedDaysBetween } from '../storage';

describe('storage periods', () => {
  const winter = { from: '2025-10-20', to: '2026-04-10' };

  it('knows when the rig is stored now', () => {
    expect(currentStorage([winter], '2026-01-01')).toBe(winter);
    expect(currentStorage([winter], '2026-05-01')).toBeNull();
    expect(currentStorage([{ from: '2026-11-01', to: null }], '2026-12-27')).toEqual({ from: '2026-11-01', to: null });
  });

  it('counts stored days inside a window, open periods up to today', () => {
    expect(storedDaysBetween([winter], '2025-10-19', '2025-10-29', '2026-12-27')).toBe(10);
    expect(storedDaysBetween([{ from: '2026-12-20', to: null }], '2026-01-01', '2027-06-01', '2026-12-27')).toBe(8);
  });
});

describe('extendForStorage', () => {
  it('leaves due dates alone without storage', () => {
    expect(extendForStorage('2026-01-01', '2026-07-01', [], '2026-12-27')).toBe('2026-07-01');
  });

  it('adds the winter a job sat through', () => {
    // Lubed Sept 1, due in 6 months (Mar 1); stored Oct 20 to Apr 10 (173 days).
    expect(extendForStorage('2025-09-01', '2026-03-01', [{ from: '2025-10-20', to: '2026-04-10' }], '2026-12-27')).toBe('2026-08-21');
  });

  it('never comes due while still stored', () => {
    const due = extendForStorage('2026-06-01', '2026-12-01', [{ from: '2026-11-01', to: null }], '2026-12-27');
    expect(due > '2026-12-27').toBe(true);
  });

  it('keeps a job that was already late before storage late', () => {
    expect(extendForStorage('2026-01-01', '2026-07-01', [{ from: '2026-11-01', to: null }], '2026-12-27')).toBe('2026-07-01');
  });
});


describe('evaluateRig with storage', () => {
  const inst = (templateId: string, lastDoneOn: string): TaskInstance => ({
    id: templateId,
    rigId: 'r',
    templateId,
    lastDoneOn,
    lastDoneMiles: null,
    dueAnchorOn: null,
    eventAnchorMiles: null,
    eventStage: 0,
    overrideMonths: null,
    overrideMiles: null,
    status: 'active',
  });
  const input = (storage: { from: string; to: string | null }[]) => ({
    rig: { id: 'r', name: 'R', type: 'travel_trailer' as const, modelYear: 2021, miles: 0, milesUpdatedOn: '2026-12-27' },
    components: [],
    instances: [inst('slide_lube', '2026-06-01'), inst('roof_inspection', '2026-06-01')],
    templates: templatesById,
    today: '2026-12-27',
    storage,
  });
  const state = (e: ReturnType<typeof evaluateRig>, id: string) => e.tasks.find((t) => t.template.id === id)?.status.state;

  it('pauses use-based jobs while stored but keeps the roof check on its date', () => {
    const stored = evaluateRig(input([{ from: '2026-10-15', to: null }]));
    expect(state(stored, 'slide_lube')).not.toBe('overdue');
    expect(state(stored, 'roof_inspection')).toBe('overdue');
    expect(state(evaluateRig(input([])), 'slide_lube')).toBe('overdue');
  });
});
