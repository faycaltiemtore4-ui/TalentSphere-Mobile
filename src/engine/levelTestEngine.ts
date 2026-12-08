import type {
  CefrLevel,
  LearningGoal,
  LevelTestAnswer,
  PlacementQuestion,
  QuestionCefr,
  SkillKey,
} from '../types';

export const CEFR_ORDER: QuestionCefr[] = ['A1', 'A2', 'B1', 'B2'];
export const ESTIMATED_ORDER: CefrLevel[] = ['A1', 'A2', 'A2+', 'B1', 'B1+'];

export interface AdaptiveState {
  currentLevelIdx: number; // starts at 1 (A2)
  consecutiveCorrect: number;
  consecutiveWrong: number;
  stableCount: number;
  askedIds: string[];
  answers: LevelTestAnswer[];
  finished: boolean;
}

const DRAFT_KEY = 'jarvis-placement-draft-v1';

export interface PlacementDraft {
  step: 'welcome' | 'goal' | 'adaptive' | 'speaking' | 'writing' | 'result';
  goal: LearningGoal;
  adaptive: AdaptiveState;
  speakingScore?: number;
  speakingTranscript?: string;
  writingText: string;
}

export function createInitialAdaptiveState(): AdaptiveState {
  return {
    currentLevelIdx: 1, // A2 start
    consecutiveCorrect: 0,
    consecutiveWrong: 0,
    stableCount: 0,
    askedIds: [],
    answers: [],
    finished: false,
  };
}

export function savePlacementDraft(draft: PlacementDraft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage quota errors
  }
}

export function loadPlacementDraft(): PlacementDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlacementDraft> | null;
    if (!parsed || typeof parsed !== 'object') return null;

    const validSteps: PlacementDraft['step'][] = [
      'welcome',
      'goal',
      'adaptive',
      'speaking',
      'writing',
      'result',
    ];
    const validGoals: LearningGoal[] = ['general', 'telecom', 'both'];
    const baseAdaptive = createInitialAdaptiveState();
    const rawAdaptive = parsed.adaptive && typeof parsed.adaptive === 'object' ? parsed.adaptive : null;

    const safeAdaptive: AdaptiveState = {
      currentLevelIdx:
        typeof rawAdaptive?.currentLevelIdx === 'number' && Number.isFinite(rawAdaptive.currentLevelIdx)
          ? rawAdaptive.currentLevelIdx
          : baseAdaptive.currentLevelIdx,
      consecutiveCorrect:
        typeof rawAdaptive?.consecutiveCorrect === 'number' && Number.isFinite(rawAdaptive.consecutiveCorrect)
          ? rawAdaptive.consecutiveCorrect
          : 0,
      consecutiveWrong:
        typeof rawAdaptive?.consecutiveWrong === 'number' && Number.isFinite(rawAdaptive.consecutiveWrong)
          ? rawAdaptive.consecutiveWrong
          : 0,
      stableCount:
        typeof rawAdaptive?.stableCount === 'number' && Number.isFinite(rawAdaptive.stableCount)
          ? rawAdaptive.stableCount
          : 0,
      askedIds: Array.isArray(rawAdaptive?.askedIds)
        ? rawAdaptive.askedIds.filter((id): id is string => typeof id === 'string')
        : [],
      answers: Array.isArray(rawAdaptive?.answers)
        ? rawAdaptive.answers.filter((a): a is LevelTestAnswer => Boolean(a && typeof a === 'object'))
        : [],
      finished: Boolean(rawAdaptive?.finished),
    };

    const step = validSteps.includes(parsed.step as PlacementDraft['step'])
      ? (parsed.step as PlacementDraft['step'])
      : 'welcome';

    return {
      step: step === 'result' ? 'writing' : step,
      goal: validGoals.includes(parsed.goal as LearningGoal) ? (parsed.goal as LearningGoal) : 'both',
      adaptive: safeAdaptive,
      speakingScore:
        typeof parsed.speakingScore === 'number' && Number.isFinite(parsed.speakingScore)
          ? parsed.speakingScore
          : 65,
      speakingTranscript:
        typeof parsed.speakingTranscript === 'string' ? parsed.speakingTranscript : '',
      writingText: typeof parsed.writingText === 'string' ? parsed.writingText : '',
    };
  } catch {
    return null;
  }
}

