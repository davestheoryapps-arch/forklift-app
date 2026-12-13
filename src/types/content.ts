export const LANG_CODES = ['en', 'pl', 'ro', 'lt', 'bg', 'es'] as const;
export type LangCode = (typeof LANG_CODES)[number];
export const DEFAULT_LANG: LangCode = 'en';

/** English is mandatory; every other language is optional and falls back to English. */
export type Localized<T> = { en: T } & Partial<Record<Exclude<LangCode, 'en'>, T>>;

export interface SupportedLanguage {
  code: LangCode;
  label: string;
}

export interface Category {
  id: string;
  icon: string;
  titles: Localized<string>;
}

export interface VideoText {
  title: string;
  summary: string;
}

export interface Video {
  id: string;
  categoryId: string;
  durationSeconds: number;
  /** YouTube / Vimeo page URL or direct .mp4 URL */
  videoUrl: string;
  thumbnailUrl?: string | null;
  isFree: boolean;
  translations: Localized<VideoText>;
}

export interface QuestionText {
  question: string;
  options: string[];
  explanation: string;
}

export interface Question {
  id: string;
  categoryId: string;
  imageUrl: string | null;
  correctIndex: number;
  isFree: boolean;
  translations: Localized<QuestionText>;
}

export interface ContentPack {
  version: number;
  lastUpdated: string;
  regulatoryNote: string;
  supportedLanguages: SupportedLanguage[];
  categories: Category[];
  videos: Video[];
  questions: Question[];
}

/** What the UI actually renders after fallback resolution. */
export interface ResolvedQuestion {
  text: QuestionText;
  /** Official English wording, for the "Show English Original Underneath" toggle. */
  english: QuestionText;
  /** True when the selected language was missing/invalid and English was used. */
  isFallback: boolean;
}

export type ContentSource = 'bundled' | 'cached' | 'remote';
