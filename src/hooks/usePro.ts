import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import {
  DEV_MOCK_IS_PRO,
  DEV_MOCK_PRO,
  PRICE_FALLBACK,
  PRO_PRODUCT_ID,
  REVENUECAT_API_KEY_ANDROID,
  REVENUECAT_API_KEY_IOS,
} from '@/constants/config';

/** RevenueCat entitlement id. Same string as the product id; create both in the dashboard. */
const PRO_ENTITLEMENT_ID = 'forklift_theory_pro';

/** Keys into the i18n resources; the UI translates them. */
export type ProMessageKey = 'purchaseFailed' | 'restoreNone' | 'restoredOk' | 'alreadyPro';

export interface ProState {
  isPro: boolean;
  /** False until the first entitlement check finishes (always true in mock mode). */
  ready: boolean;
  busy: boolean;
  priceString: string;
  message: { kind: 'error' | 'success'; key: ProMessageKey } | null;
}

/* ------------------------------------------------------------------ *
 * Tiny external store, so any screen can call usePro() without a provider.
 * ------------------------------------------------------------------ */
let state: ProState = {
  isPro: DEV_MOCK_PRO ? DEV_MOCK_IS_PRO : false,
  ready: DEV_MOCK_PRO,
  busy: false,
  priceString: PRICE_FALLBACK,
  message: null,
};
const listeners = new Set<() => void>();

function setState(patch: Partial<ProState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getSnapshot = () => state;

/* ------------------------------------------------------------------ *
 * Lazy, guarded access to react-native-purchases.
 * In mock mode this function returns null WITHOUT ever calling require(),
 * so the native module is never imported and Expo Go cannot crash on it.
 * ------------------------------------------------------------------ */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let PurchasesModule: any = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getPurchases(): any | null {
  if (DEV_MOCK_PRO) return null;
  if (PurchasesModule) return PurchasesModule;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    PurchasesModule = require('react-native-purchases').default;
  } catch {
    PurchasesModule = null; // e.g. running in Expo Go with mock mode switched off
  }
  return PurchasesModule;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const hasPro = (info: any): boolean => !!info?.entitlements?.active?.[PRO_ENTITLEMENT_ID];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function pickPackage(offerings: any): any | null {
  const current = offerings?.current;
  if (!current) return null;
  return (
    current.lifetime ??
    current.availablePackages?.find(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (p: any) => p?.product?.identifier === PRO_PRODUCT_ID,
    ) ??
    current.availablePackages?.[0] ??
    null
  );
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ *
 * Public API
 * ------------------------------------------------------------------ */
let initialised = false;

/** Call once at app start (see app/_layout.tsx). Safe to call repeatedly. */
export async function initPro(): Promise<void> {
  if (initialised) return;
  initialised = true;
  if (DEV_MOCK_PRO) return; // nothing to initialise, native module never touched

  const Purchases = getPurchases();
  if (!Purchases) {
    setState({ ready: true });
    return;
  }

  try {
    Purchases.configure({
      apiKey: Platform.OS === 'ios' ? REVENUECAT_API_KEY_IOS : REVENUECAT_API_KEY_ANDROID,
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Purchases.addCustomerInfoUpdateListener((info: any) => setState({ isPro: hasPro(info) }));

    const info = await Purchases.getCustomerInfo();
    setState({ isPro: hasPro(info), ready: true });

    const pkg = pickPackage(await Purchases.getOfferings());
    if (pkg?.product?.priceString) setState({ priceString: pkg.product.priceString });
  } catch {
    setState({ ready: true }); // offline etc.: stay Free, entitlement refreshes via the listener
  }
}

export async function purchasePro(): Promise<void> {
  if (state.busy) return;
  setState({ busy: true, message: null });
  try {
    if (DEV_MOCK_PRO) {
      await delay(600);
      setState({ isPro: true, message: { kind: 'success', key: 'alreadyPro' } });
      return;
    }
    const Purchases = getPurchases();
    if (!Purchases) throw new Error('purchases unavailable');
    const pkg = pickPackage(await Purchases.getOfferings());
    if (!pkg) throw new Error('no package');

    const { customerInfo } = await Purchases.purchasePackage(pkg);
    if (hasPro(customerInfo)) {
      setState({ isPro: true, message: { kind: 'success', key: 'alreadyPro' } });
    } else {
      setState({ message: { kind: 'error', key: 'purchaseFailed' } });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (e: any) {
    if (!e?.userCancelled) setState({ message: { kind: 'error', key: 'purchaseFailed' } });
  } finally {
    setState({ busy: false });
  }
}

export async function restorePro(): Promise<void> {
  if (state.busy) return;
  setState({ busy: true, message: null });
  try {
    if (DEV_MOCK_PRO) {
      await delay(400);
      setState({
        message: state.isPro
          ? { kind: 'success', key: 'restoredOk' }
          : { kind: 'error', key: 'restoreNone' },
      });
      return;
    }
    const Purchases = getPurchases();
    if (!Purchases) throw new Error('purchases unavailable');
    const info = await Purchases.restorePurchases();
    if (hasPro(info)) {
      setState({ isPro: true, message: { kind: 'success', key: 'restoredOk' } });
    } else {
      setState({ message: { kind: 'error', key: 'restoreNone' } });
    }
  } catch {
    setState({ message: { kind: 'error', key: 'purchaseFailed' } });
  } finally {
    setState({ busy: false });
  }
}

export function clearProMessage() {
  setState({ message: null });
}

export function usePro() {
  const s = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    ...s,
    isMock: DEV_MOCK_PRO,
    purchase: purchasePro,
    restore: restorePro,
    clearMessage: clearProMessage,
  };
}
