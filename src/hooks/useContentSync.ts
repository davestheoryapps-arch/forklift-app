import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import defaultContentJson from '../../assets/data/defaultContent.json';
import { FETCH_TIMEOUT_MS, REMOTE_CONTENT_URL, STORAGE_KEYS } from '@/constants/config';
import { validateContentPack } from '@/lib/validateContent';
import { ContentPack, ContentSource } from '@/types/content';

const BUNDLED = defaultContentJson as unknown as ContentPack;
const BANNER_MS = 5000;

export interface ContentSyncState {
  content: ContentPack;
  source: ContentSource;
  /** Show the "Updated with latest UK HSE training content" banner. */
  justUpdated: boolean;
  dismissUpdateBanner: () => void;
  /** Re-run the remote check (e.g. pull-to-refresh). Never throws. */
  refresh: () => Promise<void>;
}

async function loadCached(): Promise<ContentPack | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.content);
    if (!raw) return null;
    const result = validateContentPack(JSON.parse(raw));
    return result.ok ? result.data : null;
  } catch {
    return null;
  }
}

async function fetchRemote(): Promise<ContentPack | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(REMOTE_CONTENT_URL, {
      signal: controller.signal,
      headers: { 'Cache-Control': 'no-cache', Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const result = validateContentPack(await res.json());
    return result.ok ? result.data : null;
  } catch {
    return null; // offline, timeout, bad JSON: fail silently
  } finally {
    clearTimeout(timer);
  }
}

export function useContentSync(): ContentSyncState {
  const [content, setContent] = useState<ContentPack>(BUNDLED);
  const [source, setSource] = useState<ContentSource>('bundled');
  const [justUpdated, setJustUpdated] = useState(false);

  // Mirrors state so refresh() always compares against the latest version.
  const currentVersion = useRef(BUNDLED.version);
  const mounted = useRef(true);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissUpdateBanner = useCallback(() => {
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    setJustUpdated(false);
  }, []);

  const syncRemote = useCallback(async () => {
    const remote = await fetchRemote();
    if (!mounted.current || !remote) return;
    if (remote.version <= currentVersion.current) return;

    try {
      await AsyncStorage.multiSet([
        [STORAGE_KEYS.content, JSON.stringify(remote)],
        [STORAGE_KEYS.contentVersion, String(remote.version)],
      ]);
    } catch {
      // Cache write failed: still use the fresh content for this session.
    }
    if (!mounted.current) return;

    currentVersion.current = remote.version;
    setContent(remote);
    setSource('remote');
    setJustUpdated(true);
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setJustUpdated(false), BANNER_MS);
  }, []);

  useEffect(() => {
    mounted.current = true;

    (async () => {
      // 1. Cached vs bundled: take whichever is newer (an app update may ship newer bundled data).
      const cached = await loadCached();
      if (!mounted.current) return;
      if (cached && cached.version > BUNDLED.version) {
        currentVersion.current = cached.version;
        setContent(cached);
        setSource('cached');
      }
      // 2. Silent remote check.
      await syncRemote();
    })();

    return () => {
      mounted.current = false;
      if (bannerTimer.current) clearTimeout(bannerTimer.current);
    };
  }, [syncRemote]);

  return { content, source, justUpdated, dismissUpdateBanner, refresh: syncRemote };
}
