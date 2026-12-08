import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  CheckCircle2,
  XCircle,
  Pause,
  Mic,
  MicOff,
  Book,
  ShieldAlert,
  BellOff,
  AlertCircle,
} from 'lucide-react';
import { db, todayISO } from '../data/db';
import { WORDS_DATA, formatDayLabel, getCourseDay } from '../content/curriculum';
import { getDueCards, gradeCard, previewIntervalDays, type Sm2Quality } from '../engine/srsEngine';
import { addErrorAndSrsCard, addWordToSrs } from '../data/repositories';
import { aiService } from '../services/aiService';
import {
  isSpeechRecognitionSupported,
  speakEnglish,
  startEnglishRecognition,
} from '../services/speechService';
import { alarmAudio } from '../services/alarmService';
import type {
  BlockId,
  CardRecord,
  CourseExercise,
  ExitReason,
  JarvisCorrection,
  SettingsRecord,
} from '../types';
import type { DurationChoice } from './HomeScreen';
import { Mascot } from '../components/Mascot';
import { ProgressBar } from '../components/ProgressBar';

interface SessionScreenProps {
  settings: SettingsRecord;
  duration: DurationChoice;
  alarmTriggered?: boolean;
  onExitSession: () => void;
}

type Phase = 'contract' | 'active' | 'paused' | 'unplanned-exit' | 'summary';

const EXIT_OPTIONS: Array<{ id: ExitReason; label: string; maxMin: number | null; needsSentence: boolean }> = [
  { id: 'emergency', label: 'Urgence ou appel important (santé, sécurité, famille)', maxMin: null, needsSentence: false },
  { id: 'physiological', label: 'Besoin physiologique (toilettes, boire, manger)', maxMin: 5, needsSentence: false },
  { id: 'imposed', label: 'Interruption imposée (cours, responsable, famille)', maxMin: 15, needsSentence: true },
  { id: 'lookup', label: 'Chercher un mot ou un point de cours', maxMin: 5, needsSentence: true },
  { id: 'technical', label: 'Problème technique (réseau, blocage)', maxMin: 10, needsSentence: true },
  { id: 'other', label: 'Autre : fatigue, envie, distraction', maxMin: 0, needsSentence: false },
];

