import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { VideoView, useVideoPlayer } from 'expo-video';
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useTranslation } from 'react-i18next';

import { EMBED_REFERER } from '@/constants/config';
import { useContent } from '@/context/ContentContext';
import { usePro } from '@/hooks/usePro';
import { resolveVideoText } from '@/lib/localize';
import { C } from '@/theme';

type Parsed =
  | { kind: 'direct'; url: string }
  | { kind: 'embed'; embedUrl: string }
  | { kind: 'unsupported' };

/** Works out how to play a URL: direct file, YouTube embed, Vimeo embed, or neither. */
function parseVideoUrl(raw: string): Parsed {
  const url = raw.trim();

  if (/\.(mp4|m4v|mov|m3u8)(\?|#|$)/i.test(url)) return { kind: 'direct', url };

  const yt =
    url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i) ??
    null;
  if (yt) {
    return {
      kind: 'embed',
      embedUrl: `https://www.youtube.com/embed/${yt[1]}?playsinline=1&rel=0&modestbranding=1`,
    };
  }

  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeo) {
    return { kind: 'embed', embedUrl: `https://player.vimeo.com/video/${vimeo[1]}?playsinline=1` };
  }

  return { kind: 'unsupported' };
}

/** Embeds go in an iframe with a baseUrl so YouTube gets a valid referrer (avoids player error 153). */
const embedHtml = (embedUrl: string) => `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style>
</head><body>
<iframe src="${embedUrl}" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>
</body></html>`;

const ALLOWED_PREFIXES = [
  EMBED_REFERER,
  'about:',
  'https://www.youtube.com/embed/',
  'https://www.youtube-nocookie.com/embed/',
  'https://player.vimeo.com/',
];

export default function VideoPlayerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { content, language, showEnglish, setShowEnglish } = useContent();
  const { isPro } = usePro();

  const video = useMemo(() => content.videos.find((v) => v.id === id), [content.videos, id]);
  const parsed = useMemo<Parsed>(
    () => (video ? parseVideoUrl(video.videoUrl) : { kind: 'unsupported' }),
    [video],
  );

  // Direct streaming. Hooks must run every render, so a null source is used for embeds.
  const directUrl = parsed.kind === 'direct' ? parsed.url : null;
  const player = useVideoPlayer(directUrl, (p) => {
    p.loop = false;
  });
  const [playerFailed, setPlayerFailed] = useState(false);
  const [webFailed, setWebFailed] = useState(false);

  useEffect(() => {
    if (!directUrl) return;
    const sub = player.addListener('statusChange', (e) => {
      if (e.status === 'error') setPlayerFailed(true);
    });
    return () => sub.remove();
  }, [player, directUrl]);

  // Locked content: free users go to the paywall instead of seeing the video.
  const locked = !!video && !video.isFree && !isPro;
  useEffect(() => {
    if (locked) router.replace('/paywall');
  }, [locked, router]);

  if (locked) return <View style={styles.screen} />;

  if (!video) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Ionicons name="alert-circle-outline" size={40} color={C.muted} />
        <Text style={styles.muted}>{t('videoUnavailable')}</Text>
      </View>
    );
  }

  const text = resolveVideoText(video, language);
  const english = video.translations.en;
  const isOtherLang = language !== 'en';
  const unavailable = parsed.kind === 'unsupported' || playerFailed || webFailed;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.body}>
      <View style={styles.player}>
        {unavailable ? (
          <View style={styles.center}>
            <Ionicons name="videocam-off-outline" size={40} color={C.muted} />
            <Text style={styles.muted}>{t('videoUnavailable')}</Text>
          </View>
        ) : parsed.kind === 'direct' ? (
          <VideoView
            player={player}
            style={styles.fill}
            nativeControls
            fullscreenOptions={{ enable: true }}
            allowsPictureInPicture
            contentFit="contain"
          />
        ) : parsed.kind === 'embed' ? (
          <WebView
            style={styles.fill}
            source={{ html: embedHtml(parsed.embedUrl), baseUrl: EMBED_REFERER }}
            originWhitelist={['https://*', 'about:*']}
            allowsFullscreenVideo
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction
            javaScriptEnabled
            domStorageEnabled
            setSupportMultipleWindows={false}
            onError={() => setWebFailed(true)}
            onHttpError={() => setWebFailed(true)}
            // Keep the embed on its player; block any navigation away from it.
            onShouldStartLoadWithRequest={(req) =>
              req.isTopFrame === false || ALLOWED_PREFIXES.some((p) => req.url.startsWith(p))
            }
          />
        ) : null}
      </View>

      <View style={styles.info}>
        <Text style={styles.title}>{text.title}</Text>
        {!!text.summary && <Text style={styles.summary}>{text.summary}</Text>}

        {isOtherLang && (
          <>
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>{t('showEnglish')}</Text>
              <Switch
                value={showEnglish}
                onValueChange={setShowEnglish}
                trackColor={{ false: C.slateLight, true: C.yellow }}
                thumbColor={C.text}
                accessibilityLabel={t('showEnglish')}
              />
            </View>

            {showEnglish && (
              <View style={styles.englishBox}>
                <Text style={styles.englishTag}>{t('englishOriginal')}</Text>
                <Text style={styles.englishTitle}>{english.title}</Text>
                {!!english.summary && <Text style={styles.englishSummary}>{english.summary}</Text>}
              </View>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  body: { paddingBottom: 32 },
  fill: { flex: 1 },
  muted: { color: C.muted, fontSize: 15 },

  player: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' },

  info: { padding: 16, gap: 12 },
  title: { color: C.text, fontSize: 20, fontWeight: '800', lineHeight: 26 },
  summary: { color: C.muted, fontSize: 15, lineHeight: 22 },

  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: C.slate,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 52,
    marginTop: 4,
  },
  toggleLabel: { color: C.text, fontSize: 14, fontWeight: '600', flex: 1 },

  englishBox: {
    borderLeftWidth: 3,
    borderLeftColor: C.yellow,
    paddingLeft: 12,
    gap: 4,
  },
  englishTag: {
    color: C.yellow,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  englishTitle: { color: C.text, fontSize: 14, fontWeight: '600' },
  englishSummary: { color: C.muted, fontSize: 13, lineHeight: 19 },
});
