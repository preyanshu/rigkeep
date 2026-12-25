import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { offerFromProducts, PLACEHOLDER_OFFER, type Offer } from './offer';

/** RevenueCat entitlement that unlocks Pro. */
export const PRO_ENTITLEMENT = 'pro';

type RC = typeof import('react-native-purchases').default;
type Pkg = import('react-native-purchases').PurchasesPackage;

/** Public SDK keys live in app.json (extra.revenueCat); empty until RevenueCat is set up. */
const keys = (Constants.expoConfig?.extra?.revenueCat ?? {}) as { iosApiKey?: string; androidApiKey?: string };
const apiKey = Platform.OS === 'ios' ? keys.iosApiKey : keys.androidApiKey;

/** The SDK, configured, or null when there's no key yet (placeholder prices, no buying). */
const rc: RC | null = (() => {
  if (!apiKey) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Purchases = require('react-native-purchases').default as RC;
    Purchases.configure({ apiKey });
    return Purchases;
  } catch {
    return null;
  }
})();

export const purchasesAvailable = rc !== null;

let packages: { annual: Pkg | null; monthly: Pkg | null } = { annual: null, monthly: null };

/** Localized prices, trial and saving from RevenueCat; PROMPT.md's placeholders otherwise. */
export async function loadOffer(): Promise<Offer> {
  if (!rc) return PLACEHOLDER_OFFER;
  try {
    const current = (await rc.getOfferings()).current;
    packages = { annual: current?.annual ?? null, monthly: current?.monthly ?? null };
    if (!packages.annual || !packages.monthly) return PLACEHOLDER_OFFER;
    return offerFromProducts(packages.annual.product, packages.monthly.product);
  } catch {
    return PLACEHOLDER_OFFER;
  }
}

export type ProStatus = { isPro: boolean; trialEndsOn: Date | null };

const statusOf = (info: import('react-native-purchases').CustomerInfo): ProStatus => {
  const ent = info.entitlements.active[PRO_ENTITLEMENT];
  const inTrial = ent?.periodType === 'TRIAL';
  return { isPro: ent != null, trialEndsOn: inTrial && ent.expirationDate ? new Date(ent.expirationDate) : null };
};

/** Current entitlement from RevenueCat (null when purchases aren't connected or offline). */
export async function fetchStatus(): Promise<ProStatus | null> {
  if (!rc) return null;
  try {
    return statusOf(await rc.getCustomerInfo());
  } catch {
    return null;
  }
}

export type PurchaseOutcome = 'purchased' | 'cancelled' | 'unavailable' | 'failed';

export async function purchase(plan: 'annual' | 'monthly'): Promise<{ outcome: PurchaseOutcome; status?: ProStatus }> {
  const pkg = packages[plan];
  if (!rc || !pkg) return { outcome: 'unavailable' };
  try {
    const { customerInfo } = await rc.purchasePackage(pkg);
    return { outcome: 'purchased', status: statusOf(customerInfo) };
  } catch (e) {
    return { outcome: (e as { userCancelled?: boolean }).userCancelled ? 'cancelled' : 'failed' };
  }
}

export async function restore(): Promise<{ outcome: 'restored' | 'none' | 'unavailable' | 'failed'; status?: ProStatus }> {
  if (!rc) return { outcome: 'unavailable' };
  try {
    const status = statusOf(await rc.restorePurchases());
    return { outcome: status.isPro ? 'restored' : 'none', status };
  } catch {
    return { outcome: 'failed' };
  }
}
