# UK Forklift Theory — Google Play Live Release Checklist

## 1. Google Play & RevenueCat Product Setup
- [ ] Confirm Google Play developer account & app listing review are approved
- [ ] Create the live one-time in-app product (e.g., lifetime / Full Access) in Google Play Console
- [ ] Import/link that Google Play product in RevenueCat under entitlement: forklift_theory_pro
- [ ] Copy the live Google Play public API key (goog_...) from RevenueCat -> Project Settings -> API Keys

## 2. Code & Key Swap (src/constants/config.ts)
- [ ] Replace REVENUECAT_API_KEY_ANDROID with the live goog_... key (never ship a Test Store key)
- [ ] Verify DEV_MOCK_PRO and DEV_MOCK_IS_PRO are set to false
- [ ] Verify PRIVACY_URL, TERMS_URL, and EMBED_REFERER point to https://davestheoryapps-arch.github.io/forklift-app/...

## 3. Production EAS Build & Verification
- [ ] Run a clean production/store build: eas build --platform android --profile production
- [ ] Upload the generated .aab to Google Play Console (Closed Testing -> 12+ testers for 14 continuous days -> Production)
- [ ] Test a store purchase and Restore Purchases on a signed build to confirm forklift_theory_pro unlocks cleanly