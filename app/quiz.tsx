import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { EXAM_COUNT, PASS_MARK, PRACTICE_COUNT } from '@/constants/config';
import { useContent } from '@/context/ContentContext';
import { usePro } from '@/hooks/usePro';
import { QuizMode, useScores } from '@/hooks/useScores';
import { resolveQuestion } from '@/lib/localize';
import { C } from '@/theme';
import { Question } from '@/types/content';

/* ------------------------------------------------------------------ *
- Session building
- ------------------------------------------------------------------ */
function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface Session {
  questions: Question[];
  /** Questions in scope that this (free) user cannot see. Always 0 for Pro. */
  lockedCount: number;
}

function buildSession(
  all: Question[],
  categoryId: string | undefined,
  isPro: boolean,
  mode: QuizMode,
  seenIds: string[] = [],
): Session {
  const scoped = categoryId ? all.filter((q) => q.categoryId === categoryId) : all;
  const pool = isPro ? scoped : scoped.filter((q) => q.isFree);
  const count = mode === 'exam' ? EXAM_COUNT : PRACTICE_COUNT;

  const uniquePool = Array.from(new Map(pool.map((q) => [q.id, q])).values());

  // Free users always get the fixed set of 25 free questions in the mock exam
  if (!isPro && mode === 'exam') {
    return {
      questions: uniquePool.slice(0, count),
      lockedCount: scoped.length - uniquePool.length,
    };
  }

  const seenSet = new Set(seenIds);
  const unseen = shuffle(uniquePool.filter((q) => !seenSet.has(q.id)));
  const seen = shuffle(uniquePool.filter((q) => seenSet.has(q.id)));
  const ordered = [...unseen, ...seen];

  return {
    questions: ordered.slice(0, count),
    lockedCount: scoped.length - uniquePool.length,
  };
}

/* ------------------------------------------------------------------ *
- Screen: builds the session, handles the empty state
- ------------------------------------------------------------------ */
export default function QuizScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; categoryId?: string }>();
  const mode: QuizMode = params.mode === 'exam' ? 'exam' : 'practice';
  const { content } = useContent();
  const { isPro } = usePro();
const { seenIds } = useScores();
  const [session, setSession] = useState<Session>(() =>
  buildSession(content.questions, params.categoryId, isPro, mode, seenIds),
  );
  const [runId, setRunId] = useState(0);

  const restart = () => {
    setSession(buildSession(content.questions, params.categoryId, isPro, mode, seenIds));
    setRunId((n) => n + 1);
  };

  // If the user unlocks Pro (via the banner -> paywall), rebuild with the full question pool.
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    restart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro]);

  const title = mode === 'exam' ? t('exam') : t('practice');

  if (session.questions.length === 0) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Stack.Screen options={{ title }} />
        <Ionicons name="help-circle-outline" size={44} color={C.muted} />
        <Text style={styles.muted}>{t('noQuestions')}</Text>
        {session.lockedCount > 0 && <UnlockBanner onPress={() => router.push('/paywall')} />}
        <Pressable style={styles.secondaryBtn} onPress={() => router.replace('/')}>
          <Text style={styles.secondaryBtnText}>{t('backHome')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      <Runner
        key={runId}
        questions={session.questions}
        mode={mode}
        lockedCount={session.lockedCount}
        onRestart={restart}
      />
    </>
  );
}

/* ------------------------------------------------------------------ *
- Small shared pieces
- ------------------------------------------------------------------ */
function UnlockBanner({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable style={styles.unlockBanner} onPress={onPress} accessibilityRole="button">
      <Ionicons name="lock-closed" size={18} color={C.slate} />
      <Text style={styles.unlockText}>{t('unlockMore')}</Text>
      <Ionicons name="chevron-forward" size={18} color={C.slate} />
    </Pressable>
  );
}

function EnglishToggle() {
  const { t } = useTranslation();
  const { language, showEnglish, setShowEnglish } = useContent();
  if (language === 'en') return null;
  return (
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
  );
}

/* ------------------------------------------------------------------ *
- The running quiz / exam
- ------------------------------------------------------------------ */
interface RunnerProps {
  questions: Question[];
  mode: QuizMode;
  lockedCount: number;
  onRestart: () => void;
}

