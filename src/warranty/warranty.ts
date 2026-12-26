import { addDays, addMonths, diffDays, type ISODate } from '@/engine/dates';

export type CoverageKind = 'base' | 'structural' | 'frame' | 'appliance' | 'extended' | 'other';
export type IssueStatus = 'found' | 'reported' | 'approved' | 'fixed' | 'denied';

export const COVERAGE_KINDS: readonly CoverageKind[] = ['base', 'structural', 'frame', 'appliance', 'extended', 'other'];
export const ISSUE_STATUSES: readonly IssueStatus[] = ['found', 'reported', 'approved', 'fixed', 'denied'];

/**
 * Typical lengths for a new towable, used only to prefill the form. The
 * owner's own warranty papers are what count; every value is editable.
 */
export const DEFAULT_MONTHS: Record<CoverageKind, number> = {
  base: 12,
  structural: 36,
  frame: 60,
  appliance: 12,
  extended: 60,
  other: 12,
};

/** Many makers ask for registration within 30 days of purchase. */
export const REGISTER_WINDOW_DAYS = 30;
/** Many makers ask for a defect to be reported within 20 days of finding it. */
export const REPORT_WINDOW_DAYS = 20;
/** Coverage counts as "ending soon" in its last 60 days. */
export const ENDING_SOON_DAYS = 60;

export type Purchase = {
  purchasedOn: ISODate | null;
  dealerName: string | null;
  dealerPhone: string | null;
  registered: boolean;
};

export type Coverage = {
  id: string;
  rigId: string;
  kind: CoverageKind;
  title: string;
  provider: string | null;
  startsOn: ISODate;
  endsOn: ISODate;
};

export type Issue = {
  id: string;
  rigId: string;
  warrantyId: string | null;
  title: string;
  note: string | null;
  foundOn: ISODate;
  reportedOn: ISODate | null;
  claimNumber: string | null;
  status: IssueStatus;
  resolvedOn: ISODate | null;
  /** Relative photo paths, as stored for log photos. */
  photos: string[];
};

export type CoverageState = 'upcoming' | 'active' | 'ending' | 'ended';

export type CoverageStatus = {
  state: CoverageState;
  /** Days until it ends (negative once ended). */
  daysLeft: number;
  /** Share of the coverage already used, 0 to 1. */
  used: number;
};

export function coverageStatus(c: Pick<Coverage, 'startsOn' | 'endsOn'>, today: ISODate): CoverageStatus {
  const total = Math.max(1, diffDays(c.startsOn, c.endsOn));
  const daysLeft = diffDays(today, c.endsOn);
  const used = Math.min(1, Math.max(0, diffDays(c.startsOn, today) / total));
  if (diffDays(today, c.startsOn) > 0) return { state: 'upcoming', daysLeft, used: 0 };
  if (daysLeft < 0) return { state: 'ended', daysLeft, used: 1 };
  if (daysLeft <= ENDING_SOON_DAYS) return { state: 'ending', daysLeft, used };
  return { state: 'active', daysLeft, used };
}

export const endsOnFor = (startsOn: ISODate, months: number) => addMonths(startsOn, months);

/** Registration deadline, or null once registered or with no purchase date. */
export function registerBy(p: Purchase): ISODate | null {
  if (p.registered || !p.purchasedOn) return null;
  return addDays(p.purchasedOn, REGISTER_WINDOW_DAYS);
}

export const isOpen = (i: Pick<Issue, 'status'>) => i.status !== 'fixed' && i.status !== 'denied';

/** Day to report a found issue by, or null once it's been reported (or closed). */
export function reportBy(i: Pick<Issue, 'status' | 'foundOn'>): ISODate | null {
  return i.status === 'found' ? addDays(i.foundOn, REPORT_WINDOW_DAYS) : null;
}

/** Whether the coverage the issue is filed under was in force on the day it was found. */
export function foundWhileCovered(i: Pick<Issue, 'foundOn' | 'warrantyId'>, coverages: readonly Coverage[]): boolean | null {
  const c = coverages.find((x) => x.id === i.warrantyId);
  if (!c) return null;
  return diffDays(c.startsOn, i.foundOn) >= 0 && diffDays(i.foundOn, c.endsOn) >= 0;
}

/** Open first (oldest found first), then closed (latest first). */
export function sortIssues(issues: readonly Issue[]): Issue[] {
  return [...issues].sort((a, b) => {
    const ao = isOpen(a);
    const bo = isOpen(b);
    if (ao !== bo) return ao ? -1 : 1;
    if (ao) return a.foundOn < b.foundOn ? -1 : a.foundOn > b.foundOn ? 1 : 0;
    const ar = a.resolvedOn ?? a.foundOn;
    const br = b.resolvedOn ?? b.foundOn;
    return ar < br ? 1 : ar > br ? -1 : 0;
  });
}

export type WarrantyAlert =
  | { kind: 'register'; by: ISODate; daysLeft: number }
  | { kind: 'report'; issueId: string; title: string; by: ISODate; daysLeft: number }
  | { kind: 'ending'; coverageId: string; title: string; endsOn: ISODate; daysLeft: number };

export type WarrantyInput = { purchase: Purchase; coverages: readonly Coverage[]; issues: readonly Issue[] };

/**
 * What needs the owner now: an unregistered warranty, issues still to report,
 * coverage in its last 60 days. Most urgent first.
 */
export function warrantyAlerts(w: WarrantyInput, today: ISODate): WarrantyAlert[] {
  const out: WarrantyAlert[] = [];
  const reg = registerBy(w.purchase);
  // Past a long-gone deadline it's not worth nagging; after 90 days it's dropped.
  if (reg && diffDays(today, reg) >= -60) out.push({ kind: 'register', by: reg, daysLeft: diffDays(today, reg) });
  for (const i of w.issues) {
    const by = reportBy(i);
    if (by) out.push({ kind: 'report', issueId: i.id, title: i.title, by, daysLeft: diffDays(today, by) });
  }
  for (const c of w.coverages) {
    const s = coverageStatus(c, today);
    if (s.state === 'ending') out.push({ kind: 'ending', coverageId: c.id, title: c.title, endsOn: c.endsOn, daysLeft: s.daysLeft });
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

/** Latest end date among coverage still in force, for the My rig row. */
export function coveredUntil(coverages: readonly Coverage[], today: ISODate): ISODate | null {
  let best: ISODate | null = null;
  for (const c of coverages) {
    if (coverageStatus(c, today).state === 'ended') continue;
    if (!best || c.endsOn > best) best = c.endsOn;
  }
  return best;
}
