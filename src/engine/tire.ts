import {
  addYears,
  diffDays,
  isoWeekMonday,
  isoWeeksInYear,
  monthsBetween,
  type ISODate,
} from './dates';

/** Codes older than this are rejected as implausible. */
const MAX_AGE_YEARS = 20;
export const TIRE_INSPECT_FROM_YEARS = 5;
export const TIRE_REPLACE_AT_YEARS = 7;

export type TireCodeError =
  /** No four-digit date code found. */
  | 'not_found'
  /** Three-digit pre-2000 code: ignored. */
  | 'pre_2000'
  /** More than one candidate, or digits run together; never guess. */
  | 'ambiguous'
  /** Week outside 01-53 (or 53 in a 52-week year). */
  | 'bad_week'
  /** Week is after today. */
  | 'future'
  /** Older than 20 years. */
  | 'too_old';

export type TireCodeResult =
  | { ok: true; code: string; week: number; year: number; date: ISODate }
  | { ok: false; error: TireCodeError };

/**
 * Parses the tire date code: the last four digits (WWYY) of the sidewall
 * code. Accepts OCR text ("DOT 4B9L 1223"), "BIS ..." or a bare "1223".
 * Strict on purpose: anything uncertain fails so a bad scan never saves a
 * wrong date.
 */
export function parseTireDateCode(raw: string, today: ISODate): TireCodeResult {
  const text = raw.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  if (!text) return { ok: false, error: 'not_found' };

  const tokens = text.split(' ');
  const last = tokens[tokens.length - 1] ?? '';
  const trailing = /(\d+)$/.exec(last)?.[1] ?? '';

  if (trailing.length === 3) return { ok: false, error: 'pre_2000' };
  if (trailing.length > 4) return { ok: false, error: 'ambiguous' };
  if (trailing.length < 3) {
    // The code may sit before trailing noise; require exactly one 4-digit group.
    const groups = tokens.filter((t) => /^\d{4}$/.test(t));
    if (groups.length !== 1) return { ok: false, error: groups.length ? 'ambiguous' : 'not_found' };
    return validate(groups[0] as string, today);
  }
  return validate(trailing, today);
}

function validate(code: string, today: ISODate): TireCodeResult {
  const week = Number(code.slice(0, 2));
  const year = 2000 + Number(code.slice(2));
  if (week < 1 || week > 53) return { ok: false, error: 'bad_week' };
  if (week === 53 && isoWeeksInYear(year) < 53) return { ok: false, error: 'bad_week' };

  const date = isoWeekMonday(year, week);
  if (diffDays(date, today) < 0) return { ok: false, error: 'future' };
  if (diffDays(addYears(today, -MAX_AGE_YEARS), date) < 0) return { ok: false, error: 'too_old' };
  return { ok: true, code, week, year, date };
}

export type TireStage = 'good' | 'inspect' | 'replace';

export type TireAge = {
  years: number;
  months: number;
  totalMonths: number;
  stage: TireStage;
  /** From "Tires installed on [date]", not a date code. */
  isEstimate: boolean;
  inspectFrom: ISODate;
  replaceBy: ISODate;
  /** 0..1 position on the 7-year tire life bar. */
  lifeFraction: number;
};

/** Age from the manufacture (or estimated install) date. */
export function tireAge(made: ISODate, today: ISODate, isEstimate = false): TireAge {
  const totalMonths = Math.max(0, monthsBetween(made, today));
  const inspectFrom = addYears(made, TIRE_INSPECT_FROM_YEARS);
  const replaceBy = addYears(made, TIRE_REPLACE_AT_YEARS);
  const stage: TireStage =
    diffDays(replaceBy, today) >= 0 ? 'replace' : diffDays(inspectFrom, today) >= 0 ? 'inspect' : 'good';
  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    totalMonths,
    stage,
    isEstimate,
    inspectFrom,
    replaceBy,
    lifeFraction: Math.min(1, totalMonths / (TIRE_REPLACE_AT_YEARS * 12)),
  };
}