export function clearPlacementDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

export function pickNextQuestion(
  bank: PlacementQuestion[],
  state: AdaptiveState
): PlacementQuestion | null {
  const safeBank = Array.isArray(bank) ? bank : [];
  const safeAnswers = Array.isArray(state?.answers) ? state.answers : [];
  const safeAskedIds = Array.isArray(state?.askedIds) ? state.askedIds : [];
  if (!state || state.finished || safeAnswers.length >= 24) return null;
  const targetLevel = CEFR_ORDER[state.currentLevelIdx] ?? 'A2';
  const asked = new Set(safeAskedIds);

  // Prefer unasked questions at target level
  const exactMatches = safeBank.filter((q) => q.level === targetLevel && !asked.has(q.id));
  if (exactMatches.length > 0) {
    // Balance skills
    const skillCounts: Record<string, number> = {};
    for (const a of safeAnswers) {
      skillCounts[a.skill] = (skillCounts[a.skill] || 0) + 1;
    }
    exactMatches.sort((a, b) => (skillCounts[a.skill] || 0) - (skillCounts[b.skill] || 0));
    return exactMatches[0];
  }

  // Fallback to closest unasked level
  const remaining = safeBank.filter((q) => !asked.has(q.id));
  if (remaining.length === 0) return null;
  remaining.sort(
    (a, b) =>
      Math.abs(CEFR_ORDER.indexOf(a.level) - state.currentLevelIdx) -
      Math.abs(CEFR_ORDER.indexOf(b.level) - state.currentLevelIdx)
  );
  return remaining[0];
}

export function advanceAdaptiveState(
  state: AdaptiveState,
  question: PlacementQuestion,
  correct: boolean,
  dontKnow: boolean
): AdaptiveState {
  const answer: LevelTestAnswer = {
    questionId: question.id,
    level: question.level,
    skill: question.skill,
    ruleTag: question.ruleTag,
    correct,
    dontKnow,
  };

  const answers = [...(Array.isArray(state?.answers) ? state.answers : []), answer];
  const askedIds = [...(Array.isArray(state?.askedIds) ? state.askedIds : []), question.id];

  let nextIdx = state.currentLevelIdx;
  let consecutiveCorrect = correct ? state.consecutiveCorrect + 1 : 0;
  let consecutiveWrong = !correct ? state.consecutiveWrong + 1 : 0;
  let levelChanged = false;

  if (consecutiveCorrect >= 2 && nextIdx < CEFR_ORDER.length - 1) {
    nextIdx += 1;
    consecutiveCorrect = 0;
    levelChanged = true;
  } else if (consecutiveWrong >= 2 && nextIdx > 0) {
    nextIdx -= 1;
    consecutiveWrong = 0;
    levelChanged = true;
  }

  const stableCount = levelChanged ? 0 : state.stableCount + 1;
  const finished = answers.length >= 24 || (answers.length >= 8 && stableCount >= 6);

  return {
    currentLevelIdx: nextIdx,
    consecutiveCorrect,
    consecutiveWrong,
    stableCount,
    askedIds,
    answers,
    finished,
  };
}

