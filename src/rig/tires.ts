import { tireAge, type TireAge } from '@/engine/tire';
import type { Component } from '@/engine/types';
import type { ISODate } from '@/engine/dates';

export type TirePosition = 'L1' | 'R1' | 'L2' | 'R2' | 'L3' | 'R3' | 'spare';
export type Axles = 1 | 2 | 3;
export type TireSetup = { axles: Axles; spare: boolean };

export type TireRow = {
  position: TirePosition;
  date: ISODate | null;
  dateCode: string | null;
  dateIsEstimate: boolean;
};

export type TireSlot = TireRow & {
  /** No date of its own yet: shown with the rig's single tire date. */
  inherited: boolean;
  age: TireAge | null;
};

/** Road tires front axle first, left before right; the spare last. */
export function positionsFor(setup: TireSetup): TirePosition[] {
  const road: TirePosition[] = (['L1', 'R1', 'L2', 'R2', 'L3', 'R3'] as const).slice(0, setup.axles * 2);
  return setup.spare ? [...road, 'spare'] : road;
}

export const isSpare = (p: TirePosition) => p === 'spare';

/**
 * Every tire on the rig. A tire with no date of its own takes the rig's
 * single tire date (from setup), so nothing changes until one is replaced.
 */
export function tireSlots(setup: TireSetup, rows: readonly TireRow[], fallback: Component | undefined, today: ISODate): TireSlot[] {
  const byPos = new Map(rows.map((r) => [r.position, r]));
  return positionsFor(setup).map((position) => {
    const own = byPos.get(position);
    if (own?.date) {
      return { ...own, inherited: false, age: tireAge(own.date, today, own.dateIsEstimate) };
    }
    const date = fallback?.state === 'yes' ? (fallback.date ?? null) : null;
    return {
      position,
      date,
      dateCode: date ? (fallback?.dateCode ?? null) : null,
      dateIsEstimate: date ? (fallback?.dateIsEstimate ?? false) : false,
      inherited: true,
      age: date ? tireAge(date, today, fallback?.dateIsEstimate ?? false) : null,
    };
  });
}

/** The oldest road tire with a date: it sets the rig's tire age. */
export function oldestRoadTire(slots: readonly TireSlot[]): TireSlot | null {
  let best: TireSlot | null = null;
  for (const s of slots) {
    if (isSpare(s.position) || !s.date) continue;
    if (!best || s.date < (best.date as string)) best = s;
  }
  return best;
}

/** The rig's single "tires" part, kept equal to its oldest road tire. */
export function tiresComponent(slots: readonly TireSlot[]): Component | null {
  const oldest = oldestRoadTire(slots);
  if (!oldest?.date) return null;
  return { kind: 'tires', state: 'yes', date: oldest.date, dateIsEstimate: oldest.dateIsEstimate, dateCode: oldest.dateCode };
}

/** Rows to save when one tire changes: inherited tires get their date written down so they stay put. */
export function rowsAfterChange(slots: readonly TireSlot[], change: TireRow): TireRow[] {
  return slots.map((s) =>
    s.position === change.position
      ? change
      : { position: s.position, date: s.date, dateCode: s.dateCode, dateIsEstimate: s.dateIsEstimate },
  );
}

/** Rows when every tire was replaced at once. */
export const rowsAllSame = (setup: TireSetup, change: Omit<TireRow, 'position'>): TireRow[] =>
  positionsFor(setup).map((position) => ({ ...change, position }));

/** Spoken and shown name of a tire ("Left rear", "Spare"). */
export function tireLabel(
  position: TirePosition,
  axles: Axles,
  names: {
    one: Record<'L1' | 'R1', string>;
    many: Record<Exclude<TirePosition, 'spare'>, string>;
    three: Record<Exclude<TirePosition, 'spare'>, string>;
    spare: string;
  },
): string {
  if (position === 'spare') return names.spare;
  if (axles === 1 && (position === 'L1' || position === 'R1')) return names.one[position];
  return axles === 3 ? names.three[position] : names.many[position];
}
