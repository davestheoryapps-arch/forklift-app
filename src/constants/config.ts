export const REMOTE_CONTENT_URL = 'https://davestheoryapps-arch.github.io/forklift-app/forklift-content.json';
export const FETCH_TIMEOUT_MS = 8000;

/**
 * DEV MOCK MODE. While true (and only in dev builds, never in production), the app never
 * imports or initialises react-native-purchases, so it runs in Expo Go.
 * DEV_MOCK_IS_PRO picks the starting state: false = Free, true = Paid.
 * In mock mode "Unlock" and "Restore" simulate the purchase locally.
 * Set DEV_MOCK_PRO to false once you are on a development build with RevenueCat keys.
 */
export const DEV_MOCK_PRO: boolean = __DEV__ && false;
export const DEV_MOCK_IS_PRO = false;

export const REVENUECAT_API_KEY_IOS = 'test_YBZyNFkaKGelECGUjnGTdTlmlaW';
export const REVENUECAT_API_KEY_ANDROID = 'test_YBZyNFkaKGelECGUjnGTdTlmlaW';
export const PRO_PRODUCT_ID = 'lifetime';
export const PRICE_FALLBACK = '£7.99';

export const PRIVACY_URL = 'https://davestheoryapps-arch.github.io/forklift-app/privacy.html';
export const TERMS_URL = 'https://davestheoryapps-arch.github.io/forklift-app/terms.html';
/** YouTube embeds in a WebView need a Referer; use a domain you own. */
export const EMBED_REFERER = 'https://davestheoryapps-arch.github.io';

export const PASS_MARK = 0.8;
export const PRACTICE_COUNT = 10;
export const EXAM_COUNT = 25;

export const STORAGE_KEYS = {
  content: '@forklift/content',
  contentVersion: '@forklift/contentVersion',
  language: '@forklift/language',
  scores: '@forklift/scores',
  showEnglish: '@forklift/showEnglish',
} as const;

export const PRO_ENTITLEMENT_ID = 'forklift_theory_pro';

export const COLORS = {
  yellow: '#F59E0B',
  slate: '#1E293B',
} as const;
