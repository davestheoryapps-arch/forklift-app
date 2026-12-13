import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { ComponentProps, useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useContent } from '@/context/ContentContext';
import { usePro } from '@/hooks/usePro';
import { resolveCategoryTitle, resolveVideoText } from '@/lib/localize';
import { C } from '@/theme';
import { Video } from '@/types/content';

type MciName = ComponentProps<typeof MaterialCommunityIcons>['name'];
const GLYPHS = MaterialCommunityIcons.glyphMap as Record<string, number>;
const iconFor = (name: string): MciName =>
  (GLYPHS[name] ? name : 'help-circle-outline') as MciName;

export default function VideosScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { content, language } = useContent();
  const { isPro } = usePro();

  // Group videos by category, keeping the category order from the content file.
  const groups = useMemo(
    () =>
      content.categories
        .map((cat) => ({ cat, videos: content.videos.filter((v) => v.categoryId === cat.id) }))
        .filter((g) => g.videos.length > 0),
    [content],
  );

  const open = (v: Video) => {
    if (!v.isFree && !isPro) {
      router.push('/paywall');
    } else {
      router.push({ pathname: '/video/[id]', params: { id: v.id } });
    }
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.headerTitle}>{t('tabVideos')}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {groups.map(({ cat, videos }) => (
          <View key={cat.id} style={styles.group}>
            <View style={styles.groupHeader}>
              <MaterialCommunityIcons name={iconFor(cat.icon)} size={22} color={C.yellow} />
              <Text style={styles.groupTitle}>{resolveCategoryTitle(cat, language)}</Text>
            </View>

            {videos.map((v) => {
              const text = resolveVideoText(v, language);
              const locked = !v.isFree && !isPro;
              const mins = Math.max(1, Math.ceil(v.durationSeconds / 60));

              return (
                <Pressable
                  key={v.id}
                  style={({ pressed }) => [styles.item, pressed && styles.pressed]}
                  onPress={() => open(v)}
                  accessibilityRole="button"
                  accessibilityLabel={`${text.title}${locked ? `, ${t('locked')}` : ''}`}
                >
                  <View style={styles.thumbWrap}>
                    {v.thumbnailUrl ? (
                      <Image source={{ uri: v.thumbnailUrl }} style={styles.thumb} resizeMode="cover" />
                    ) : (
                      <View style={[styles.thumb, styles.thumbPlaceholder]}>
                        <Ionicons name="play" size={28} color={C.yellow} />
                      </View>
                    )}
                    {locked && (
                      <View style={styles.lockOverlay}>
                        <Ionicons name="lock-closed" size={22} color={C.yellow} />
                      </View>
                    )}
                  </View>

                  <View style={styles.itemText}>
                    <Text style={styles.itemTitle} numberOfLines={2}>
                      {text.title}
                    </Text>
                    {!!text.summary && (
                      <Text style={styles.itemSummary} numberOfLines={3}>
                        {text.summary}
                      </Text>
                    )}
                    <View style={styles.metaRow}>
                      <Ionicons name="time-outline" size={14} color={C.muted} />
                      <Text style={styles.meta}>{t('minutes', { count: mins })}</Text>
                      {locked && (
                        <View style={styles.badge}>
                          <Ionicons name="lock-closed" size={11} color={C.slate} />
                          <Text style={styles.badgeText}>{t('locked')}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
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
    borderBottomWidth: 2,
    borderBottomColor: C.yellow,
  },
  headerTitle: { color: C.text, fontSize: 20, fontWeight: '800' },

  body: { padding: 16, gap: 22, paddingBottom: 32 },
  group: { gap: 10 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  groupTitle: { color: C.text, fontSize: 17, fontWeight: '800', flexShrink: 1 },

  item: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: C.slate,
    borderRadius: 14,
    padding: 10,
  },
  pressed: { opacity: 0.8 },
  thumbWrap: { width: 112, height: 84, borderRadius: 10, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  thumbPlaceholder: { backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  lockOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15,23,42,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: { flex: 1, gap: 4 },
  itemTitle: { color: C.text, fontSize: 15, fontWeight: '700' },
  itemSummary: { color: C.muted, fontSize: 13, lineHeight: 18 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  meta: { color: C.muted, fontSize: 12 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.yellow,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 6,
  },
  badgeText: { color: C.slate, fontSize: 11, fontWeight: '800' },
});
