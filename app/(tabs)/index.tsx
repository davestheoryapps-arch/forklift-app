import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { ComponentProps, useCallback, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useContent } from '@/context/ContentContext';
import { useScores } from '@/hooks/useScores';
import { resolveCategoryTitle } from '@/lib/localize';
import { C } from '@/theme';

type MciName = ComponentProps<typeof MaterialCommunityIcons>['name'];
const GLYPHS = MaterialCommunityIcons.glyphMap as Record<string, number>;
const iconFor = (name: string): MciName =>
  (GLYPHS[name] ? name : 'help-circle-outline') as MciName;

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    content,
    language,
    setLanguage,
    languages,
    justUpdated,
    dismissUpdateBanner,
    refresh,
  } = useContent();
  const { overallReadiness, categoryReadiness } = useScores();

  const [menuOpen, setMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const currentLabel = languages.find((l) => l.code === language)?.label ?? 'English';

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const startQuiz = (mode: 'practice' | 'exam', categoryId?: string) =>
    router.push({
      pathname: '/quiz',
      params: categoryId ? { mode, categoryId } : { mode },
    });

  const pct = overallReadiness;
  const barColor = pct !== null && pct >= 80 ? C.green : C.yellow;

  return (
    <View style={styles.screen}>
      {/* ---------- Header with language dropdown ---------- */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.brand}>
          <MaterialCommunityIcons name="forklift" size={28} color={C.yellow} />
          <Text style={styles.brandText} numberOfLines={1}>
            Forklift Theory
          </Text>
        </View>

        <Pressable
          style={styles.langButton}
          onPress={() => setMenuOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t('language')}
          accessibilityValue={{ text: currentLabel }}
        >
          <Ionicons name="language" size={18} color={C.yellow} />
          <Text style={styles.langButtonText} numberOfLines={1}>
            {language.toUpperCase()}
          </Text>
          <Ionicons name="chevron-down" size={16} color={C.muted} />
        </Pressable>
      </View>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)}>
          <View style={[styles.menu, { top: insets.top + 60 }]}>
            <Text style={styles.menuTitle}>{t('language')}</Text>
            {languages.map((l) => {
              const selected = l.code === language;
              return (
                <Pressable
                  key={l.code}
                  style={[styles.menuItem, selected && styles.menuItemSelected]}
                  onPress={() => {
                    setLanguage(l.code);
                    setMenuOpen(false);
                  }}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.menuItemText, selected && styles.menuItemTextSelected]}>
                    {l.label}
                  </Text>
                  {selected && <Ionicons name="checkmark" size={20} color={C.yellow} />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>

      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.yellow} />
        }
      >
        {/* ---------- Subtle "content updated" banner ---------- */}
        {justUpdated && (
          <Pressable style={styles.banner} onPress={dismissUpdateBanner} accessibilityRole="alert">
            <Ionicons name="checkmark-circle" size={18} color={C.green} />
            <Text style={styles.bannerText}>{t('updatedBanner')}</Text>
          </Pressable>
        )}

        {/* ---------- Readiness ---------- */}
        <View style={styles.card}>
          <View style={styles.readinessRow}>
            <Text style={styles.cardLabel}>{t('readiness')}</Text>
            <Text style={styles.version}>{t('contentVersion', { version: content.version })}</Text>
          </View>
          <Text style={styles.bigPct}>{pct === null ? '—' : `${pct}%`}</Text>
          <View style={styles.track} accessibilityRole="progressbar">
            <View
              style={[styles.fill, { width: `${pct ?? 0}%`, backgroundColor: barColor }]}
            />
          </View>
          {pct === null && <Text style={styles.hint}>{t('readinessEmpty')}</Text>}
        </View>

        {/* ---------- Actions ---------- */}
        <Pressable
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          onPress={() => startQuiz('practice')}
          accessibilityRole="button"
        >
          <MaterialCommunityIcons name="lightning-bolt" size={24} color={C.slate} />
          <Text style={styles.primaryBtnText}>{t('quickPractice')}</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          onPress={() => startQuiz('exam')}
          accessibilityRole="button"
        >
          <MaterialCommunityIcons name="clipboard-text-clock" size={24} color={C.yellow} />
          <Text style={styles.secondaryBtnText}>{t('fullMock')}</Text>
        </Pressable>

        {/* ---------- Categories ---------- */}
        <Text style={styles.sectionTitle}>{t('categories')}</Text>
        {content.categories.map((cat) => {
          const score = categoryReadiness[cat.id] ?? null;
          return (
            <Pressable
              key={cat.id}
              style={({ pressed }) => [styles.catCard, pressed && styles.pressed]}
              onPress={() => startQuiz('practice', cat.id)}
              accessibilityRole="button"
            >
              <View style={styles.catIcon}>
                <MaterialCommunityIcons name={iconFor(cat.icon)} size={26} color={C.yellow} />
              </View>
              <View style={styles.catText}>
                <Text style={styles.catTitle}>{resolveCategoryTitle(cat, language)}</Text>
                <View style={styles.trackSmall}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${score ?? 0}%`,
                        backgroundColor: score !== null && score >= 80 ? C.green : C.yellow,
                      },
                    ]}
                  />
                </View>
              </View>
              <Text style={styles.catPct}>{score === null ? '—' : `${score}%`}</Text>
              <Ionicons name="chevron-forward" size={20} color={C.muted} />
            </Pressable>
          );
        })}

        {/* ---------- Disclaimer ---------- */}
        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },

  header: {
    backgroundColor: C.slate,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 2,
    borderBottomColor: C.yellow,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  brandText: { color: C.text, fontSize: 20, fontWeight: '800' },
  langButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.slateLight,
  },
  langButtonText: { color: C.text, fontSize: 14, fontWeight: '700' },

  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  menu: {
    position: 'absolute',
    right: 16,
    width: 250,
    backgroundColor: C.slate,
    borderRadius: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: C.slateLight,
  },
  menuTitle: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  menuItem: {
    minHeight: 48,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuItemSelected: { backgroundColor: 'rgba(245,158,11,0.12)' },
  menuItemText: { color: C.text, fontSize: 16 },
  menuItemTextSelected: { color: C.yellow, fontWeight: '700' },

  body: { padding: 16, gap: 14, paddingBottom: 32 },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(34,197,94,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.4)',
  },
  bannerText: { color: C.text, fontSize: 13, flex: 1 },

  card: { backgroundColor: C.slate, borderRadius: 16, padding: 16, gap: 8 },
  readinessRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardLabel: { color: C.muted, fontSize: 13, fontWeight: '700', textTransform: 'uppercase' },
  version: { color: C.muted, fontSize: 12 },
  bigPct: { color: C.text, fontSize: 44, fontWeight: '800' },
  hint: { color: C.muted, fontSize: 13 },
  track: { height: 10, borderRadius: 5, backgroundColor: C.bg, overflow: 'hidden' },
  trackSmall: { height: 6, borderRadius: 3, backgroundColor: C.bg, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },

  primaryBtn: {
    minHeight: 56,
    borderRadius: 14,
    backgroundColor: C.yellow,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primaryBtnText: { color: C.slate, fontSize: 17, fontWeight: '800', flexShrink: 1, textAlign: 'center' },
  secondaryBtn: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: C.yellow,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  secondaryBtnText: { color: C.yellow, fontSize: 16, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.8 },

  sectionTitle: { color: C.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  catCard: {
    backgroundColor: C.slate,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  catIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catText: { flex: 1, gap: 8 },
  catTitle: { color: C.text, fontSize: 15, fontWeight: '700' },
  catPct: { color: C.text, fontSize: 15, fontWeight: '700', minWidth: 40, textAlign: 'right' },

  disclaimer: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 16,
    paddingHorizontal: 8,
  },
});
