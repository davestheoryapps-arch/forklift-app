import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { PASS_MARK, STORAGE_KEYS } from '@/constants/config';

export type QuizMode = 'practice' | 'exam';

export interface CategoryTally {
  correct: number;
  total: number;
}

export interface QuizAttempt {
  id: string;
  mode: QuizMode;
  /** ISO timestamp */
  date: string;
  total: number;
  correct: number;
  /** Exams only: true if score >= PASS_MARK. null for practice sessions. */
  passed: boolean | null;
  byCategory: Record<string, CategoryTally>;
}

export interface AnswerResult {
  categoryId: string;
  correct: boolean;
questionId?: string;
}
interface StoredScores {
  v: 2;
  /** Newest first, capped at MAX_ATTEMPTS. */
  attempts: QuizAttempt[];
  /** Rolling window of the last MAX_PER_CATEGORY answers per category (1 = correct, 0 = wrong). */
  recent: Record<string, number[]>;
seenIds?: string[];
missedIds?: string[];
}
const MAX_ATTEMPTS = 30;
const MAX_PER_CATEGORY = 50;

const EMPTY: StoredScores = { v: 2, attempts: [], recent: {}, seenIds: [], missedIds: [] };

/* ------------------------------------------------------------------ *
 * Small external store (shared by every screen, no provider needed)
 * ------------------------------------------------------------------ */
let data: StoredScores = EMPTY;
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

// useSyncExternalStore needs a stable snapshot object that changes identity on update.
let snapshot = { data, loaded };

function emit() {
  snapshot = { data, loaded };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getSnapshot = () => snapshot;

function sanitize(raw: unknown): StoredScores {
  if (typeof raw !== 'object' || raw === null) return EMPTY;
  const r = raw as Partial<StoredScores>;
  const attempts = Array.isArray(r.attempts)
    ? r.attempts.filter(
        (a) => a && typeof a.id === 'string' && typeof a.total === 'number' && typeof a.correct === 'number',
      )
    : [];
  const recent: Record<string, number[]> = {};
  if (r.recent && typeof r.recent === 'object') {
    for (const [k, v] of Object.entries(r.recent)) {
      if (Array.isArray(v)) recent[k] = v.filter((n) => n === 0 || n === 1).slice(-MAX_PER_CATEGORY);
    }
  }
 const seenIds = Array.isArray(r.seenIds)
    ? r.seenIds.filter((x): x is string => typeof x === 'string')
    : [];
  const missedIds = Array.isArray(r.missedIds)
    ? r.missedIds.filter((x): x is string => typeof x === 'string')
    : [];
  return { v: 2, attempts: attempts.slice(0, MAX_ATTEMPTS), recent, seenIds, missedIds };
}
function ensureLoaded(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (!loading) {
    loading = (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEYS.scores);
        // If an attempt was recorded before the load finished, keep it (merge, don't overwrite).
        const stored = raw ? sanitize(JSON.parse(raw)) : EMPTY;
        if (data.attempts.length === 0) {
          data = stored;
        } else {
          data = {
            v: 2,
            attempts: [...data.attempts, ...stored.attempts].slice(0, MAX_ATTEMPTS),
            recent: { ...stored.recent, ...data.recent },
          
          seenIds: Array.from(new Set([...(stored.seenIds ?? []), ...(data.seenIds ?? [])])),
       missedIds: Array.from(new Set([...(stored.missedIds ?? []), ...(data.missedIds ?? [])]))};
        }
      } catch {
        /* corrupt or unavailable storage: start fresh */
      }
      loaded = true;
      emit();
    })();
  }
  return loading;
}

async function persist() {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.scores, JSON.stringify(data));
  } catch {
    /* best effort: scores still work in memory this session */
  }
}

/* ------------------------------------------------------------------ *
 * Actions
 * ------------------------------------------------------------------ */
export function recordAttempt(mode: QuizMode, answers: AnswerResult[]): QuizAttempt | null {
  if (answers.length === 0) return null;

  const byCategory: Record<string, CategoryTally> = {};
  let correct = 0;
  for (const a of answers) {
    const t = (byCategory[a.categoryId] ??= { correct: 0, total: 0 });
    t.total += 1;
    if (a.correct) {
      t.correct += 1;
      correct += 1;
    }
  }

  const attempt: QuizAttempt = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    mode,
    date: new Date().toISOString(),
    total: answers.length,
    correct,
    passed: mode === 'exam' ? correct / answers.length >= PASS_MARK : null,
    byCategory,
  };

  const recent = { ...data.recent };
  for (const a of answers) {
    recent[a.categoryId] = [...(recent[a.categoryId] ?? []), a.correct ? 1 : 0].slice(-MAX_PER_CATEGORY);
  }

  
  const seenSet = new Set<string>(data.seenIds ?? []);
  const missedSet = new Set<string>(data.missedIds ?? []);
  for (const a of answers) {
    if (a.questionId) {
      seenSet.add(a.questionId);
      if (a.correct) {
        missedSet.delete(a.questionId);
      } else {
        missedSet.add(a.questionId);
      }
    }
  }

  data = {
    v: 2,
    attempts: [attempt, ...data.attempts].slice(0, MAX_ATTEMPTS),
    recent,
    seenIds: Array.from(seenSet),
    missedIds: Array.from(missedSet),
  };emit();
  void persist();
  return attempt;
}

export async function resetScores() {
  data = EMPTY;
  emit();
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.scores);
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ *
 * Derived values
 * ------------------------------------------------------------------ */
const pct = (arr: number[]) =>
  arr.length === 0 ? null : Math.round((arr.reduce((s, n) => s + n, 0) / arr.length) * 100);

export function useScores() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    void ensureLoaded();
  }, []);

  const { recent, attempts, seenIds = [], missedIds = [] } = snap.data;

  /** 0-100 per category, or null if the user has not answered anything in it yet. */
  const categoryReadiness: Record<string, number | null> = {};
  for (const [id, arr] of Object.entries(recent)) categoryReadiness[id] = pct(arr);

  const overallReadiness = pct(Object.values(recent).flat());

  const exams = attempts.filter((a) => a.mode === 'exam');

  return {
    loaded: snap.loaded,
    attempts,
    lastAttempt: attempts[0] ?? null,
    categoryReadiness,
    overallReadiness,
    bestExamPercent: exams.length
      ? Math.round(Math.max(...exams.map((a) => (a.correct / a.total) * 100)))
      : null,
    examsPassed: exams.filter((a) => a.passed).length,
    recordAttempt,
    resetScores,
    seenIds,
    missedIds,
  };
}
