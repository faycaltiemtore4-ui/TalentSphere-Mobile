import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, ArrowRight, CheckCircle2, AlertCircle, RotateCcw, Download, Mic, MicOff } from 'lucide-react';
import { LEVEL_TEST_QUESTIONS } from '../content/curriculum';
import {
  advanceAdaptiveState,
  applyWritingShift,
  clearPlacementDraft,
  computeAdaptiveSummary,
  createInitialAdaptiveState,
  evaluateWritingLocally,
  getEntryPointForLevel,
  loadPlacementDraft,
  pickNextQuestion,
  savePlacementDraft,
  type PlacementDraft,
} from '../engine/levelTestEngine';
import { db, todayISO } from '../data/db';
import { seedWeakTagCards, addErrorAndSrsCard } from '../data/repositories';
import { aiService } from '../services/aiService';
import { isSpeechRecognitionSupported, speakEnglish, startEnglishRecognition } from '../services/speechService';
import type { CefrLevel, LearningGoal, LevelTestRecord, SettingsRecord, SkillKey } from '../types';
import { Mascot } from '../components/Mascot';
import { ProgressBar } from '../components/ProgressBar';

interface PlacementFlowProps {
  settings: SettingsRecord;
  mode?: 'placement' | 'J30' | 'J60' | 'J90';
  onCompleted: () => void;
  onCancel?: () => void; // only available for J30/J60/J90 or re-test from Settings
}

