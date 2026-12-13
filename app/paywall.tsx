import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { PRIVACY_URL, TERMS_URL } from '@/constants/config';
import { usePro } from '@/hooks/usePro';
import { C } from '@/theme';

function useList(key: 'freeItems' | 'fullItems'): string[] {
  const { t } = useTranslation();
  const items = t(key, { returnObjects: true }) as unknown;
  return Array.isArray(items) ? (items as string[]) : [];
}

export default function PaywallScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isPro, busy, priceString, message, isMock, purchase, restore, clearMessage } = usePro();

  const freeItems = useList('freeItems');
  const fullItems = useList('fullItems');

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Close shortly after a purchase/restore made while this screen was open.
  const wasPro = useRef(isPro);
  useEffect(() => {
    if (isPro && !wasPro.current) {
      const id = setTimeout(close, 1200);
      return () => clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro]);

  useEffect(() => () => clearMessage(), [clearMessage]);

  const openLink = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 12) }]}>
        <Pressable
          onPress={close}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
        >
          <Ionicons name="close" size={26} color={C.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons name="lock-open" size={34} color={C.slate} />
          </View>
          <Text style={styles.title}>{t('payTitle')}</Text>
          <Text style={styles.sub}>{t('paySub')}</Text>
        </View>

        {/* ---------- Free vs Full comparison ---------- */}
        <View style={styles.plan}>
          <Text style={styles.planName}>{t('freePlan')}</Text>
          {freeItems.map((item) => (
            <View key={item} style={styles.row}>
              <Ionicons name="checkmark" size={20} color={C.muted} />
              <Text style={styles.rowTextMuted}>{item}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.plan, styles.planFull]}>
          <View style={styles.planHead}>
            <Text style={[styles.planName, { color: C.yellow }]}>{t('fullPlan')}</Text>
            <Text style={styles.price}>{t('payPrice', { price: priceString })}</Text>
          </View>
          {fullItems.map((item) => (
            <View key={item} style={styles.row}>
              <Ionicons name="checkmark-circle" size={20} color={C.yellow} />
              <Text style={styles.rowText}>{item}</Text>
            </View>
          ))}
        </View>

        {/* ---------- Status message ---------- */}
        {message && (
          <Text
            style={[styles.message, { color: message.kind === 'error' ? C.red : C.green }]}
            accessibilityLiveRegion="polite"
          >
            {t(message.key)}
          </Text>
        )}

        {/* ---------- Actions ---------- */}
        {isPro ? (
          <View style={styles.proBox}>
            <Ionicons name="checkmark-circle" size={22} color={C.green} />
            <Text style={styles.proText}>{t('alreadyPro')}</Text>
          </View>
        ) : (
          <Pressable
            style={[styles.unlockBtn, busy && styles.disabled]}
            onPress={purchase}
            disabled={busy}
            accessibilityRole="button"
          >
            {busy ? (
              <ActivityIndicator color={C.slate} />
            ) : (
              <Text style={styles.unlockText}>{t('unlock')}</Text>
            )}
          </Pressable>
        )}

        {/* Required by App Store review: always visible, never hidden behind a purchase */}
        <Pressable
          style={[styles.restoreBtn, busy && styles.disabled]}
          onPress={restore}
          disabled={busy}
          accessibilityRole="button"
        >
          <Text style={styles.restoreText}>{t('restore')}</Text>
        </Pressable>

        <View style={styles.links}>
          <Pressable onPress={() => openLink(PRIVACY_URL)} style={styles.linkBtn} accessibilityRole="link">
            <Text style={styles.link}>{t('privacy')}</Text>
          </Pressable>
          <Text style={styles.dot}>·</Text>
          <Pressable onPress={() => openLink(TERMS_URL)} style={styles.linkBtn} accessibilityRole="link">
            <Text style={styles.link}>{t('terms')}</Text>
          </Pressable>
        </View>

        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
        {isMock && <Text style={styles.mock}>DEV MOCK PRO: purchases are simulated</Text>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  topBar: { paddingHorizontal: 12, alignItems: 'flex-end' },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.slate,
    alignItems: 'center',
    justifyContent: 'center',
  },

  body: { padding: 16, gap: 14 },
  hero: { alignItems: 'center', gap: 8, marginBottom: 6 },
  heroIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: C.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: C.text, fontSize: 26, fontWeight: '800', textAlign: 'center' },
  sub: { color: C.muted, fontSize: 15, textAlign: 'center' },

  plan: { backgroundColor: C.slate, borderRadius: 16, padding: 16, gap: 10 },
  planFull: { borderWidth: 2, borderColor: C.yellow },
  planHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  planName: { color: C.text, fontSize: 17, fontWeight: '800' },
  price: { color: C.text, fontSize: 15, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  rowText: { color: C.text, fontSize: 15, flex: 1, lineHeight: 20 },
  rowTextMuted: { color: C.muted, fontSize: 15, flex: 1, lineHeight: 20 },

  message: { fontSize: 14, fontWeight: '700', textAlign: 'center' },

  unlockBtn: {
    minHeight: 56,
    borderRadius: 14,
    backgroundColor: C.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  unlockText: { color: C.slate, fontSize: 18, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  proBox: {
    minHeight: 56,
    borderRadius: 14,
    backgroundColor: 'rgba(34,197,94,0.14)',
    borderWidth: 1,
    borderColor: C.green,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  proText: { color: C.text, fontSize: 16, fontWeight: '700' },

  restoreBtn: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: C.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  restoreText: { color: C.yellow, fontSize: 16, fontWeight: '700' },

  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 },
  linkBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  link: { color: C.muted, fontSize: 13, textDecorationLine: 'underline' },
  dot: { color: C.muted },

  disclaimer: { color: C.muted, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  mock: { color: C.yellow, fontSize: 11, textAlign: 'center', fontWeight: '700' },
});
