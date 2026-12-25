import type { ISODate } from '@/engine/dates';
import { parseTireDateCode, type TireCodeResult } from '@/engine/tire';

type Recognizer = (uri: string) => Promise<string[]>;

/**
 * On-device text recognition (Apple Vision on iOS, ML Kit on Android) via
 * expo-text-extractor. Its native code is missing in Expo Go, where loading
 * it throws, so the scan screen falls back to typed entry.
 */
const recognizer: Recognizer | null = (() => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-text-extractor') as typeof import('expo-text-extractor');
    return mod.isSupported ? mod.extractTextFromImage : null;
  } catch {
    return null;
  }
})();

export const ocrAvailable = recognizer !== null;

type Found = Extract<TireCodeResult, { ok: true }>;

/**
 * Reads one frame. Returns a date only when every readable candidate agrees;
 * conflicting or missing candidates return null (keep scanning).
 */
export async function readTireCodeFromImage(uri: string, today: ISODate): Promise<Found | null> {
  if (!recognizer) return null;
  return pickTireCode(await recognizer(uri), today);
}

/** The single valid date code among recognized lines, or null if none or several disagree. */
export function pickTireCode(lines: readonly string[], today: ISODate): Found | null {
  const found = new Map<string, Found>();
  for (const line of lines) {
    const r = parseTireDateCode(line, today);
    if (r.ok) found.set(r.code, r);
  }
  return found.size === 1 ? ([...found.values()][0] as Found) : null;
}

/** Confirms a code only after it reads the same in consecutive frames. */
export class ConsecutiveReads {
  private last: string | null = null;
  private count = 0;

  constructor(private readonly needed = 2) {}

  push(read: Found | null): Found | null {
    if (!read) {
      this.last = null;
      this.count = 0;
      return null;
    }
    this.count = read.code === this.last ? this.count + 1 : 1;
    this.last = read.code;
    return this.count >= this.needed ? read : null;
  }
}