export function computeAdaptiveSummary(answers: LevelTestAnswer[] = [], speakingScore = 65) {
  const safeAnswers = Array.isArray(answers) ? answers : [];
  const scorePerLevel: Record<QuestionCefr, { correct: number; total: number }> = {
    A1: { correct: 0, total: 0 },
    A2: { correct: 0, total: 0 },
    B1: { correct: 0, total: 0 },
    B2: { correct: 0, total: 0 },
  };

  const skillStats: Record<Exclude<SkillKey, 'writing' | 'speaking'>, { correct: number; total: number }> = {
    grammar: { correct: 0, total: 0 },
    vocab: { correct: 0, total: 0 },
    reading: { correct: 0, total: 0 },
    listening: { correct: 0, total: 0 },
  };

  const tagErrors: Record<string, number> = {};

  for (const a of safeAnswers) {
    if (!a || !(a.level in scorePerLevel)) continue;
    scorePerLevel[a.level].total += 1;
    if (a.correct) scorePerLevel[a.level].correct += 1;

    if (a.skill in skillStats) {
      const sk = a.skill as Exclude<SkillKey, 'writing' | 'speaking'>;
      skillStats[sk].total += 1;
      if (a.correct) skillStats[sk].correct += 1;
    }

    if (!a.correct && a.ruleTag) {
      tagErrors[a.ruleTag] = (tagErrors[a.ruleTag] || 0) + 1;
    }
  }

  // Highest CEFR level with >= 70% on at least 3 items
  let highestQualified: QuestionCefr | null = null;
  for (const lvl of CEFR_ORDER) {
    const stat = scorePerLevel[lvl];
    if (stat.total >= 3 && stat.correct / stat.total >= 0.7) {
      highestQualified = lvl;
    }
  }

  let baseLevel: CefrLevel = 'A1';
  if (highestQualified === 'B2' || highestQualified === 'B1') {
    const b2 = scorePerLevel.B2;
    if (highestQualified === 'B2' || (b2.total >= 2 && b2.correct / b2.total >= 0.5)) {
      baseLevel = 'B1+';
    } else {
      baseLevel = 'B1';
    }
  } else if (highestQualified === 'A2') {
    const b1 = scorePerLevel.B1;
    if (b1.total >= 2 && b1.correct / b1.total >= 0.5) {
      baseLevel = 'A2+';
    } else {
      baseLevel = 'A2';
    }
  } else if (highestQualified === 'A1') {
    const a2 = scorePerLevel.A2;
    baseLevel = a2.total >= 2 && a2.correct / a2.total >= 0.5 ? 'A2' : 'A1';
  } else {
    // Fallback if user finished early with < 3 items on a level
    const totalCorrect = safeAnswers.filter((a) => a.correct).length;
    const ratio = safeAnswers.length > 0 ? totalCorrect / safeAnswers.length : 0;
    baseLevel = ratio >= 0.75 ? 'B1' : ratio >= 0.5 ? 'A2' : 'A1';
  }

  const skillProfile: Record<SkillKey, number> = {
    grammar: skillStats.grammar.total > 0 ? Math.round((skillStats.grammar.correct / skillStats.grammar.total) * 100) : 55,
    vocab: skillStats.vocab.total > 0 ? Math.round((skillStats.vocab.correct / skillStats.vocab.total) * 100) : 60,
    reading: skillStats.reading.total > 0 ? Math.round((skillStats.reading.correct / skillStats.reading.total) * 100) : 60,
    listening: skillStats.listening.total > 0 ? Math.round((skillStats.listening.correct / skillStats.listening.total) * 100) : 50,
    writing: 55,
    speaking: Math.min(100, Math.max(20, Math.round(speakingScore))),
  };

  if (skillProfile.speaking < 55) {
    tagErrors.pronunciation = (tagErrors.pronunciation || 0) + 1;
  }

  const weakTags = Object.entries(tagErrors)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag]) => tag);

  return { scorePerLevel, skillProfile, baseLevel, weakTags };
}

