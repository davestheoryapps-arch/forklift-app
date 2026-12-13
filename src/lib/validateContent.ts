import { ContentPack } from '@/types/content';

export type ValidationResult =
  | { ok: true; data: ContentPack }
  | { ok: false; reason: string };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/**
 * Basic structural validation. Deliberately strict on things that would crash the UI
 * or break scoring (missing English text, bad correctIndex, orphaned categoryId),
 * and lenient on missing non-English translations (handled by fallback helpers).
 */
export function validateContentPack(input: unknown): ValidationResult {
  if (!isObj(input)) return { ok: false, reason: 'root is not an object' };

  const { version, categories, videos, questions, supportedLanguages } = input;

  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, reason: 'version must be a positive integer' };
  }
  if (!Array.isArray(categories) || !Array.isArray(videos) || !Array.isArray(questions)) {
    return { ok: false, reason: 'categories, videos and questions must be arrays' };
  }
  if (!Array.isArray(supportedLanguages)) {
    return { ok: false, reason: 'supportedLanguages must be an array' };
  }

  const categoryIds = new Set<string>();
  for (const c of categories) {
    if (!isObj(c) || !isStr(c.id) || !isObj(c.titles) || !isStr(c.titles.en)) {
      return { ok: false, reason: 'category missing id or English title' };
    }
    categoryIds.add(c.id);
  }

  for (const v of videos) {
    if (
      !isObj(v) ||
      !isStr(v.id) ||
      !isStr(v.videoUrl) ||
      typeof v.isFree !== 'boolean' ||
      !categoryIds.has(v.categoryId as string) ||
      !isObj(v.translations) ||
      !isObj(v.translations.en) ||
      !isStr(v.translations.en.title)
    ) {
      return { ok: false, reason: `invalid video ${isObj(v) ? String(v.id) : '?'}` };
    }
  }

  const seen = new Set<string>();
  for (const q of questions) {
    const id = isObj(q) ? String(q.id) : '?';
    if (!isObj(q) || !isStr(q.id) || seen.has(q.id)) {
      return { ok: false, reason: `invalid or duplicate question ${id}` };
    }
    seen.add(q.id);

    const en = isObj(q.translations) ? q.translations.en : undefined;
    if (
      !categoryIds.has(q.categoryId as string) ||
      typeof q.isFree !== 'boolean' ||
      !isObj(en) ||
      !isStr(en.question) ||
      !isStr(en.explanation) ||
      !Array.isArray(en.options) ||
      en.options.length < 2 ||
      !en.options.every(isStr) ||
      typeof q.correctIndex !== 'number' ||
      !Number.isInteger(q.correctIndex) ||
      q.correctIndex < 0 ||
      q.correctIndex >= en.options.length
    ) {
      return { ok: false, reason: `invalid question ${id}` };
    }
  }

  return { ok: true, data: input as unknown as ContentPack };
}