function Runner({ questions, mode, lockedCount, onRestart }: RunnerProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, showEnglish } = useContent();
  const { recordAttempt } = useScores();

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [finished, setFinished] = useState(false);
  const recorded = useRef(false);

  const resolved = useMemo(
    () => questions.map((q) => resolveQuestion(q, language)),
    [questions, language],
  );
  const showEng = language !== 'en' && showEnglish;

  const finish = () => {
    if (!recorded.current) {
      recorded.current = true;
      recordAttempt(
        mode,
        questions.map((q, i) => ({
        questionId: q.id,
        categoryId: q.categoryId,
        correct: answers[i] === q.correctIndex,
      })),
      );
    setFinished(true);
  };
};
  /* ---------------- Summary (+ review in exam mode) ---------------- */
  if (finished) {
    const total = questions.length;
    const correct = questions.filter((q, i) => answers[i] === q.correctIndex).length;
    const pct = Math.round((correct / total) * 100);
    const passed = mode === 'exam' ? correct / total >= PASS_MARK : null;

    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.body, { paddingBottom: Math.max(32, insets.bottom + 24) }]}
      >
        <View style={styles.summaryCard}>
          {passed !== null && (
            <>
              <Ionicons
                name={passed ? 'checkmark-circle' : 'close-circle'}
                size={64}
                color={passed ? C.green : C.red}
              />
              <Text style={[styles.verdict, { color: passed ? C.green : C.red }]}>
                {passed ? t('passed') : t('failed')}
              </Text>
            </>
          )}
          <Text style={styles.bigPct}>{pct}%</Text>
          <Text style={styles.scoreLine}>{t('scoreLine', { correct, total, pct })}</Text>
          {mode === 'exam' && <Text style={styles.muted}>{t('passMark')}</Text>}
        </View>

        {lockedCount > 0 && <UnlockBanner onPress={() => router.push('/paywall')} />}

        <Pressable style={styles.primaryBtn} onPress={onRestart} accessibilityRole="button">
          <Ionicons name="refresh" size={20} color={C.slate} />
          <Text style={styles.primaryBtnText}>{t('tryAgain')}</Text>
        </Pressable>
        <Pressable
          style={styles.secondaryBtn}
          onPress={() => router.replace('/')}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryBtnText}>{t('backHome')}</Text>
        </Pressable>

        {mode === 'exam' && (
          <>
            <Text style={styles.sectionTitle}>{t('review')}</Text>
            <EnglishToggle />
            {questions.map((q, i) => {
              const r = resolved[i];
              const picked = answers[i];
              const ok = picked === q.correctIndex;
              const eng = showEng && !r.isFallback;
              return (
                <View key={q.id} style={styles.reviewCard}>
                  <View style={styles.reviewHead}>
                    <Ionicons
                      name={ok ? 'checkmark-circle' : 'close-circle'}
                      size={22}
                      color={ok ? C.green : C.red}
                    />
                    <Text style={styles.reviewNum}>
                      {t('questionOf', { current: i + 1, total })}
                    </Text>
                  </View>
                  <Text style={styles.questionText}>{r.text.question}</Text>
                  {eng && <Text style={styles.englishSmall}>{r.english.question}</Text>}

                  <Text style={styles.reviewLabel}>{t('yourAnswer')}</Text>
                  <Text style={[styles.reviewAnswer, { color: ok ? C.green : C.red }]}>
                    {picked === null ? t('notAnswered') : r.text.options[picked]}
                  </Text>
                  {eng && picked !== null && (
                    <Text style={styles.englishSmall}>{r.english.options[picked]}</Text>
                  )}

                  {!ok && (
                    <>
                      <Text style={styles.reviewLabel}>{t('correctAnswer')}</Text>
                      <Text style={[styles.reviewAnswer, { color: C.green }]}>
                        {r.text.options[q.correctIndex]}
                      </Text>
                      {eng && (
                        <Text style={styles.englishSmall}>{r.english.options[q.correctIndex]}</Text>
                      )}
                    </>
                  )}

                  <Text style={styles.reviewLabel}>{t('explanation')}</Text>
                  <Text style={styles.explanationText}>{r.text.explanation}</Text>
                  {eng && <Text style={styles.englishSmall}>{r.english.explanation}</Text>}
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    );
  }

  /* ---------------- Current question ---------------- */
  const q = questions[index];
  const r = resolved[index];
  const sel = answers[index];
  const revealed = mode === 'practice' && sel !== null;
  const isLast = index === questions.length - 1;
  const eng = showEng && !r.isFallback;
  const answeredCorrectly = sel === q.correctIndex;

  const select = (i: number) => {
    if (revealed) return; // practice: first answer locks in
    setAnswers((prev) => prev.map((a, k) => (k === index ? i : a)));
  };

  const next = () => (isLast ? finish() : setIndex(index + 1));

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.progressWrap}>
          <Text style={styles.progressText}>
            {t('questionOf', { current: index + 1, total: questions.length })}
          </Text>
          <View style={styles.track}>
            <View
              style={[styles.fill, { width: `${((index + 1) / questions.length) * 100}%` }]}
            />
          </View>
        </View>

        {lockedCount > 0 && <UnlockBanner onPress={() => router.push('/paywall')} />}
        <EnglishToggle />

        {q.imageUrl ? (
          <Image source={{ uri: q.imageUrl }} style={styles.diagram} resizeMode="contain" />
        ) : null}

        <Text style={styles.questionText}>{r.text.question}</Text>
        {eng && <Text style={styles.englishSmall}>{r.english.question}</Text>}

        <View style={styles.options}>
          {r.text.options.map((opt, i) => {
            const isCorrect = i === q.correctIndex;
            const isSel = sel === i;
            const stateStyle = revealed
              ? isCorrect
                ? styles.optCorrect
                : isSel
                  ? styles.optWrong
                  : styles.optDim
              : isSel
                ? styles.optSelected
                : null;
            return (
              <Pressable
                key={i}
                style={[styles.option, stateStyle]}
                onPress={() => select(i)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSel, disabled: revealed }}
              >
                <View style={styles.letter}>
                  <Text style={styles.letterText}>{String.fromCharCode(65 + i)}</Text>
                </View>
                <View style={styles.optionTextWrap}>
                  <Text style={styles.optionText}>{opt}</Text>
                  {eng && <Text style={styles.englishSmall}>{r.english.options[i]}</Text>}
                </View>
                {revealed && isCorrect && <Ionicons name="checkmark-circle" size={22} color={C.green} />}
                {revealed && isSel && !isCorrect && (
                  <Ionicons name="close-circle" size={22} color={C.red} />
                )}
              </Pressable>
            );
          })}
        </View>

        {revealed && (
          <View
            style={[styles.feedback, { borderColor: answeredCorrectly ? C.green : C.red }]}
            accessibilityLiveRegion="polite"
          >
            <Text style={[styles.feedbackHead, { color: answeredCorrectly ? C.green : C.red }]}>
              {answeredCorrectly ? t('correct') : t('incorrect')}
            </Text>
            <Text style={styles.reviewLabel}>{t('explanation')}</Text>
            <Text style={styles.explanationText}>{r.text.explanation}</Text>
            {eng && <Text style={styles.englishSmall}>{r.english.explanation}</Text>}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(16, insets.bottom + 12) }]}>
        <Pressable
          style={[styles.primaryBtn, styles.footerBtn, mode === 'practice' && sel === null && styles.disabled]}
          disabled={mode === 'practice' && sel === null}
          onPress={next}
          accessibilityRole="button"
        >
          <Text style={styles.primaryBtnText}>{isLast ? t('finish') : t('next')}</Text>
          <Ionicons name={isLast ? 'flag' : 'arrow-forward'} size={20} color={C.slate} />
        </Pressable>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ *
- Styles
- ------------------------------------------------------------------ */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  body: { padding: 16, gap: 14, paddingBottom: 32 },
  muted: { color: C.muted, fontSize: 14, textAlign: 'center' },

  progressWrap: { gap: 6 },
  progressText: { color: C.muted, fontSize: 13, fontWeight: '700' },
  track: { height: 6, borderRadius: 3, backgroundColor: C.slate, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: C.yellow, borderRadius: 3 },

  unlockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.yellow,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  unlockText: { flex: 1, color: C.slate, fontSize: 14, fontWeight: '800' },

  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: C.slate,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  toggleLabel: { color: C.text, fontSize: 14, fontWeight: '600', flex: 1 },

  diagram: { width: '100%', height: 200, borderRadius: 12, backgroundColor: C.slate },
  questionText: { color: C.text, fontSize: 19, fontWeight: '700', lineHeight: 26 },
  englishSmall: { color: C.muted, fontSize: 12, lineHeight: 17, fontStyle: 'italic' },

  options: { gap: 10 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.slate,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
    padding: 12,
    minHeight: 56,
  },
  optSelected: { borderColor: C.yellow, backgroundColor: 'rgba(245,158,11,0.12)' },
  optCorrect: { borderColor: C.green, backgroundColor: 'rgba(34,197,94,0.14)' },
  optWrong: { borderColor: C.red, backgroundColor: 'rgba(239,68,68,0.14)' },
  optDim: { opacity: 0.55 },
  letter: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterText: { color: C.yellow, fontWeight: '800', fontSize: 14 },
  optionTextWrap: { flex: 1, gap: 3 },
  optionText: { color: C.text, fontSize: 15, lineHeight: 21 },

  feedback: {
    backgroundColor: C.slate,
    borderRadius: 14,
    borderWidth: 2,
    padding: 14,
    gap: 6,
  },
  feedbackHead: { fontSize: 17, fontWeight: '800' },
  explanationText: { color: C.text, fontSize: 14, lineHeight: 21 },

  footer: { padding: 16, backgroundColor: C.slate, borderTopWidth: 1, borderTopColor: C.slateLight },
  footerBtn: { alignSelf: 'stretch' },

  primaryBtn: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: C.yellow,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryBtnText: { color: C.slate, fontSize: 17, fontWeight: '800' },
  secondaryBtn: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: C.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryBtnText: { color: C.yellow, fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.4 },

  summaryCard: {
    backgroundColor: C.slate,
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    gap: 6,
  },
  verdict: { fontSize: 26, fontWeight: '800' },
  bigPct: { color: C.text, fontSize: 52, fontWeight: '800' },
  scoreLine: { color: C.text, fontSize: 16, fontWeight: '600' },

  sectionTitle: { color: C.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  reviewCard: { backgroundColor: C.slate, borderRadius: 14, padding: 14, gap: 6 },
  reviewHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reviewNum: { color: C.muted, fontSize: 12, fontWeight: '700' },
  reviewLabel: {
    color: C.muted,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginTop: 6,
  },
  reviewAnswer: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
});