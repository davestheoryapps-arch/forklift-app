import {
  Category,
  DEFAULT_LANG,
  LangCode,
  Question,
  QuestionText,
  ResolvedQuestion,
  Video,
  VideoText,
} from '@/types/content';

const nonEmpty = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0;

export function resolveCategoryTitle(cat: Category, lang: LangCode): string {
  const t = lang !== DEFAULT_LANG ? cat.titles[lang] : undefined;
  return nonEmpty(t) ? t : cat.titles.en;
}

/** Per-field fallback: a missing summary in Polish still shows the Polish title. */
export function resolveVideoText(video: Video, lang: LangCode): VideoText {
  const en = video.translations.en;
  const loc = lang !== DEFAULT_LANG ? video.translations[lang] : undefined;
  return {
    title: nonEmpty(loc?.title) ? loc!.title : en.title,
    summary: nonEmpty(loc?.summary) ? loc!.summary : en.summary,
  };
}

/**
 * Question + options are treated as one atomic unit (so correctIndex always matches).
 * If the translation is missing, incomplete, or has a different option count than
 * English, the whole question falls back to English. The explanation falls back
 * independently.
 */
export function resolveQuestion(q: Question, lang: LangCode): ResolvedQuestion {
  const en = q.translations.en;
  const loc = lang !== DEFAULT_LANG ? q.translations[lang] : undefined;

  const locUsable =
    !!loc &&
    nonEmpty(loc.question) &&
    Array.isArray(loc.options) &&
    loc.options.length === en.options.length &&
    loc.options.every(nonEmpty);

  const base: QuestionText = locUsable ? loc! : en;
  const text: QuestionText = {
    question: base.question,
    options: base.options,
    explanation: locUsable && nonEmpty(loc!.explanation) ? loc!.explanation : en.explanation,
  };

  return {
    text,
    english: en,
    isFallback: lang !== DEFAULT_LANG && !locUsable,
  };
}
