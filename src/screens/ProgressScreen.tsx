import React, { useEffect, useState } from 'react';
import { Download, Award, FileText, BookOpen, AlertTriangle, Settings } from 'lucide-react';
import { db } from '../data/db';
import { isCardMastered } from '../engine/srsEngine';
import {
  generateFinalReportText,
  getWeeklySummary,
} from '../data/repositories';
import type { LevelTestRecord, SettingsRecord } from '../types';
import { ProgressBar } from '../components/ProgressBar';

interface ProgressScreenProps {
  settings: SettingsRecord;
  onStartMilestoneTest: (kind: 'J30' | 'J60' | 'J90') => void;
  onSettingsUpdated: () => void;
  onOpenWords: () => void;
  onOpenErrors: () => void;
  onOpenSettings: () => void;
}

export const ProgressScreen: React.FC<ProgressScreenProps> = ({
  settings,
  onStartMilestoneTest,
  onSettingsUpdated,
  onOpenWords,
  onOpenErrors,
  onOpenSettings,
}) => {
  const [tests, setTests] = useState<LevelTestRecord[]>([]);
  const [masteredCount, setMasteredCount] = useState(0);
  const [activeErrors, setActiveErrors] = useState(0);
  const [weekly, setWeekly] = useState<Awaited<ReturnType<typeof getWeeklySummary>> | null>(null);
  const [goalSavedMsg, setGoalSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const [tList, cards, errCount, wSum] = await Promise.all([
        db.levelTests.toArray(),
        db.cards.toArray(),
        db.errorLog.count(),
        getWeeklySummary(),
      ]);
      setTests(tList);
      setMasteredCount(cards.filter((c) => c.type === 'word' && isCardMastered(c)).length);
      setActiveErrors(errCount);
      setWeekly(wSum);
    };
    load();
  }, []);

  const latestTest = tests[tests.length - 1];
  const prevTest = tests.length >= 2 ? tests[tests.length - 2] : null;
  const skills = latestTest?.skillProfile || {
    grammar: 55,
    vocab: 60,
    reading: 60,
    listening: 50,
    writing: 55,
    speaking: 60,
  };

  const handleExportReport = async () => {
    const text = await generateFinalReportText();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `teacher-jarvis-rapport-${settings.currentDay}j.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const chooseNextWeekGoal = async (preset: {
    label: string;
    sessions: number;
    sentences: number;
    words: number;
    minutes: number;
  }) => {
    await db.settings.update('default', {
      weeklyTargets: {
        sessions: preset.sessions,
        sentences: preset.sentences,
        words: preset.words,
        minutes: preset.minutes,
      },
    });
    setGoalSavedMsg(`Objectif choisi pour la semaine prochaine : ${preset.label}`);
    onSettingsUpdated();
  };

  const levelToY = (lvl: string) => {
    const map: Record<string, number> = { A1: 85, A2: 65, 'A2+': 50, B1: 30, 'B1+': 15 };
    return map[lvl] ?? 65;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Progression</h1>
        <button
          type="button"
          onClick={handleExportReport}
          className="min-h-[44px] px-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#181D27] text-sm font-medium inline-flex items-center gap-2 hover:bg-[#F7F8FB] dark:hover:bg-[#1E2533]"
        >
          <Download className="w-4 h-4" />
          <span>Exporter journal & bilan</span>
        </button>
      </div>

      {/* Block 1 & 2: Estimated Level + Tests Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-4 bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card flex flex-col justify-between space-y-4">
          <div>
            <p className="text-xs font-medium text-[#5B6472] dark:text-[#9AA5B8]">
              Niveau estimé actuel
            </p>
            <div className="text-5xl font-display font-extrabold text-[#3B5BDB] dark:text-[#7C9BFF] mt-2">
              {settings.currentLevel}
            </div>
            <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8] mt-2 tabular-nums">
              {masteredCount} / 500 mots maîtrisés · {activeErrors} erreur(s) suivie(s)
            </p>
          </div>

          <div className="pt-4 border-t border-[#E2E5EA] dark:border-[#262E3D] space-y-2">
            <p className="text-xs font-medium text-[#5B6472] dark:text-[#9AA5B8]">
              Tests jalons disponibles
            </p>
            <div className="flex flex-wrap gap-2">
              {(['J30', 'J60', 'J90'] as const).map((k) => {
                const done = tests.some((t) => t.kind === k);
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onStartMilestoneTest(k)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border ${
                      done
                        ? 'border-[#15803D]/40 text-[#15803D] dark:text-[#4ADE80]'
                        : 'border-[#3B5BDB]/40 text-[#3B5BDB] dark:text-[#7C9BFF]'
                    }`}
                  >
                    {done ? `Refaire ${k}` : `Passer ${k}`}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="lg:col-span-8 bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Courbe de niveau (J1 → J90)</h2>
            <span className="text-xs text-[#5B6472] dark:text-[#9AA5B8] tabular-nums">
              {tests.length} test(s) passé(s)
            </span>
          </div>

          <div className="w-full h-36 bg-[#F7F8FB] dark:bg-[#0F1218] rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] p-3">
            <svg viewBox="0 0 400 100" className="w-full h-full overflow-visible">
              {/* Horizontal CEFR guide lines */}
              {[
                { label: 'B1+', y: 15 },
                { label: 'B1', y: 30 },
                { label: 'A2+', y: 50 },
                { label: 'A2', y: 65 },
                { label: 'A1', y: 85 },
              ].map((g) => (
                <g key={g.label}>
                  <line
                    x1="36"
                    y1={g.y}
                    x2="388"
                    y2={g.y}
                    className="stroke-[#E2E5EA] dark:stroke-[#262E3D]"
                    strokeDasharray="3 3"
                  />
                  <text
                    x="4"
                    y={g.y + 4}
                    className="fill-[#5B6472] dark:fill-[#9AA5B8] text-[10px]"
                  >
                    {g.label}
                  </text>
                </g>
              ))}

              {tests.length > 1 && (
                <polyline
                  fill="none"
                  className="stroke-[#3B5BDB] dark:stroke-[#7C9BFF]"
                  strokeWidth="2.5"
                  points={(tests || [])
                    .map((t, idx) => {
                      const x = 60 + (idx * 300) / Math.max(1, tests.length - 1);
                      const y = levelToY(t.estimatedLevel);
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
              )}

              {(tests || []).map((t, idx) => {
                const x =
                  tests.length === 1
                    ? 80
                    : 60 + (idx * 300) / Math.max(1, tests.length - 1);
                const y = levelToY(t.estimatedLevel);
                return (
                  <g key={`${t.kind}-${idx}`}>
                    <circle
                      cx={x}
                      cy={y}
                      r="5"
                      className="fill-[#3B5BDB] dark:fill-[#7C9BFF]"
                    />
                    <text
                      x={x}
                      y={y - 9}
                      textAnchor="middle"
                      className="fill-[#1B1F2A] dark:fill-[#EEF1F6] text-[10px] font-semibold"
                    >
                      {t.kind === 'placement' ? 'J1' : t.kind} ({t.estimatedLevel})
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>
      </div>

      {/* Block 3: Skills Breakdown */}
      <section className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card space-y-4">
        <h2 className="text-lg font-semibold">Compétences mesurées</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { key: 'grammar' as const, label: 'Grammaire' },
            { key: 'vocab' as const, label: 'Vocabulaire' },
            { key: 'listening' as const, label: 'Écoute' },
            { key: 'speaking' as const, label: 'Expression orale' },
            { key: 'writing' as const, label: 'Expression écrite' },
          ].map((sk) => {
            const val = skills[sk.key] ?? 50;
            const prevVal = prevTest?.skillProfile?.[sk.key];
            const delta = prevVal !== undefined ? val - prevVal : null;
            return (
              <div key={sk.key} className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{sk.label}</span>
                  <span className="font-mono-num text-[#5B6472] dark:text-[#9AA5B8]">
                    {val}%
                    {delta !== null && delta !== 0
                      ? ` (${delta > 0 ? `+${delta}` : delta}%)`
                      : ''}
                  </span>
                </div>
                <ProgressBar value={val} label={sk.label} />
              </div>
            );
          })}
        </div>
      </section>

      {/* Weekly Report */}
      {weekly && (
        <section className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[#3B5BDB] dark:text-[#7C9BFF]" />
              <h2 className="text-lg font-semibold">Bilan de la semaine (7 jours)</h2>
            </div>
            <span className="text-sm font-mono-num text-[#5B6472] dark:text-[#9AA5B8]">
              {weekly.activeDays} / 7 jours actifs
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              {
                label: 'Sessions complètes',
                val: weekly.completeSessions,
                target: settings.weeklyTargets?.sessions ?? 5,
              },
              {
                label: 'Phrases produites',
                val: weekly.sentencesProduced,
                target: settings.weeklyTargets?.sentences ?? 15,
              },
              {
                label: 'Mots nouveaux',
                val: weekly.newWords,
                target: settings.weeklyTargets?.words ?? 40,
              },
              {
                label: 'Minutes focus',
                val: weekly.focusMinutes,
                target: settings.weeklyTargets?.minutes ?? 125,
              },
            ].map((m) => (
              <div
                key={m.label}
                className="p-4 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D]"
              >
                <div className="text-xl font-display font-bold tabular-nums">
                  {m.val}{' '}
                  <span className="text-xs font-normal text-[#5B6472] dark:text-[#9AA5B8]">
                    / {m.target}
                  </span>
                </div>
                <div className="text-xs text-[#5B6472] dark:text-[#9AA5B8] mt-1">{m.label}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#E2E5EA] dark:border-[#262E3D] text-sm">
            <div>
              <p className="font-semibold mb-1">Taux de rappel & erreurs fréquentes</p>
              <p className="text-[#5B6472] dark:text-[#9AA5B8]">
                Rappel cartes : {weekly.recallRate}% · Mots maîtrisés (&gt;21 j) : {weekly.masteredWords}
              </p>
              {Array.isArray(weekly.topErrorTags) && weekly.topErrorTags.length > 0 && (
                <p className="text-[#5B6472] dark:text-[#9AA5B8] mt-1">
                  Top règles à revoir :{' '}
                  {weekly.topErrorTags.map((e) => `${e.tag} (${e.count})`).join(' · ')}
                </p>
              )}
            </div>

            <div>
              <p className="font-semibold mb-1">Sorties enregistrées ({weekly.totalExits})</p>
              <p className="text-[#5B6472] dark:text-[#9AA5B8]">
                Urgence {weekly.exitsByReason.emergency} · Besoin {weekly.exitsByReason.physiological} ·
                Imposé {weekly.exitsByReason.imposed} · Recherche {weekly.exitsByReason.lookup} ·
                Technique {weekly.exitsByReason.technical} · Autre {weekly.exitsByReason.other}
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E2E5EA] dark:border-[#262E3D] space-y-2">
            <p className="text-sm font-semibold flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#3B5BDB] dark:text-[#7C9BFF]" />
              <span>Choisir ton cap pour la semaine prochaine</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { label: 'Rythme consolidé (5 sessions)', sessions: 5, sentences: 15, words: 40, minutes: 125 },
                { label: 'Rythme intensif (6 sessions)', sessions: 6, sentences: 20, words: 50, minutes: 150 },
                { label: 'Semaine chargée (4 sessions)', sessions: 4, sentences: 12, words: 30, minutes: 100 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => chooseNextWeekGoal(preset)}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-xs font-medium hover:border-[#3B5BDB] text-left"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {goalSavedMsg && (
              <p className="text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
                {goalSavedMsg}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Reference Toolbox */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Outils & bibliothèque de référence</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={onOpenWords}
            className="text-left bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-4 shadow-card flex items-center gap-3.5 hover:border-[#3B5BDB]/50 transition-colors min-h-[76px]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#E7ECFF] dark:bg-[#242D44] flex items-center justify-center text-[#3B5BDB] dark:text-[#7C9BFF] shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-sm">Lexique 500 mots</p>
              <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
                Consultation libre & audio
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenErrors}
            className="text-left bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-4 shadow-card flex items-center gap-3.5 hover:border-[#3B5BDB]/50 transition-colors min-h-[76px]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] dark:bg-[#422006] flex items-center justify-center text-[#B45309] dark:text-[#FBBF24] shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-sm">Journal d’erreurs</p>
              <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8] tabular-nums">
                {activeErrors} règle{activeErrors > 1 ? 's' : ''} révisée{activeErrors > 1 ? 's' : ''} en séance
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="text-left bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-4 shadow-card flex items-center gap-3.5 hover:border-[#3B5BDB]/50 transition-colors min-h-[76px]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D] flex items-center justify-center text-[#5B6472] dark:text-[#9AA5B8] shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-sm">Réglages & réveil</p>
              <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
                Voix, rigueur & horaire
              </p>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
};
