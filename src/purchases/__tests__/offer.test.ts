import { offerFromProducts, PLACEHOLDER_OFFER, trialDays } from '../offer';

describe('offer', () => {
  it('placeholders match PROMPT.md: $29/yr, $3.99/mo, 7-day trial, save 39%', () => {
    expect(PLACEHOLDER_OFFER).toMatchObject({
      annual: { price: '$29', perMonth: '$2.42', trialDays: 7 },
      monthly: { price: '$3.99' },
      savePercent: 39,
      live: false,
    });
    expect(Math.round((1 - 29 / (3.99 * 12)) * 100)).toBe(39);
  });

  it('reads localized prices, the saving and the trial from the store', () => {
    const offer = offerFromProducts(
      { price: 34.99, priceString: '€34,99', pricePerMonthString: '€2,92', introPrice: { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1 } },
      { price: 4.49, priceString: '€4,49' },
    );
    expect(offer).toEqual({
      annual: { price: '€34,99', perMonth: '€2,92', trialDays: 7 },
      monthly: { price: '€4,49' },
      savePercent: 35,
      live: true,
    });
  });

  it('treats a paid intro price as no free trial', () => {
    expect(trialDays({ price: 0.99, periodUnit: 'MONTH', periodNumberOfUnits: 1 })).toBe(0);
    expect(trialDays(null)).toBe(0);
    expect(trialDays({ price: 0, periodUnit: 'DAY', periodNumberOfUnits: 3 })).toBe(3);
  });
});
