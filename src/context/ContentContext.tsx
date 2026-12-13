import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '@/constants/config';
import { ContentSyncState, useContentSync } from '@/hooks/useContentSync';
import i18n from '@/i18n';
import { DEFAULT_LANG, LANG_CODES, LangCode, SupportedLanguage } from '@/types/content';

interface ContentContextValue extends ContentSyncState {
  /** Active language. Always a code present in `languages`. */
  language: LangCode;
  setLanguage: (code: LangCode) => void;
  /** Languages for the dropdown (from the content JSON, validated). */
  languages: SupportedLanguage[];
  /** "Show English Original Underneath" toggle (persisted). */
  showEnglish: boolean;
  setShowEnglish: (value: boolean) => void;
  /** True once saved preferences have been read from AsyncStorage. */
  prefsLoaded: boolean;
}

const FALLBACK_LANGUAGES: SupportedLanguage[] = [
  { code: 'en', label: 'English' },
  { code: 'pl', label: 'Polski (Polish)' },
  { code: 'ro', label: 'Română (Romanian)' },
  { code: 'lt', label: 'Lietuvių (Lithuanian)' },
  { code: 'bg', label: 'Български (Bulgarian)' },
  { code: 'es', label: 'Español (Spanish)' },
];

const isLang = (v: unknown): v is LangCode =>
  typeof v === 'string' && (LANG_CODES as readonly string[]).includes(v);

const ContentContext = createContext<ContentContextValue | null>(null);

export function ContentProvider({ children }: { children: React.ReactNode }) {
  const sync = useContentSync();

  // First launch: English. A saved choice replaces it once it has been read.
  const [savedLanguage, setSavedLanguage] = useState<LangCode>(DEFAULT_LANG);
  const [showEnglish, setShowEnglishState] = useState(false);
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const entries = await AsyncStorage.multiGet([STORAGE_KEYS.language, STORAGE_KEYS.showEnglish]);
        if (cancelled) return;
        const lang = entries[0]?.[1];
        const show = entries[1]?.[1];
        if (isLang(lang)) setSavedLanguage(lang);
        if (show === 'true') setShowEnglishState(true);
      } catch {
        /* unreadable storage: stay on defaults */
      }
      if (!cancelled) setPrefsLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const languages = useMemo<SupportedLanguage[]>(() => {
    const fromContent = (sync.content.supportedLanguages ?? []).filter((l) => isLang(l?.code));
    const list = fromContent.length > 0 ? fromContent : FALLBACK_LANGUAGES;
    // English must always be selectable.
    return list.some((l) => l.code === 'en') ? list : [FALLBACK_LANGUAGES[0], ...list];
  }, [sync.content.supportedLanguages]);

  // If a content update drops the saved language, quietly use English.
  const language: LangCode = languages.some((l) => l.code === savedLanguage)
    ? savedLanguage
    : DEFAULT_LANG;

  // Keep i18next in step with the active language (covers restore, change, and removal).
  useEffect(() => {
    if (i18n.language !== language) void i18n.changeLanguage(language);
  }, [language]);

  const setLanguage = useCallback((code: LangCode) => {
    setSavedLanguage(code);
    void i18n.changeLanguage(code);
    AsyncStorage.setItem(STORAGE_KEYS.language, code).catch(() => {});
  }, []);

  const setShowEnglish = useCallback((value: boolean) => {
    setShowEnglishState(value);
    AsyncStorage.setItem(STORAGE_KEYS.showEnglish, String(value)).catch(() => {});
  }, []);

  const value = useMemo<ContentContextValue>(
    () => ({
      ...sync,
      language,
      setLanguage,
      languages,
      showEnglish,
      setShowEnglish,
      prefsLoaded,
    }),
    [sync, language, setLanguage, languages, showEnglish, setShowEnglish, prefsLoaded],
  );

  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}

export function useContent(): ContentContextValue {
  const ctx = useContext(ContentContext);
  if (!ctx) throw new Error('useContent must be used inside <ContentProvider>');
  return ctx;
}
