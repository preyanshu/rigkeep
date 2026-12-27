import { diffDays, type ISODate } from '@/engine/dates';
import type { RigType } from '@/engine/types';

export type SealArea = 'roof' | 'front_cap' | 'rear_cap' | 'windows_vents' | 'slides' | 'sides' | 'pin_box';
export type SealState = 'ok' | 'fix' | 'skipped';

export type SealAreaCheck = { area: SealArea; state: SealState; photo: string | null };

export type SealCheck = {
  id: string;
  rigId: string;
  /** The "Roof seal inspection" log entry this check completed. */
  logId: string | null;
  checkedOn: ISODate;
  areas: SealAreaCheck[];
  note: string | null;
};

/**
 * Areas walked in order, roof first. Slides only when the rig has them;
 * the pin box seam only on fifth wheels.
 */
export function sealAreasFor(type: RigType, hasSlides: boolean): SealArea[] {
  const areas: SealArea[] = ['roof', 'front_cap', 'rear_cap', 'windows_vents', 'sides'];
  if (hasSlides) areas.splice(4, 0, 'slides');
  if (type === 'fifth_wheel') areas.push('pin_box');
  return areas;
}

/** Many warranties ask for seals to be inspected every 3 months. */
export const SEAL_PROOF_MONTHS = 3;
const PROOF_DAYS = 92;

export function sealSummary(c: Pick<SealCheck, 'areas'>): { ok: number; fix: number; photos: number } {
  return {
    ok: c.areas.filter((a) => a.state === 'ok').length,
    fix: c.areas.filter((a) => a.state === 'fix').length,
    photos: c.areas.filter((a) => a.photo).length,
  };
}

/** Newest first. */
export const sortChecks = (checks: readonly SealCheck[]) =>
  [...checks].sort((a, b) => (a.checkedOn < b.checkedOn ? 1 : a.checkedOn > b.checkedOn ? -1 : 0));

/** Areas marked "needs work" in the latest check. */
export function areasNeedingWork(checks: readonly SealCheck[]): SealAreaCheck[] {
  const latest = sortChecks(checks)[0];
  return latest ? latest.areas.filter((a) => a.state === 'fix') : [];
}

export type SealRecord = {
  lastOn: ISODate | null;
  daysSince: number | null;
  /** Each check came within about 3 months of the one before (and of today). */
  regular: boolean;
  /** Longest gap between checks (or since the last one), in days. */
  longestGap: number;
};

/** How well the checks would hold up as warranty proof of regular seal care. */
export function sealRecord(checks: readonly SealCheck[], today: ISODate): SealRecord {
  const days = [...new Set(checks.map((c) => c.checkedOn))].sort();
  if (days.length === 0) return { lastOn: null, daysSince: null, regular: false, longestGap: 0 };
  let longestGap = 0;
  for (let i = 1; i < days.length; i++) longestGap = Math.max(longestGap, diffDays(days[i - 1] as string, days[i] as string));
  const lastOn = days[days.length - 1] as string;
  const daysSince = diffDays(lastOn, today);
  longestGap = Math.max(longestGap, daysSince);
  return { lastOn, daysSince, regular: longestGap <= PROOF_DAYS, longestGap };
}
