import { addDays, diffDays, type ISODate } from '@/engine/dates';

export type DocKind = 'registration' | 'insurance' | 'roadside' | 'inspection' | 'other';
export const DOC_KINDS: readonly DocKind[] = ['registration', 'insurance', 'roadside', 'inspection', 'other'];

export type ApplianceKind =
  | 'fridge'
  | 'water_heater'
  | 'furnace'
  | 'ac'
  | 'generator'
  | 'converter'
  | 'inverter'
  | 'awning'
  | 'water_pump'
  | 'toilet'
  | 'axles'
  | 'other';
export const APPLIANCE_KINDS: readonly ApplianceKind[] = [
  'fridge',
  'water_heater',
  'furnace',
  'ac',
  'generator',
  'converter',
  'inverter',
  'awning',
  'water_pump',
  'toilet',
  'axles',
  'other',
];

export const REMIND_OPTIONS = [14, 30, 60] as const;

export type RigIds = { vin: string | null; make: string | null; model: string | null; plate: string | null };

export type Doc = {
  id: string;
  rigId: string;
  kind: DocKind;
  title: string;
  provider: string | null;
  /** Plate, policy or member number. */
  number: string | null;
  phone: string | null;
  expiresOn: ISODate | null;
  /** Never expires (some states issue permanent trailer plates). */
  permanent: boolean;
  remindDays: number;
  note: string | null;
  photos: string[];
};

export type Appliance = {
  id: string;
  rigId: string;
  kind: ApplianceKind;
  brand: string | null;
  model: string | null;
  serial: string | null;
  note: string | null;
  photos: string[];
};

export type DocState = 'permanent' | 'none' | 'ok' | 'soon' | 'expired';

export function docStatus(d: Pick<Doc, 'expiresOn' | 'permanent' | 'remindDays'>, today: ISODate): { state: DocState; daysLeft: number | null } {
  if (d.permanent) return { state: 'permanent', daysLeft: null };
  if (!d.expiresOn) return { state: 'none', daysLeft: null };
  const daysLeft = diffDays(today, d.expiresOn);
  if (daysLeft < 0) return { state: 'expired', daysLeft };
  if (daysLeft <= d.remindDays) return { state: 'soon', daysLeft };
  return { state: 'ok', daysLeft };
}

/** Papers that need renewing soon or already lapsed, most urgent first. */
export function renewalsDue(docs: readonly Doc[], today: ISODate): (Doc & { daysLeft: number; expired: boolean })[] {
  return docs
    .map((d) => ({ d, s: docStatus(d, today) }))
    .filter(({ s }) => s.state === 'soon' || s.state === 'expired')
    .map(({ d, s }) => ({ ...d, daysLeft: s.daysLeft as number, expired: s.state === 'expired' }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

/** The next paper to expire (soonest date still ahead, or the most recently lapsed). */
export function nextRenewal(docs: readonly Doc[], today: ISODate): Doc | null {
  const dated = docs.filter((d) => !d.permanent && d.expiresOn);
  const ahead = dated.filter((d) => diffDays(today, d.expiresOn as string) >= 0).sort((a, b) => ((a.expiresOn as string) < (b.expiresOn as string) ? -1 : 1));
  return ahead[0] ?? dated.sort((a, b) => ((a.expiresOn as string) > (b.expiresOn as string) ? -1 : 1))[0] ?? null;
}

/** Reminder days for a paper: its own lead time, a week before, and the day itself. */
export function renewalReminderDays(d: Pick<Doc, 'expiresOn' | 'permanent' | 'remindDays'>): ISODate[] {
  if (d.permanent || !d.expiresOn) return [];
  const days = new Set([addDays(d.expiresOn, -d.remindDays), addDays(d.expiresOn, -7), d.expiresOn]);
  return [...days].sort();
}

// ---------- VIN ----------

const TRANSLIT: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

export const cleanVin = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '');

export type VinCheck = { ok: true; vin: string; checkDigitOk: boolean } | { ok: false; error: 'length' | 'letters' };

/**
 * 17 characters, never I, O or Q. North American VINs carry a check digit in
 * position 9; a mismatch is flagged (likely a typo) but can still be saved.
 */
export function checkVin(raw: string): VinCheck {
  const vin = cleanVin(raw);
  if (vin.length !== 17) return { ok: false, error: 'length' };
  if (/[IOQ]/.test(vin)) return { ok: false, error: 'letters' };
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const ch = vin[i] as string;
    const v = /\d/.test(ch) ? Number(ch) : (TRANSLIT[ch] ?? 0);
    sum += v * (WEIGHTS[i] ?? 0);
  }
  const r = sum % 11;
  const expected = r === 10 ? 'X' : String(r);
  return { ok: true, vin, checkDigitOk: vin[8] === expected };
}

/** NHTSA's own recall lookup, opened in the browser by the owner. */
export const nhtsaRecallUrl = (vin: string) => `https://www.nhtsa.gov/recalls?vin=${encodeURIComponent(cleanVin(vin))}`;