export function evaluateWritingLocally(writing: string, adaptiveLevel: CefrLevel) {
  const lower = writing.toLowerCase();
  const words = writing.trim().split(/\s+/).filter(Boolean);
  const corrections: Array<{ wrong: string; right: string; ruleTag: string; ruleFr: string }> = [];

  if (/\bi\s+am\s+agree\b/i.test(lower)) {
    corrections.push({
      wrong: 'I am agree',
      right: 'I agree',
      ruleTag: 'present-simple',
      ruleFr: "'Agree' est un verbe d'action, jamais précédé de 'am/is/are'.",
    });
  }
  if (/\bsuggest\s+to\b/i.test(lower)) {
    corrections.push({
      wrong: 'suggest to + verbe',
      right: 'suggest + verbe-ing',
      ruleTag: 'suggest-ing',
      ruleFr: "Après 'suggest', utilise la forme en -ing.",
    });
  }
  if (/\bsince\s+\d+\s+(day|days|week|weeks|month|months|year|years|hour|hours)/i.test(lower)) {
    corrections.push({
      wrong: 'since + durée',
      right: 'for + durée',
      ruleTag: 'preposition-time',
      ruleFr: "Utilise 'for' devant une durée (for two years), 'since' devant une date.",
    });
  }
  if (/\byesterday\s+i\s+go\b/i.test(lower)) {
    corrections.push({
      wrong: 'Yesterday I go',
      right: 'Yesterday I went',
      ruleTag: 'past-irregular',
      ruleFr: "Au passé, 'go' devient 'went'.",
    });
  }
  if (/\bif\s+[^,.!?]*\bwill\b/i.test(lower)) {
    corrections.push({
      wrong: 'If ... will ...',
      right: 'If + présent, ... will + verbe',
      ruleTag: 'conditional-1',
      ruleFr: "Pas de 'will' juste après 'if' au conditionnel 1.",
    });
  }

  const hasComplexConnector = /\b(although|because|however|therefore|which|when|if|since)\b/i.test(lower);
  const scoreAccuracy = Math.max(40, Math.min(88, 72 - corrections.length * 10 + (words.length >= 15 ? 6 : 0)));
  const scoreVocab = Math.max(40, Math.min(90, 55 + Math.min(25, new Set(words.map((w) => w.toLowerCase())).size)));
  const scoreClarity = Math.max(45, Math.min(90, words.length >= 12 ? 75 : 58));

  let levelShift = 0;
  if (words.length >= 24 && corrections.length === 0 && hasComplexConnector) {
    levelShift = 0.5;
  } else if (words.length < 8 || corrections.length >= 2) {
    levelShift = -0.5;
  }

  return {
    feedbackFr:
      corrections.length === 0
        ? `Analyse locale (${adaptiveLevel}) : tes phrases sont claires et ton parcours démarre sur tes priorités.`
        : `Analyse locale (${adaptiveLevel}) : ${corrections.length} point(s) repéré(s) et ajouté(s) automatiquement à tes révisions.`,
    levelShift,
    scoreAccuracy,
    scoreVocab,
    scoreClarity,
    corrections: corrections.slice(0, 3),
  };
}

export function applyWritingShift(baseLevel: CefrLevel, shift: number): CefrLevel {
  const idx = ESTIMATED_ORDER.indexOf(baseLevel);
  if (idx === -1) return baseLevel;
  if (shift >= 0.25 && idx < ESTIMATED_ORDER.length - 1) return ESTIMATED_ORDER[idx + 1];
  if (shift <= -0.25 && idx > 0) return ESTIMATED_ORDER[idx - 1];
  return baseLevel;
}

export function getEntryPointForLevel(level: CefrLevel): {
  entryDay: number;
  totalDays: number;
  phaseTitle: string;
  description: string;
} {
  if (level === 'A1') {
    return {
      entryDay: -13, // 14-day Basics module (-13..0) + 90 days (1..90)
      totalDays: 104,
      phaseTitle: 'Module Bases (14 jours) + Niveau 1',
      description: 'On consolide les réflexes essentiels pendant 14 jours avant le parcours de 90 jours.',
    };
  }
  if (level === 'A2') {
    return {
      entryDay: 1,
      totalDays: 90,
      phaseTitle: 'Niveau 1 · Consolider (Jour 1 / 90)',
      description: 'Tu commences au Jour 1 avec priorité sur tes lacunes repérées (passé irrégulier, questions, modaux…).',
    };
  }
  if (level === 'A2+') {
    return {
      entryDay: 16,
      totalDays: 75,
      phaseTitle: 'Niveau 1 avancé · Cap B1 rapide (Jour 16 / 90)',
      description: 'Tes bases A2 sont acquises : tu sautes les 15 premiers jours pour cibler tes dernières faiblesses avant le Niveau 2.',
    };
  }
  if (level === 'B1') {
    return {
      entryDay: 31,
      totalDays: 60,
      phaseTitle: 'Niveau 2 · Cap B1 (Jour 31 / 90)',
      description: 'Tes bases A2 sont solides : tu démarres directement au Niveau 2 (grammaire B1).',
    };
  }
  return {
    entryDay: 61,
    totalDays: 30,
    phaseTitle: 'Niveau 3 · Fluidité & Technique (Jour 61 / 90)',
    description: 'Tu démarres au Niveau 3 : conversations longues et anglais technique IoT/télécoms.',
  };
}