export const SessionScreen: React.FC<SessionScreenProps> = ({
  settings,
  duration,
  alarmTriggered = false,
  onExitSession,
}) => {
  const today = todayISO();
  const [fallbackDiag, setFallbackDiag] = useState<{
    weakTags?: string[];
    skills?: Record<string, number>;
  }>({
    weakTags: settings.diagnosticWeakTags,
    skills: settings.diagnosticSkills,
  });

  useEffect(() => {
    if (settings.diagnosticWeakTags?.length && settings.diagnosticSkills) return;
    db.levelTests.toArray().then((tests) => {
      if (tests.length === 0) return;
      const latest = tests[tests.length - 1];
      setFallbackDiag({
        weakTags: settings.diagnosticWeakTags?.length ? settings.diagnosticWeakTags : latest.weakTags,
        skills: settings.diagnosticSkills || latest.skillProfile,
      });
    });
  }, [settings.diagnosticWeakTags, settings.diagnosticSkills]);

  const dayData = useMemo(
    () => getCourseDay(settings.currentDay, settings.goal, fallbackDiag),
    [settings.currentDay, settings.goal, fallbackDiag]
  );

  const plannedBlocks: BlockId[] = useMemo(
    () => (duration === '5min' ? ['A', 'E'] : ['A', 'B', 'C', 'D', 'E']),
    [duration]
  );

  const [sessionId] = useState(() => `sess-${Date.now()}`);
  const [phase, setPhase] = useState<Phase>(settings.engagementMode ? 'contract' : 'active');
  const [dndChecked, setDndChecked] = useState(true);
  const [pinChecked, setPinChecked] = useState(true);

  const [blockIndex, setBlockIndex] = useState(0);
  const currentBlock: BlockId = plannedBlocks[blockIndex] || 'E';

  // Block A: SRS cards
  const [dueCards, setDueCards] = useState<CardRecord[]>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [requeuedCounts, setRequeuedCounts] = useState<Record<string, number>>({});

  // Block B: Model & mandatory shadowing
  const [showTranslation, setShowTranslation] = useState(false);
  const [modelListened, setModelListened] = useState(false);
  const [shadowConfirmed, setShadowConfirmed] = useState(false);
  const [shadowTranscript, setShadowTranscript] = useState('');
  const [shadowMicActive, setShadowMicActive] = useState(false);

  // Block C: Exercises & forced correction
  const [exIdx, setExIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState('');
  const [textAns, setTextAns] = useState('');
  const [orderedWords, setOrderedWords] = useState<string[]>([]);
  const [exFeedback, setExFeedback] = useState<{ correct: boolean; message: string; rule: string } | null>(null);
  const [retryInput, setRetryInput] = useState('');
  const [micActive, setMicActive] = useState(false);
  const stopMicRef = useRef<(() => void) | null>(null);

  // Block D: Production
  const [prodText, setProdText] = useState('');
  const [prodLoading, setProdLoading] = useState(false);
  const [prodResult, setProdResult] = useState<{
    recast: string;
    praiseFr: string;
    corrections: JarvisCorrection[];
  } | null>(null);
  const [prodError, setProdError] = useState<string | null>(null);

  // Metrics
  const [doneBlocks, setDoneBlocks] = useState<BlockId[]>([]);
  const [cardsReviewed, setCardsReviewed] = useState(0);
  const [cardsCorrect, setCardsCorrect] = useState(0);
  const [errorsCorrected, setErrorsCorrected] = useState(0);
  const [sentencesProduced, setSentencesProduced] = useState(0);
  const [focusSec, setFocusSec] = useState(0);

  // Engagement Mode / Pause / Alarm
  const [pausesUsed, setPausesUsed] = useState(0);
  const [pauseSecondsUsed, setPauseSecondsUsed] = useState(0);
  const [activePauseReason, setActivePauseReason] = useState<ExitReason | null>(null);
  const [activePauseRemainingSec, setActivePauseRemainingSec] = useState<number | null>(null);
  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [selectedExitReason, setSelectedExitReason] = useState<ExitReason>('physiological');
  const [exitSentence, setExitSentence] = useState('');
  const [exitError, setExitError] = useState<string | null>(null);
  const [validatingExit, setValidatingExit] = useState(false);
  const [dictQuery, setDictQuery] = useState('');
  const [showBuiltInDict, setShowBuiltInDict] = useState(false);
  const [firstAnswerGiven, setFirstAnswerGiven] = useState(false);
  const [alarmRestarts, setAlarmRestarts] = useState(0);
  const lastActivityRef = useRef<number>(Date.now());
  const hiddenAtRef = useRef<number | null>(null);

  // Load due cards + today's vocab cards
  useEffect(() => {
    const init = async () => {
      for (const vId of dayData.vocabIds) {
        const w = WORDS_DATA.find((x) => x.id === vId);
        if (w) await addWordToSrs(w);
      }
      const all = await db.cards.toArray();
      const due = getDueCards(all, today, 20);
      setDueCards(due);
    };
    init();
  }, [dayData.vocabIds, today]);

  // Alarm logic if triggered by wake mode
  useEffect(() => {
    if (alarmTriggered && !firstAnswerGiven && phase !== 'summary') {
      alarmAudio.start(settings.alarmStyle);
    }
    return () => {
      alarmAudio.stop();
    };
  }, [alarmTriggered, firstAnswerGiven, phase, settings.alarmStyle]);

  const markActivity = () => {
    lastActivityRef.current = Date.now();
    if (!firstAnswerGiven) {
      setFirstAnswerGiven(true);
      alarmAudio.stop();
    }
  };

  // Focus timer + inactivity alarm check
  useEffect(() => {
    if (phase !== 'active') return;
    const inactivityLimitSec =
      settings.strictnessLevel === 'max' ? 20 : settings.strictnessLevel === 'strict' ? 30 : 60;

    const id = window.setInterval(() => {
      setFocusSec((s) => s + 1);
      if (alarmTriggered && firstAnswerGiven) {
        const idleSec = (Date.now() - lastActivityRef.current) / 1000;
        if (idleSec >= inactivityLimitSec && !alarmAudio.isPlaying()) {
          alarmAudio.start(settings.alarmStyle);
          setAlarmRestarts((r) => r + 1);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, alarmTriggered, firstAnswerGiven, settings.strictnessLevel, settings.alarmStyle]);

  // Pause countdown timer
  useEffect(() => {
    if (phase !== 'paused' || activePauseRemainingSec === null) return;
    const id = window.setInterval(() => {
      setPauseSecondsUsed((s) => s + 1);
      setActivePauseRemainingSec((rem) => {
        if (rem === null) return null;
        if (rem <= 1 && alarmTriggered && !alarmAudio.isPlaying()) {
          alarmAudio.start(settings.alarmStyle);
          setAlarmRestarts((r) => r + 1);
        }
        return rem - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, activePauseRemainingSec, alarmTriggered, settings.alarmStyle]);

  // Engagement Mode: detect leaving the tab/app without declared pause
  useEffect(() => {
    if (!settings.engagementMode || phase !== 'active') return;

    const onVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else if (hiddenAtRef.current !== null) {
        const elapsed = Math.round((Date.now() - hiddenAtRef.current) / 1000);
        hiddenAtRef.current = null;
        if (elapsed >= 2) {
          setPhase('unplanned-exit');
          setExitSentence('');
          setExitError(null);
          if (alarmTriggered && !alarmAudio.isPlaying()) {
            alarmAudio.start(settings.alarmStyle);
            setAlarmRestarts((r) => r + 1);
          }
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [settings.engagementMode, phase, alarmTriggered, settings.alarmStyle]);

  const recordBlockDone = (blk: BlockId) => {
    setDoneBlocks((prev) => (prev.includes(blk) ? prev : [...prev, blk]));
  };

  const advanceBlock = () => {
    recordBlockDone(currentBlock);
    if (blockIndex + 1 < plannedBlocks.length) {
      const nextBlk = plannedBlocks[blockIndex + 1];
      setBlockIndex(blockIndex + 1);
      if (nextBlk === 'E') {
        setPhase('summary');
      }
    } else {
      setPhase('summary');
    }
  };

  const normAnswer = (s: string) =>
    s
      .toLowerCase()
      .replace(/[.,!?'"’]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  // Block A handlers
  const handleCardGrade = async (q: Sm2Quality) => {
    markActivity();
    const card = dueCards[cardIdx];
    if (!card) return;
    const updated = gradeCard(card, q, today);
    await db.cards.put(updated);
    await db.reviewLog.add({ cardId: card.id, date: today, quality: q });
    setCardsReviewed((c) => c + 1);
    if (q >= 3) setCardsCorrect((c) => c + 1);
    setCardFlipped(false);

    // Re-queue missed card once in this session so learner must recall it before Block B
    const timesRequeued = requeuedCounts[card.id] || 0;
    let nextLength = dueCards.length;
    if (q === 1 && timesRequeued < 1) {
      setRequeuedCounts((prev) => ({ ...prev, [card.id]: timesRequeued + 1 }));
      setDueCards((prev) => [...prev, updated]);
      nextLength += 1;
    }

    if (cardIdx + 1 < nextLength) {
      setCardIdx((i) => i + 1);
    } else {
      advanceBlock();
    }
  };

  // Block C handlers
  const currentExercise: CourseExercise | undefined = dayData.exercises[exIdx];

  const resetExerciseInputs = () => {
    setSelectedOpt('');
    setTextAns('');
    setOrderedWords([]);
    setExFeedback(null);
    setRetryInput('');
  };

  const checkExercise = async () => {
    if (!currentExercise) return;
    markActivity();

    let userAnswer = '';
    if (currentExercise.type === 'choice' || currentExercise.type === 'listen') {
      userAnswer = selectedOpt;
    } else if (currentExercise.type === 'order') {
      userAnswer = orderedWords.join(' ');
    } else {
      userAnswer = textAns.trim();
    }

    const acceptable = [
      normAnswer(currentExercise.answer),
      ...(currentExercise.acceptedAnswers || []).map(normAnswer),
    ];
    const isCorrect = acceptable.includes(normAnswer(userAnswer));

    setExFeedback({
      correct: isCorrect,
      message: isCorrect ? 'Correct !' : `La réponse attendue est : ${currentExercise.answer}`,
      rule: currentExercise.rule,
    });

    if (!isCorrect) {
      await addErrorAndSrsCard({
        wrong: userAnswer || '(vide)',
        right: currentExercise.answer,
        ruleTag: currentExercise.tag,
        ruleFr: currentExercise.rule,
        topic: dayData.theme,
      });
      setErrorsCorrected((e) => e + 1);
    }
  };

  const nextExercise = () => {
    resetExerciseInputs();
    if (exIdx + 1 < dayData.exercises.length) {
      setExIdx((i) => i + 1);
    } else {
      advanceBlock();
    }
  };

  // Block D Production
  const submitProduction = async () => {
    if (prodText.trim().length < 5) {
      setProdError('Écris au moins une phrase complète en anglais.');
      return;
    }
    markActivity();
    setProdError(null);
    setProdLoading(true);
    try {
      const res = await aiService.evaluateProduction({
        prompt: dayData.production.promptEn,
        mustUseWords: dayData.production.mustUseWords,
        response: prodText.trim(),
        learnerLevel: settings.currentLevel,
      });

      const corrections = Array.isArray(res?.corrections) ? res.corrections : [];
      setProdResult({
        recast: res?.recast || prodText.trim(),
        praiseFr: res?.praiseFr || 'Belle phrase ! On continue sur cette lancée.',
        corrections,
      });
      setSentencesProduced((s) => s + 1);

      for (const corr of corrections) {
        await addErrorAndSrsCard({
          wrong: corr?.wrong || '',
          right: corr?.right || '',
          ruleTag: corr?.ruleTag || 'grammar',
          ruleFr: corr?.ruleFr || '',
          topic: dayData.theme,
        });
        setErrorsCorrected((e) => e + 1);
      }

      await db.productionLog.add({
        date: today,
        source: 'session',
        prompt: dayData.production.promptEn,
        userText: prodText.trim(),
        correctedText: res?.recast || prodText.trim(),
        ruleTags: corrections.map((c) => c?.ruleTag || 'grammar'),
      });
    } catch {
      // Offline / transient API fallback so the learner is never trapped inside a locked session
      const textClean = prodText.trim();
      const usedTarget = (dayData.production.mustUseWords || []).some((w) =>
        textClean.toLowerCase().includes(w.toLowerCase())
      );
      setProdResult({
        recast: textClean,
        praiseFr: usedTarget
          ? 'Production enregistrée (mode hors-ligne) : mot clé du jour bien utilisé.'
          : `Production enregistrée (mode hors-ligne). Pense à réutiliser : ${(dayData.production.mustUseWords || []).join(', ')}.`,
        corrections: [],
      });
      setSentencesProduced((s) => s + 1);
      await db.productionLog.add({
        date: today,
        source: 'session',
        prompt: dayData.production.promptEn,
        userText: textClean,
        correctedText: textClean,
        ruleTags: [],
      });
    } finally {
      setProdLoading(false);
    }
  };

  // Pause & Justification submission
  const handleConfirmPauseOrExit = async (declaredBeforeExit: boolean) => {
    setExitError(null);
    const opt = EXIT_OPTIONS.find((o) => o.id === selectedExitReason)!;

    if (selectedExitReason === 'other') {
      // No pause allowed: offer shorten or partial end
      await finalizeSession('partial');
      return;
    }

    if (selectedExitReason === 'lookup' && showBuiltInDict === false && declaredBeforeExit) {
      setShowBuiltInDict(true);
      return;
    }

    if (opt.needsSentence) {
      setValidatingExit(true);
      try {
        const res = await aiService.validateJustification({
          reason: opt.label,
          text: exitSentence.trim(),
        });
        if (!res.accepted) {
          setExitError(res.messageFr);
          setValidatingExit(false);
          return;
        }
      } catch {
        // Offline fallback: enforce basic sentence length rule locally
        if (exitSentence.trim().length < 10 || /^(rien|test|aaa|truc)$/i.test(exitSentence.trim())) {
          setExitError('Écris une phrase précise (au moins 10 caractères) pour justifier la pause.');
          setValidatingExit(false);
          return;
        }
      }
      setValidatingExit(false);
    }

    const budgetSec = settings.pauseBudgetMin * 60;
    const overBudget =
      selectedExitReason !== 'emergency' &&
      (pausesUsed >= settings.maxPauses || pauseSecondsUsed >= budgetSec);

    await db.exitLog.add({
      id: `exit-${Date.now()}`,
      sessionId,
      date: today,
      time: new Date().toISOString(),
      durationSec: 0,
      reason: selectedExitReason,
      text: exitSentence.trim() || opt.label,
      declaredBeforeExit,
      overBudget,
    });

    if (selectedExitReason !== 'emergency') {
      setPausesUsed((p) => p + 1);
    }

    setActivePauseReason(selectedExitReason);
    setActivePauseRemainingSec(opt.maxMin ? opt.maxMin * 60 : null);
    setPauseModalOpen(false);
    setShowBuiltInDict(false);
    alarmAudio.stop();
    setPhase('paused');
  };

  const finalizeSession = async (status: 'complete' | 'partial' | 'abandoned') => {
    alarmAudio.stop();
    const finalBlocks: BlockId[] =
      status === 'complete' ? plannedBlocks : doneBlocks;

    await db.sessions.put({
      id: sessionId,
      date: today,
      dayNumber: settings.currentDay,
      plannedBlocks,
      doneBlocks: finalBlocks,
      focusMinutes: Math.max(1, Math.round(focusSec / 60)),
      pauseMinutes: Math.round(pauseSecondsUsed / 60),
      status,
      sentencesProduced,
      newWords: duration === '25min' ? dayData.vocabIds.length : 0,
      cardsReviewed,
      cardsCorrect,
      errorsCorrected,
    });

    await db.dayProgress.put({
      day: settings.currentDay,
      blocksDone: finalBlocks,
      score: cardsReviewed > 0 ? Math.round((cardsCorrect / cardsReviewed) * 100) : 100,
      completedAt: status === 'complete' ? new Date().toISOString() : null,
      lastDate: today,
    });

    if (status === 'complete') {
      const patch: Partial<SettingsRecord> = { lastCompletedCalendarDate: today };
      if (
        duration === '25min' &&
        settings.lastCompletedCalendarDate !== today &&
        settings.currentDay < 90
      ) {
        patch.currentDay = settings.currentDay + 1;
      }
      await db.settings.update('default', patch);
    }

    if (alarmTriggered) {
      await db.wakeLog.add({
        date: today,
        status: status === 'complete' ? 'honored' : 'missed',
        completedAt: new Date().toISOString(),
        restarts: alarmRestarts,
      });
    }

    onExitSession();
  };

  const dictResults = useMemo(() => {
    const q = dictQuery.trim().toLowerCase();
    if (!q) return WORDS_DATA.slice(0, 6);
    return WORDS_DATA.filter(
      (w) => w.word.toLowerCase().includes(q) || w.translationFr.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [dictQuery]);

  // 1. CONTRACT SCREEN
  if (phase === 'contract') {
    return (
      <div className="min-h-screen bg-[#F7F8FB] dark:bg-[#0F1218] text-[#1B1F2A] dark:text-[#EEF1F6] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-6">
          <div className="flex items-center gap-3">
            <Mascot expression="neutral" size={52} />
            <div>
              <h1 className="text-xl font-bold">Contrat de session</h1>
              <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                {formatDayLabel(settings.currentDay)} ·{' '}
                {duration === '5min' ? '5 min (Bloc A)' : '25 min (Blocs A → E)'}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D] cursor-pointer">
              <input
                type="checkbox"
                checked={dndChecked}
                onChange={(e) => setDndChecked(e.target.checked)}
                className="w-5 h-5 accent-[#3B5BDB]"
              />
              <span className="text-sm font-medium">Mode Ne pas déranger activé</span>
            </label>

            <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D] cursor-pointer">
              <input
                type="checkbox"
                checked={pinChecked}
                onChange={(e) => setPinChecked(e.target.checked)}
                className="w-5 h-5 accent-[#3B5BDB]"
              />
              <span className="text-sm font-medium">Écran épinglé / focus plein écran</span>
            </label>
          </div>

          <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
            Une fois lancée, la session se termine. Pause possible uniquement avec un motif valable (max {settings.maxPauses} pause(s), {settings.pauseBudgetMin} min).
          </p>

          <button
            type="button"
            onClick={() => setPhase('active')}
            className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base"
          >
            Je m’engage
          </button>

          <button
            type="button"
            onClick={onExitSession}
            className="w-full min-h-[44px] text-sm font-medium text-[#5B6472] dark:text-[#9AA5B8]"
          >
            Revenir à l’accueil
          </button>
        </div>
      </div>
    );
  }

  // 2. PAUSED SCREEN
  if (phase === 'paused') {
    const mins =
      activePauseRemainingSec !== null
        ? `${String(Math.floor(Math.max(0, activePauseRemainingSec) / 60)).padStart(2, '0')}:${String(Math.max(0, activePauseRemainingSec) % 60).padStart(2, '0')}`
        : 'Sans limite';
    return (
      <div className="min-h-screen bg-[#F7F8FB] dark:bg-[#0F1218] text-[#1B1F2A] dark:text-[#EEF1F6] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-5 text-center">
          <p className="text-xs font-medium text-[#5B6472] dark:text-[#9AA5B8]">
            Pause justifiée ({activePauseReason})
          </p>
          <div className="text-4xl font-display font-bold font-mono-num text-[#3B5BDB] dark:text-[#7C9BFF]">
            {mins}
          </div>
          {activePauseRemainingSec !== null && activePauseRemainingSec < 0 && (
            <p className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">
              Temps dépassé — cette pause sera notée hors budget dans le bilan.
            </p>
          )}
          <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
            Tu en étais au bloc {currentBlock}.
          </p>
          <button
            type="button"
            onClick={() => {
              lastActivityRef.current = Date.now();
              alarmAudio.stop();
              setPhase('active');
            }}
            className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base"
          >
            Reprendre
          </button>
        </div>
      </div>
    );
  }

  // 3. UNPLANNED EXIT DETECTION SCREEN
  if (phase === 'unplanned-exit') {
    return (
      <div className="min-h-screen bg-[#F7F8FB] dark:bg-[#0F1218] text-[#1B1F2A] dark:text-[#EEF1F6] flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card space-y-5">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 text-[#B45309] dark:text-[#FBBF24]" />
            <div>
              <h2 className="text-lg font-bold">Sortie détectée sans pause</h2>
              <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
                Justifie cette interruption avant de reprendre ta session.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {EXIT_OPTIONS.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSelectedExitReason(o.id)}
                className={`w-full text-left p-3 rounded-xl border text-sm ${
                  selectedExitReason === o.id
                    ? 'border-[#3B5BDB] dark:border-[#7C9BFF] bg-[#E7ECFF]/50 dark:bg-[#242D44] font-medium'
                    : 'border-[#E2E5EA] dark:border-[#262E3D]'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>

          {EXIT_OPTIONS.find((o) => o.id === selectedExitReason)?.needsSentence && (
            <input
              type="text"
              value={exitSentence}
              onChange={(e) => setExitSentence(e.target.value)}
              placeholder="Explique en une phrase précise..."
              className="w-full h-12 px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#0F1218] text-sm"
            />
          )}

          {exitError && (
            <p className="text-xs text-[#B91C1C] dark:text-[#F87171] font-medium">{exitError}</p>
          )}

          <button
            type="button"
            disabled={validatingExit}
            onClick={() => handleConfirmPauseOrExit(false)}
            className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base"
          >
            {validatingExit ? 'Vérification...' : 'Valider et continuer'}
          </button>
        </div>
      </div>
    );
  }

  // 4. SUMMARY (BLOCK E)
  if (phase === 'summary' || currentBlock === 'E') {
    const rate = cardsReviewed > 0 ? Math.round((cardsCorrect / cardsReviewed) * 100) : 100;
    return (
      <div className="min-h-screen bg-[#F7F8FB] dark:bg-[#0F1218] text-[#1B1F2A] dark:text-[#EEF1F6] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-6">
          <div className="flex items-center gap-4">
            <Mascot expression="happy" size={56} />
            <div>
              <div className="inline-flex items-center gap-1.5 text-[#15803D] dark:text-[#4ADE80] font-bold text-lg">
                <CheckCircle2 className="w-5 h-5" />
                <span>Session terminée</span>
              </div>
              <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                {formatDayLabel(settings.currentDay)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="p-3.5 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D]">
              <div className="text-xl font-display font-bold tabular-nums">{sentencesProduced}</div>
              <div className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">phrases produites</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D]">
              <div className="text-xl font-display font-bold tabular-nums">
                {duration === '25min' ? dayData.vocabIds.length : 0}
              </div>
              <div className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">mots nouveaux</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D]">
              <div className="text-xl font-display font-bold tabular-nums">
                {cardsReviewed} ({rate}%)
              </div>
              <div className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">cartes révisées</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D]">
              <div className="text-xl font-display font-bold tabular-nums">
                {Math.max(1, Math.round(focusSec / 60))} min
              </div>
              <div className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">concentration</div>
            </div>
          </div>

          <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
            Erreurs transformées en cartes SM-2 : {errorsCorrected}. Demain, tu poursuis le parcours sans pression.
          </p>

          <button
            type="button"
            onClick={() => finalizeSession('complete')}
            className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base"
          >
            Terminer
          </button>
        </div>
      </div>
    );
  }

  // 5. ACTIVE LOCKED SESSION (BLOCKS A -> D)
  const overallProgress = Math.round(((blockIndex + 0.4) / plannedBlocks.length) * 100);

  return (
    <div className="min-h-screen bg-[#F7F8FB] dark:bg-[#0F1218] text-[#1B1F2A] dark:text-[#EEF1F6] flex flex-col">
      {/* Locked top bar: NO close X button, only discreet Pause */}
      <header className="sticky top-0 z-20 bg-[#F7F8FB]/95 dark:bg-[#0F1218]/95 backdrop-blur-md border-b border-[#E2E5EA] dark:border-[#262E3D]">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <span className="text-xs font-mono-num font-semibold text-[#3B5BDB] dark:text-[#7C9BFF] whitespace-nowrap">
              Bloc {currentBlock}
            </span>
            <ProgressBar value={overallProgress} className="max-w-xs" />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {alarmTriggered && alarmAudio.isPlaying() && (
              <button
                type="button"
                onClick={() => {
                  alarmAudio.stop();
                  setFirstAnswerGiven(true);
                }}
                className="min-h-[40px] px-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1"
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>Urgence 60m</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setPauseModalOpen(true);
                setShowBuiltInDict(false);
                setExitError(null);
              }}
              className="min-h-[40px] px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Pause</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 flex flex-col justify-center">
        {/* BLOCK A: SM-2 REVIEW */}
        {currentBlock === 'A' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold">Bloc A · Révision automatique</h2>
              <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8] tabular-nums">
                {dueCards.length > 0
                  ? `Carte ${cardIdx + 1} sur ${dueCards.length}`
                  : 'Aucune carte en attente pour aujourd’hui.'}
              </p>
            </div>

            {dueCards[cardIdx] ? (
              <>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    markActivity();
                    setCardFlipped((f) => !f);
                  }}
                  className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 min-h-[220px] shadow-card flex flex-col justify-between cursor-pointer"
                >
                  <div className="flex justify-between items-center text-xs text-[#5B6472] dark:text-[#9AA5B8]">
                    <span>
                      {dueCards[cardIdx].type === 'error' ? 'Erreur passée' : 'Mot du programme'}
                      {requeuedCounts[dueCards[cardIdx].id] ? ' · Rappel immédiat' : ''}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakEnglish(
                          dueCards[cardIdx].type === 'error'
                            ? dueCards[cardIdx].back
                            : dueCards[cardIdx].front,
                          { voiceName: settings.voice, rate: settings.speechRate }
                        );
                      }}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF] flex items-center justify-center"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-center py-4 space-y-2">
                    <p className="text-2xl font-display font-bold">{dueCards[cardIdx].front}</p>
                    {cardFlipped ? (
                      <div className="pt-3 border-t border-[#E2E5EA] dark:border-[#262E3D] space-y-1">
                        <p className="text-lg font-semibold text-[#15803D] dark:text-[#4ADE80]">
                          {dueCards[cardIdx].back}
                        </p>
                        <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                          {dueCards[cardIdx].example}
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                        Touche pour voir la réponse
                      </p>
                    )}
                  </div>
                  <div />
                </div>

                {cardFlipped ? (
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        { q: 1 as Sm2Quality, l: 'Encore' },
                        { q: 3 as Sm2Quality, l: 'Difficile' },
                        { q: 4 as Sm2Quality, l: 'Bien' },
                        { q: 5 as Sm2Quality, l: 'Facile' },
                      ] as const
                    ).map((b) => (
                      <button
                        key={b.q}
                        type="button"
                        onClick={() => handleCardGrade(b.q)}
                        className="min-h-[56px] rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#181D27] flex flex-col items-center justify-center text-sm font-semibold"
                      >
                        <span>{b.l}</span>
                        <span className="text-xs font-mono-num text-[#5B6472] dark:text-[#9AA5B8]">
                          {previewIntervalDays(dueCards[cardIdx], b.q)} j
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      markActivity();
                      setCardFlipped(true);
                    }}
                    className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold"
                  >
                    Voir la réponse
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  markActivity();
                  advanceBlock();
                }}
                className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold"
              >
                Passer au bloc suivant
              </button>
            )}
          </div>
        )}

        {/* BLOCK B: MODEL & MANDATORY SHADOWING */}
        {currentBlock === 'B' && (
          <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-6">
            <div>
              <p className="text-xs font-medium text-[#5B6472] dark:text-[#9AA5B8]">
                Bloc B · Modèle oral du jour
              </p>
              <h2 className="text-xl font-bold mt-1">{dayData.theme}</h2>
            </div>

            <div className="p-5 rounded-xl bg-[#E7ECFF]/50 dark:bg-[#242D44] space-y-4">
              <p className="text-lg font-medium leading-relaxed">{dayData.model.text}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    markActivity();
                    setModelListened(true);
                    speakEnglish(dayData.model.text, {
                      voiceName: settings.voice,
                      rate: settings.speechRate,
                    });
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] text-sm font-semibold inline-flex items-center gap-2"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Écouter (normal)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markActivity();
                    setModelListened(true);
                    speakEnglish(dayData.model.text, {
                      voiceName: settings.voice,
                      rate: 0.75,
                    });
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-[#3B5BDB]/40 text-sm font-medium"
                >
                  Lent (0.75x)
                </button>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowTranslation((t) => !t)}
                className="text-sm font-semibold text-[#3B5BDB] dark:text-[#7C9BFF]"
              >
                {showTranslation ? 'Masquer la traduction' : 'Voir la traduction française'}
              </button>
              {showTranslation && (
                <p className="mt-2 text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                  {dayData.model.translationFr}
                </p>
              )}
            </div>

            {/* Active oral speaking gate */}
            <div className="p-4 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D] space-y-3">
              <p className="text-xs font-semibold text-[#1B1F2A] dark:text-[#EEF1F6]">
                Étape obligatoire : écoute puis répète ce modèle à voix haute
              </p>

              <div className="flex flex-wrap gap-2">
                {isSpeechRecognitionSupported() && (
                  <button
                    type="button"
                    onClick={() => {
                      markActivity();
                      if (shadowMicActive) {
                        stopMicRef.current?.();
                        setShadowMicActive(false);
                      } else {
                        setShadowMicActive(true);
                        stopMicRef.current = startEnglishRecognition({
                          onResult: (tr) => {
                            setShadowTranscript(tr);
                            if (tr.trim().split(/\s+/).length >= 3) {
                              setShadowConfirmed(true);
                            }
                          },
                          onError: () => {},
                          onEnd: () => setShadowMicActive(false),
                        });
                      }
                    }}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 ${
                      shadowMicActive
                        ? 'bg-[#FEE2E2] text-[#B91C1C]'
                        : 'bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF]'
                    }`}
                  >
                    {shadowMicActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    <span>{shadowMicActive ? 'Arrêter le micro' : 'Répéter au micro'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!modelListened}
                  onClick={() => {
                    markActivity();
                    setShadowConfirmed(true);
                  }}
                  className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border transition-colors ${
                    shadowConfirmed
                      ? 'border-[#15803D] bg-[#DCFCE7]/60 dark:bg-[#15803D]/25 text-[#15803D] dark:text-[#4ADE80]'
                      : 'border-[#E2E5EA] dark:border-[#262E3D] disabled:opacity-45'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {shadowConfirmed
                      ? 'Prise de parole validée'
                      : "J'ai répété 2 fois à voix haute"}
                  </span>
                </button>
              </div>

              {shadowTranscript && (
                <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
                  Entendu : « {shadowTranscript} »
                </p>
              )}
              {!modelListened && !shadowConfirmed && (
                <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
                  Écoute d’abord l’audio du modèle pour débloquer la validation.
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={!shadowConfirmed}
              onClick={() => {
                markActivity();
                advanceBlock();
              }}
              className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold disabled:opacity-45"
            >
              Passer à la pratique
            </button>
          </div>
        )}

        {/* BLOCK C: PRACTICE (6 EXERCISES) */}
        {currentBlock === 'C' && currentExercise && (
          <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-6">
            <div className="flex items-center justify-between text-xs text-[#5B6472] dark:text-[#9AA5B8]">
              <span>Bloc C · {currentExercise.promptFr}</span>
              <span className="font-mono-num">
                {exIdx + 1} / {dayData.exercises.length}
              </span>
            </div>

            {currentExercise.audioText && (
              <button
                type="button"
                onClick={() => {
                  markActivity();
                  speakEnglish(currentExercise.audioText!, {
                    voiceName: settings.voice,
                    rate: settings.speechRate,
                  });
                }}
                className="min-h-[48px] px-4 rounded-xl bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF] text-sm font-semibold inline-flex items-center gap-2"
              >
                <Volume2 className="w-5 h-5" />
                <span>Écouter l’audio</span>
              </button>
            )}

            <p className="text-xl font-medium leading-snug">{currentExercise.q}</p>

            {/* CHOICE / LISTEN */}
            {(currentExercise.type === 'choice' || currentExercise.type === 'listen') &&
              Array.isArray(currentExercise.options) && (
                <div className="space-y-3">
                  {(currentExercise.options || []).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(exFeedback)}
                      onClick={() => setSelectedOpt(opt)}
                      className={`w-full min-h-[56px] px-4 rounded-xl border text-left text-base font-medium transition-colors ${
                        selectedOpt === opt
                          ? 'border-[#3B5BDB] dark:border-[#7C9BFF] bg-[#E7ECFF] dark:bg-[#242D44]'
                          : 'border-[#E2E5EA] dark:border-[#262E3D]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

            {/* FILL / TRANSLATE */}
            {(currentExercise.type === 'fill' || currentExercise.type === 'translate') && (
              <input
                type="text"
                disabled={Boolean(exFeedback)}
                value={textAns}
                onChange={(e) => setTextAns(e.target.value)}
                placeholder="Écris ta réponse en anglais..."
                className="w-full h-14 px-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-[#F7F8FB] dark:bg-[#0F1218] text-base"
              />
            )}

            {/* ORDER */}
            {currentExercise.type === 'order' && Array.isArray(currentExercise.words) && (
              <div className="space-y-4">
                <div className="min-h-[56px] p-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-[#F7F8FB] dark:bg-[#0F1218] flex flex-wrap gap-2">
                  {orderedWords.map((w, i) => (
                    <button
                      key={`${w}-${i}`}
                      type="button"
                      disabled={Boolean(exFeedback)}
                      onClick={() =>
                        setOrderedWords((prev) => prev.filter((_, idx) => idx !== i))
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] text-sm font-medium"
                    >
                      {w}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(currentExercise.words || []).map((w, i) => {
                    const usedCount = orderedWords.filter((x) => x === w).length;
                    const totalCount = (currentExercise.words || []).filter((x) => x === w).length;
                    const disabled = usedCount >= totalCount || Boolean(exFeedback);
                    return (
                      <button
                        key={`${w}-${i}`}
                        type="button"
                        disabled={disabled}
                        onClick={() => setOrderedWords((prev) => [...prev, w])}
                        className="min-h-[44px] px-3.5 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-sm font-medium disabled:opacity-30"
                      >
                        {w}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SPEAK */}
            {currentExercise.type === 'speak' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglish(currentExercise.q, {
                        voiceName: settings.voice,
                        rate: settings.speechRate,
                      })
                    }
                    className="min-h-[48px] px-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-sm font-medium inline-flex items-center gap-2"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Écouter modèle</span>
                  </button>

                  {isSpeechRecognitionSupported() && (
                    <button
                      type="button"
                      disabled={Boolean(exFeedback)}
                      onClick={() => {
                        if (micActive) {
                          stopMicRef.current?.();
                          setMicActive(false);
                        } else {
                          setMicActive(true);
                          stopMicRef.current = startEnglishRecognition({
                            onResult: (tr) => setTextAns(tr),
                            onError: () => {},
                            onEnd: () => setMicActive(false),
                          });
                        }
                      }}
                      className={`min-h-[48px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 ${
                        micActive
                          ? 'bg-[#FEE2E2] text-[#B91C1C]'
                          : 'bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF]'
                      }`}
                    >
                      {micActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      <span>{micActive ? 'Arrêter' : 'Parler'}</span>
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  disabled={Boolean(exFeedback)}
                  value={textAns}
                  onChange={(e) => setTextAns(e.target.value)}
                  placeholder="Texte reconnu (ou saisis-le ici)..."
                  className="w-full h-12 px-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-[#F7F8FB] dark:bg-[#0F1218] text-sm"
                />
              </div>
            )}

            {/* Feedback Banner (Color + Icon + Text) + Forced Active Correction on Mistake */}
            {exFeedback ? (
              <div className="space-y-4">
                <div
                  role="status"
                  className={`p-4 rounded-xl flex items-start gap-3 ${
                    exFeedback.correct
                      ? 'bg-[#DCFCE7] dark:bg-[#15803D]/25 text-[#15803D] dark:text-[#4ADE80]'
                      : 'bg-[#FEE2E2] dark:bg-[#B91C1C]/25 text-[#B91C1C] dark:text-[#F87171]'
                  }`}
                >
                  {exFeedback.correct ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  )}
                  <div className="text-sm space-y-1">
                    <p className="font-bold">{exFeedback.message}</p>
                    <p className="opacity-90">{exFeedback.rule}</p>
                  </div>
                </div>

                {!exFeedback.correct && (
                  <div className="p-4 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D] space-y-2">
                    <p className="text-xs font-semibold text-[#1B1F2A] dark:text-[#EEF1F6]">
                      Pour mémoriser, réécris la bonne réponse exactement :{' '}
                      <span className="text-[#3B5BDB] dark:text-[#7C9BFF]">
                        {currentExercise.answer}
                      </span>
                    </p>
                    <input
                      type="text"
                      value={retryInput}
                      onChange={(e) => setRetryInput(e.target.value)}
                      placeholder={currentExercise.answer}
                      className="w-full h-12 px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#181D27] text-sm"
                    />
                  </div>
                )}

                <button
                  type="button"
                  disabled={
                    !exFeedback.correct &&
                    ![
                      normAnswer(currentExercise.answer),
                      ...(currentExercise.acceptedAnswers || []).map(normAnswer),
                    ].includes(normAnswer(retryInput))
                  }
                  onClick={nextExercise}
                  className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold disabled:opacity-45"
                >
                  Continuer
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={checkExercise}
                className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold"
              >
                Vérifier
              </button>
            )}
          </div>
        )}

        {/* BLOCK D: PRODUCTION */}
        {currentBlock === 'D' && (
          <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-5">
            <div className="flex items-center gap-3">
              <Mascot expression="encouraging" size={52} />
              <div>
                <p className="text-xs font-medium text-[#5B6472] dark:text-[#9AA5B8]">
                  Bloc D · Production libre avec Jarvis
                </p>
                <h2 className="text-lg font-bold">{dayData.production.promptFr}</h2>
              </div>
            </div>

            <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
              Mots conseillés : {(dayData.production?.mustUseWords || []).join(', ')}
            </p>

            <textarea
              rows={4}
              disabled={Boolean(prodResult)}
              value={prodText}
              onChange={(e) => setProdText(e.target.value)}
              placeholder="Write your sentences in English..."
              className="w-full rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-[#F7F8FB] dark:bg-[#0F1218] p-4 text-base"
            />

            {isSpeechRecognitionSupported() && !prodResult && (
              <button
                type="button"
                onClick={() => {
                  if (micActive) {
                    stopMicRef.current?.();
                    setMicActive(false);
                  } else {
                    setMicActive(true);
                    stopMicRef.current = startEnglishRecognition({
                      onResult: (tr) => setProdText((p) => (p ? `${p} ${tr}` : tr)),
                      onError: () => {},
                      onEnd: () => setMicActive(false),
                    });
                  }
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-sm font-medium inline-flex items-center gap-2"
              >
                {micActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{micActive ? 'Arrêter la dictée' : 'Dicter à voix haute'}</span>
              </button>
            )}

            {prodError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#FEE2E2] dark:bg-[#FEE2E2]/15 text-[#B91C1C] dark:text-[#F87171] text-sm flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{prodError}</span>
              </div>
            )}

            {prodResult ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#DCFCE7]/70 dark:bg-[#15803D]/25 space-y-2.5">
                  <p className="text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
                    {prodResult.praiseFr}
                  </p>
                  <p className="text-base font-medium">Version naturelle : {prodResult.recast}</p>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglish(prodResult.recast, {
                        voiceName: settings.voice,
                        rate: settings.speechRate,
                      })
                    }
                    className="min-h-[40px] px-3 rounded-xl bg-white/80 dark:bg-[#181D27] text-xs font-semibold text-[#3B5BDB] dark:text-[#7C9BFF] inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Écouter la version naturelle</span>
                  </button>
                  {(prodResult.corrections || []).map((c, idx) => (
                    <p key={idx} className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
                      {c.wrong} → {c.right} · {c.ruleFr}
                    </p>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={advanceBlock}
                  className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold"
                >
                  Voir le bilan du jour
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={prodLoading}
                onClick={submitProduction}
                className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold disabled:opacity-60"
              >
                {prodLoading ? 'Correction par Jarvis...' : 'Faire corriger par Jarvis'}
              </button>
            )}
          </div>
        )}
      </main>

      {/* Pause Modal */}
      {pauseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Demander une pause</h3>
              <span className="text-xs font-mono-num text-[#5B6472] dark:text-[#9AA5B8]">
                {pausesUsed}/{settings.maxPauses} pauses · {Math.round(pauseSecondsUsed / 60)}/
                {settings.pauseBudgetMin} min
              </span>
            </div>

            {showBuiltInDict ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#3B5BDB] dark:text-[#7C9BFF]">
                  <Book className="w-4 h-4" />
                  <span>Dictionnaire intégré (évite de sortir de l’app)</span>
                </div>
                <input
                  type="search"
                  value={dictQuery}
                  onChange={(e) => setDictQuery(e.target.value)}
                  placeholder="Cherche un mot ici..."
                  className="w-full h-11 px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-[#F7F8FB] dark:bg-[#0F1218] text-sm"
                />
                <div className="max-h-44 overflow-y-auto divide-y divide-[#E2E5EA] dark:divide-[#262E3D]">
                  {dictResults.map((w) => (
                    <div key={w.id} className="py-2 text-sm">
                      <span className="font-semibold">{w.word}</span> · {w.translationFr}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowBuiltInDict(false);
                    setPauseModalOpen(false);
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] text-sm font-semibold"
                >
                  C’est bon, je reprends la session
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmPauseOrExit(true)}
                  className="w-full min-h-[40px] text-xs font-medium text-[#5B6472] underline"
                >
                  Sortir quand même (5 min max)
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  {EXIT_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setSelectedExitReason(o.id)}
                      className={`w-full text-left p-3 rounded-xl border text-sm ${
                        selectedExitReason === o.id
                          ? 'border-[#3B5BDB] dark:border-[#7C9BFF] bg-[#E7ECFF]/50 dark:bg-[#242D44] font-medium'
                          : 'border-[#E2E5EA] dark:border-[#262E3D]'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>

                {EXIT_OPTIONS.find((o) => o.id === selectedExitReason)?.needsSentence && (
                  <input
                    type="text"
                    value={exitSentence}
                    onChange={(e) => setExitSentence(e.target.value)}
                    placeholder="Précise ton motif en une phrase claire..."
                    className="w-full h-11 px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#0F1218] text-sm"
                  />
                )}

                {selectedExitReason === 'other' && (
                  <p className="text-xs text-[#B45309] dark:text-[#FBBF24]">
                    Aucune pause pour distraction : ce choix enregistre les blocs déjà faits et clôt la session comme partielle.
                  </p>
                )}

                {exitError && (
                  <p className="text-xs text-[#B91C1C] dark:text-[#F87171] font-medium">
                    {exitError}
                  </p>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={validatingExit}
                    onClick={() => handleConfirmPauseOrExit(true)}
                    className="flex-1 min-h-[48px] rounded-xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] text-sm font-semibold"
                  >
                    {selectedExitReason === 'other'
                      ? 'Terminer en partielle'
                      : validatingExit
                        ? 'Vérification...'
                        : 'Valider la pause'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPauseModalOpen(false)}
                    className="min-h-[48px] px-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-sm"
                  >
                    Annuler
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
