/** What the paywall shows for each plan. Always from RevenueCat when available. */
export type Offer = {
  annual: { price: string; perMonth: string; trialDays: number };
  monthly: { price: string };
  /** Whole-percent saving of yearly over 12 months of monthly. */
  savePercent: number;
  /** False when these are PROMPT.md's placeholders (purchases not connected). */
  live: boolean;
};

/** Placeholder pricing from PROMPT.md, used only until RevenueCat answers. */
export const PLACEHOLDER_OFFER: Offer = {
  annual: { price: '$29', perMonth: '$2.42', trialDays: 7 },
  monthly: { price: '$3.99' },
  savePercent: 39,
  live: false,
};

export type RawProduct = {
  price: number;
  priceString: string;
  pricePerMonthString?: string | null;
  introPrice?: { price: number; periodUnit: string; periodNumberOfUnits: number } | null;
};

/** Trial length in days from an introductory offer, or 0 when there is none. */
export function trialDays(intro: RawProduct['introPrice']): number {
  if (!intro || intro.price !== 0) return 0;
  const unit = intro.periodUnit.toUpperCase();
  const perUnit = unit === 'DAY' ? 1 : unit === 'WEEK' ? 7 : unit === 'MONTH' ? 30 : unit === 'YEAR' ? 365 : 0;
  return perUnit * intro.periodNumberOfUnits;
}

/** Builds the paywall's numbers from the store's localized products. */
export function offerFromProducts(annual: RawProduct, monthly: RawProduct): Offer {
  const yearOfMonthly = monthly.price * 12;
  const save = yearOfMonthly > 0 ? Math.round((1 - annual.price / yearOfMonthly) * 100) : 0;
  return {
    annual: {
      price: annual.priceString,
      perMonth: annual.pricePerMonthString ?? annual.priceString,
      trialDays: trialDays(annual.introPrice),
    },
    monthly: { price: monthly.priceString },
    savePercent: Math.max(0, save),
    live: true,
  };
}