export const PlacementFlow: React.FC<PlacementFlowProps> = ({
  settings,
  mode = 'placement',
  onCompleted,
  onCancel,
}) => {
  const initialDraft = useMemo<PlacementDraft>(() => {
    if (mode === 'placement') {
      const saved = loadPlacementDraft();
      if (saved) return saved;
    }
    return {
      step: mode === 'placement' ? 'welcome' : 'adaptive',
      goal: settings.goal || 'both',
      adaptive: createInitialAdaptiveState(),
      speakingScore: 65,
      speakingTranscript: '',
      writingText: '',
    };
  }, [mode, settings.goal]);

  const [step, setStep] = useState<PlacementDraft['step']>(initialDraft.step);
  const [goal, setGoal] = useState<LearningGoal>(initialDraft.goal);
  const [adaptive, setAdaptive] = useState(initialDraft.adaptive);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [speakingScore, setSpeakingScore] = useState<number>(initialDraft.speakingScore ?? 65);
  const [speakingTranscript, setSpeakingTranscript] = useState<string>(initialDraft.speakingTranscript ?? '');
  const [speakingMicOn, setSpeakingMicOn] = useState(false);
  const stopSpeakingMicRef = useRef<(() => void) | null>(null);
  const [writingText, setWritingText] = useState(initialDraft.writingText);
  const [submittingWriting, setSubmittingWriting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [finalResult, setFinalResult] = useState<{
    level: CefrLevel;
    skillProfile: Record<SkillKey, number>;
    weakTags: string[];
    feedbackFr: string;
    seededCardsCount: number;
    entryDay: number;
  } | null>(null);

  useEffect(() => {
    if (mode === 'placement' && step !== 'result') {
      savePlacementDraft({ step, goal, adaptive, speakingScore, speakingTranscript, writingText });
    }
  }, [mode, step, goal, adaptive, speakingScore, speakingTranscript, writingText]);

  const currentQuestion = useMemo(
    () => pickNextQuestion(LEVEL_TEST_QUESTIONS, adaptive),
    [adaptive]
  );

  useEffect(() => {
    if (step === 'adaptive' && !currentQuestion) {
      setStep('speaking');
    }
  }, [step, currentQuestion]);

  const speakingPromptSentence = useMemo(() => {
    const base = computeAdaptiveSummary(adaptive?.answers || []).baseLevel;
    if (base === 'A1') return 'Every morning I open my laptop and check the battery.';
    if (base === 'B1' || base === 'B1+') {
      return 'Although the signal dropped yesterday, I suggest testing the gateway indoors.';
    }
    return 'Yesterday I went to the lab and tested a new sensor.';
  }, [adaptive?.answers]);

  const handleAnswer = (dontKnow: boolean) => {
    if (!currentQuestion) return;
    if (!dontKnow && !selectedOption) return;

    const isCorrect = !dontKnow && selectedOption === currentQuestion.answer;
    const nextAdaptive = advanceAdaptiveState(adaptive, currentQuestion, isCorrect, dontKnow);
    setAdaptive(nextAdaptive);
    setSelectedOption(null);

    if (nextAdaptive.finished) {
      setStep('speaking');
    }
  };

  const evaluateTranscriptScore = (target: string, spoken: string): number => {
    const norm = (s: string) =>
      s.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter((w) => w.length > 2);
    const targetWords = Array.from(new Set(norm(target)));
    const spokenSet = new Set(norm(spoken));
    if (targetWords.length === 0) return 65;
    const matches = targetWords.filter((w) => spokenSet.has(w)).length;
    return Math.min(95, Math.max(35, Math.round((matches / targetWords.length) * 100)));
  };

  const handleToggleSpeakingMic = () => {
    if (speakingMicOn) {
      stopSpeakingMicRef.current?.();
      setSpeakingMicOn(false);
      return;
    }
    setSpeakingMicOn(true);
    stopSpeakingMicRef.current = startEnglishRecognition({
      onResult: (transcript) => {
        setSpeakingTranscript(transcript);
        setSpeakingScore(evaluateTranscriptScore(speakingPromptSentence, transcript));
      },
      onError: () => setSpeakingMicOn(false),
      onEnd: () => setSpeakingMicOn(false),
    });
  };

  const handleWritingSubmit = async () => {
    if (writingText.trim().length < 8) {
      setApiError('Écris au moins deux courtes phrases en anglais avant de valider.');
      return;
    }
    setApiError(null);
    setSubmittingWriting(true);

    const safeAnswers = Array.isArray(adaptive?.answers) ? adaptive.answers : [];
    const summary = computeAdaptiveSummary(safeAnswers, speakingScore);
    try {
      let evalRes;
      try {
        evalRes = await aiService.evaluatePlacement({
          writing: writingText.trim(),
          goal,
          adaptiveLevel: summary.baseLevel,
        });
      } catch {
        // Offline / missing key fallback: never block entry into the 90-day program
        evalRes = evaluateWritingLocally(writingText.trim(), summary.baseLevel);
      }

      const corrections = Array.isArray(evalRes?.corrections) ? evalRes.corrections : [];
      const finalLevel = applyWritingShift(summary.baseLevel, Number(evalRes?.levelShift) || 0);
      const writingScore = Math.round(
        ((Number(evalRes?.scoreAccuracy) || 65) +
          (Number(evalRes?.scoreVocab) || 65) +
          (Number(evalRes?.scoreClarity) || 70)) /
          3
      );
      const skillProfile: Record<SkillKey, number> = {
        ...summary.skillProfile,
        writing: writingScore,
      };
      const mergedWeakTags = Array.from(
        new Set([
          ...(Array.isArray(summary.weakTags) ? summary.weakTags : []),
          ...corrections.map((c) => (c?.ruleTag || 'grammar').toLowerCase()),
        ])
      ).slice(0, 6);

      const entry = getEntryPointForLevel(finalLevel);
      const today = todayISO();

      const testRecord: LevelTestRecord = {
        date: today,
        kind: mode,
        answers: safeAnswers,
        scorePerLevel: summary.scorePerLevel,
        skillProfile,
        estimatedLevel: finalLevel,
        weakTags: mergedWeakTags,
        writingText: writingText.trim(),
        writingFeedbackFr: evalRes?.feedbackFr || 'Bien joué pour cette production !',
      };

      await db.levelTests.add(testRecord);
      await db.productionLog.add({
        date: today,
        source: 'placement',
        prompt: 'Production libre du test de placement',
        userText: writingText.trim(),
        correctedText:
          corrections.length > 0
            ? corrections.map((c) => c?.right || '').filter(Boolean).join(' · ') || writingText.trim()
            : writingText.trim(),
        ruleTags: corrections.map((c) => c?.ruleTag || 'grammar'),
      });

      // Seed exact missed placement questions + weak tag SRS cards & writing corrections
      const missedQuestions = safeAnswers
        .filter((a) => !a.correct)
        .map((a) => LEVEL_TEST_QUESTIONS.find((q) => q.id === a.questionId))
        .filter((q): q is NonNullable<typeof q> => Boolean(q))
        .map((q) => ({
          question: q.question,
          answer: q.answer,
          ruleTag: q.ruleTag,
          ruleFr: q.ruleFr,
        }));

      let seededCardsCount = await seedWeakTagCards(mergedWeakTags, missedQuestions);
      for (const c of corrections) {
        await addErrorAndSrsCard({
          wrong: c?.wrong || '',
          right: c?.right || '',
          ruleTag: c?.ruleTag || 'grammar',
          ruleFr: c?.ruleFr || '',
          topic: 'placement',
        });
        seededCardsCount += 1;
      }

      const nextSettingsPatch: Partial<SettingsRecord> = {
        goal,
        currentLevel: finalLevel,
        placementDone: true,
        diagnosticWeakTags: mergedWeakTags,
        diagnosticSkills: skillProfile,
      };
      if (mode === 'placement') {
        nextSettingsPatch.entryPoint = entry.entryDay;
        nextSettingsPatch.currentDay = entry.entryDay;
        nextSettingsPatch.startDate = today;
      }
      await db.settings.update('default', nextSettingsPatch);

      if (mode === 'placement') {
        clearPlacementDraft();
      }

      setFinalResult({
        level: finalLevel,
        skillProfile,
        weakTags: mergedWeakTags,
        feedbackFr: evalRes?.feedbackFr || 'Bien joué pour cette production !',
        seededCardsCount,
        entryDay: mode === 'placement' ? entry.entryDay : settings.currentDay,
      });
      setStep('result');
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer ton bilan pour le moment.'
      );
    } finally {
      setSubmittingWriting(false);
    }
  };

  const answersCount = Array.isArray(adaptive?.answers) ? adaptive.answers.length : 0;
  const progressPct = Math.min(100, Math.round((answersCount / 16) * 100));

  return (
    <div className="min-h-screen bg-[#F7F8FB] dark:bg-[#0F1218] text-[#1B1F2A] dark:text-[#EEF1F6] flex flex-col">
      {/* Compact top progress header */}
      <header className="sticky top-0 z-20 bg-[#F7F8FB]/95 dark:bg-[#0F1218]/95 backdrop-blur-md border-b border-[#E2E5EA] dark:border-[#262E3D]">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display font-bold text-base truncate">
              {mode === 'placement' ? 'Test de placement' : `Test de niveau ${mode}`}
            </span>
          </div>
          {step === 'adaptive' && (
            <div className="flex items-center gap-3 flex-1 max-w-xs">
              <ProgressBar value={progressPct} label="Avancement du test" />
              <span className="text-xs font-mono-num text-[#5B6472] dark:text-[#9AA5B8] whitespace-nowrap shrink-0">
                Q {answersCount + 1}
              </span>
            </div>
          )}
          {onCancel && step !== 'result' && (
            <button
              type="button"
              onClick={onCancel}
              className="text-sm font-medium text-[#5B6472] dark:text-[#9AA5B8] hover:text-[#1B1F2A] dark:hover:text-white min-h-[44px] px-2 whitespace-nowrap shrink-0"
            >
              Annuler
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 md:py-10 flex flex-col justify-center">
        {step === 'welcome' && (
          <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-6">
            <div className="flex items-center gap-4">
              <Mascot expression="happy" size={64} />
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Bonjour {settings.userName}</h1>
                <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                  Parcours 90 jours · A2 vers B1
                </p>
              </div>
            </div>

            <div className="space-y-3 text-base leading-relaxed text-[#1B1F2A] dark:text-[#EEF1F6]">
              <p>
                Avant d’ouvrir ton programme, je mesure précisément ton point de départ en 10 à 12 minutes.
              </p>
              <p className="text-[#5B6472] dark:text-[#9AA5B8]">
                Il n’y a aucune note éliminatoire. Si tu hésites sur une question, utilise « Je ne sais pas » pour éviter de fausser ton parcours.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStep('goal')}
              className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
            >
              <span>Commencer l’évaluation</span>
              <ArrowRight className="w-5 h-5" />
            </button>

            <div className="pt-1 text-center">
              <a
                href="/api/flutter-project.zip"
                download="teacher-jarvis-flutter.zip"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3 text-sm font-medium text-[#3B5BDB] dark:text-[#7C9BFF] hover:underline"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Télécharger le projet natif Flutter Android (.zip)</span>
              </a>
            </div>
          </div>
        )}

        {step === 'goal' && (
          <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-6">
            <div className="flex items-center gap-3">
              <Mascot expression="encouraging" size={52} />
              <div>
                <h2 className="text-xl font-bold">Ton objectif principal</h2>
                <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                  Ce choix adapte le vocabulaire de tes exemples.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {[
                {
                  id: 'both' as LearningGoal,
                  title: 'Les deux (recommandé)',
                  desc: 'Vie quotidienne + électronique, IoT, télécoms et projets',
                },
                {
                  id: 'telecom' as LearningGoal,
                  title: 'Anglais technique & télécoms',
                  desc: 'Capteurs, réseaux, circuits, rapports techniques',
                },
                {
                  id: 'general' as LearningGoal,
                  title: 'Anglais général',
                  desc: 'Conversations du quotidien, déplacements et lecture',
                },
              ].map((opt) => {
                const active = goal === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGoal(opt.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors min-h-[64px] ${
                      active
                        ? 'border-[#3B5BDB] dark:border-[#7C9BFF] bg-[#E7ECFF]/60 dark:bg-[#242D44]'
                        : 'border-[#E2E5EA] dark:border-[#262E3D] hover:bg-[#F7F8FB] dark:hover:bg-[#1E2533]'
                    }`}
                  >
                    <div className="font-semibold text-base">{opt.title}</div>
                    <div className="text-sm text-[#5B6472] dark:text-[#9AA5B8] mt-0.5">{opt.desc}</div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setStep('adaptive')}
              className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base"
            >
              Passer aux questions
            </button>
          </div>
        )}

        {step === 'adaptive' && currentQuestion && (
          <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-6">
            <div className="flex items-center justify-between gap-2 text-sm text-[#5B6472] dark:text-[#9AA5B8]">
              <span>{currentQuestion.promptFr}</span>
              <span className="font-mono-num whitespace-nowrap shrink-0">
                {answersCount + 1} / 24 max
              </span>
            </div>

            {currentQuestion.audioText && (
              <button
                type="button"
                onClick={() =>
                  speakEnglish(currentQuestion.audioText!, {
                    voiceName: settings.voice,
                    rate: settings.speechRate,
                  })
                }
                className="inline-flex items-center gap-2.5 px-4 py-3 min-h-[48px] rounded-xl bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF] font-semibold text-sm"
              >
                <Volume2 className="w-5 h-5" />
                <span>Écouter la phrase</span>
              </button>
            )}

            <p className="text-xl font-medium leading-snug text-[#1B1F2A] dark:text-[#EEF1F6]">
              {currentQuestion.question}
            </p>

            <div className="space-y-3">
              {(currentQuestion.options || []).map((opt) => {
                const selected = selectedOption === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSelectedOption(opt)}
                    className={`w-full min-h-[56px] px-4 py-3 rounded-xl border text-left text-base font-medium transition-colors ${
                      selected
                        ? 'border-[#3B5BDB] dark:border-[#7C9BFF] bg-[#E7ECFF] dark:bg-[#242D44] text-[#1B1F2A] dark:text-white'
                        : 'border-[#E2E5EA] dark:border-[#262E3D] hover:bg-[#F7F8FB] dark:hover:bg-[#1E2533]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                disabled={!selectedOption}
                onClick={() => handleAnswer(false)}
                className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base disabled:opacity-40 transition-opacity"
              >
                Valider
              </button>

              <button
                type="button"
                onClick={() => handleAnswer(true)}
                className="w-full min-h-[48px] text-sm font-medium text-[#5B6472] dark:text-[#9AA5B8] hover:text-[#1B1F2A] dark:hover:text-white transition-colors"
              >
                Je ne sais pas
              </button>
            </div>
          </div>
        )}

        {step === 'speaking' && (
          <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-6">
            <div className="flex items-center gap-4">
              <Mascot expression="encouraging" size={56} />
              <div>
                <h2 className="text-xl font-bold">Vérification orale rapide</h2>
                <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                  Écoute la phrase puis lis-la à voix haute pour calibrer ta prononciation.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D] space-y-3">
              <p className="text-lg font-medium">{speakingPromptSentence}</p>
              <button
                type="button"
                onClick={() =>
                  speakEnglish(speakingPromptSentence, {
                    voiceName: settings.voice,
                    rate: Math.min(0.95, settings.speechRate),
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF] font-semibold text-sm"
              >
                <Volume2 className="w-4 h-4" />
                <span>Écouter le modèle</span>
              </button>
            </div>

            {isSpeechRecognitionSupported() ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleToggleSpeakingMic}
                  className={`w-full h-14 rounded-2xl border font-semibold text-base flex items-center justify-center gap-2 ${
                    speakingMicOn
                      ? 'border-[#B91C1C] bg-[#FEE2E2]/40 text-[#B91C1C] dark:text-[#F87171]'
                      : 'border-[#3B5BDB] dark:border-[#7C9BFF] text-[#3B5BDB] dark:text-[#7C9BFF]'
                  }`}
                >
                  {speakingMicOn ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  <span>{speakingMicOn ? 'Arrêter le micro' : 'Lire la phrase au micro'}</span>
                </button>

                {speakingTranscript && (
                  <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                    Entendu : « {speakingTranscript} » ({speakingScore}%)
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                  Lis la phrase à voix haute puis indique comment tu t’es senti :
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Difficile', score: 45 },
                    { label: 'Correct', score: 68 },
                    { label: 'Fluide', score: 85 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setSpeakingScore(opt.score)}
                      className={`min-h-[48px] rounded-xl border text-sm font-medium ${
                        speakingScore === opt.score
                          ? 'border-[#3B5BDB] bg-[#E7ECFF]/60 dark:bg-[#242D44] font-semibold'
                          : 'border-[#E2E5EA] dark:border-[#262E3D]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                stopSpeakingMicRef.current?.();
                setSpeakingMicOn(false);
                setStep('writing');
              }}
              className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base"
            >
              Passer à l’écrit final
            </button>
          </div>
        )}

        {step === 'writing' && (
          <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-6">
            <div className="flex items-center gap-4">
              <Mascot expression="thinking" size={56} />
              <div>
                <h2 className="text-xl font-bold">Dernière étape : 2 à 3 phrases libres</h2>
                <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                  Jarvis évalue ton expression pour affiner ton niveau.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D] text-sm space-y-1">
              <p className="font-semibold">Consigne en anglais :</p>
              <p className="text-[#5B6472] dark:text-[#9AA5B8]">
                Write 2 or 3 sentences in English about what you did yesterday or a technical project you are working on.
              </p>
            </div>

            <textarea
              rows={4}
              value={writingText}
              onChange={(e) => setWritingText(e.target.value)}
              placeholder="Yesterday I went to the lab and tested..."
              className="w-full rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#0F1218] p-4 text-base focus:outline-none focus:ring-2 focus:ring-[#3B5BDB] dark:focus:ring-[#7C9BFF]"
            />

            {apiError && (
              <div
                role="alert"
                className="flex items-start gap-3 p-4 rounded-xl bg-[#FEE2E2] dark:bg-[#FEE2E2]/15 text-[#B91C1C] dark:text-[#F87171] text-sm"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-2">
                  <p>{apiError}</p>
                  <button
                    type="button"
                    onClick={handleWritingSubmit}
                    className="inline-flex items-center gap-1.5 font-semibold underline"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Réessayer
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={submittingWriting}
              onClick={handleWritingSubmit}
              className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base disabled:opacity-60"
            >
              {submittingWriting ? 'Analyse par Jarvis...' : 'Voir mon point de départ'}
            </button>
          </div>
        )}

        {step === 'result' && finalResult && (
          <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card space-y-6">
            <div className="text-center space-y-2">
              <p className="text-sm font-medium text-[#5B6472] dark:text-[#9AA5B8]">
                Ton point de départ
              </p>
              <div className="text-4xl font-display font-extrabold text-[#3B5BDB] dark:text-[#7C9BFF]">
                {finalResult.level}
              </div>
              <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
                {getEntryPointForLevel(finalResult.level).phaseTitle}
              </p>
            </div>

            <div className="flex items-start gap-3 p-4 rounded-xl bg-[#E7ECFF]/60 dark:bg-[#242D44]">
              <Mascot expression="happy" size={48} />
              <div className="text-sm leading-relaxed space-y-1">
                <p className="font-medium text-[#1B1F2A] dark:text-[#EEF1F6]">
                  {finalResult.feedbackFr}
                </p>
                <p className="text-[#5B6472] dark:text-[#9AA5B8]">
                  {getEntryPointForLevel(finalResult.level).description}
                </p>
                <p className="text-xs font-semibold text-[#3B5BDB] dark:text-[#7C9BFF] pt-1">
                  {finalResult.seededCardsCount} carte(s) de révision créées automatiquement · Sessions adaptées à tes priorités
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {[
                { label: 'Grammaire', val: finalResult.skillProfile.grammar },
                { label: 'Vocabulaire', val: finalResult.skillProfile.vocab },
                { label: 'Écoute', val: finalResult.skillProfile.listening },
                { label: 'Oral', val: finalResult.skillProfile.speaking },
                { label: 'Écriture', val: finalResult.skillProfile.writing },
              ].map((s) => (
                <div key={s.label} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{s.label}</span>
                    <span className="font-mono-num text-[#5B6472] dark:text-[#9AA5B8]">
                      {s.val}%
                    </span>
                  </div>
                  <ProgressBar value={s.val} label={s.label} />
                </div>
              ))}
            </div>

            {finalResult.weakTags.length > 0 && (
              <div className="text-sm text-[#5B6472] dark:text-[#9AA5B8] pt-1">
                <span className="font-medium text-[#1B1F2A] dark:text-[#EEF1F6]">
                  Injecté en priorité dans tes sessions :{' '}
                </span>
                <span>{finalResult.weakTags.join(' · ')}</span>
              </div>
            )}

            <button
              type="button"
              onClick={onCompleted}
              className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>Voir mon parcours</span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
