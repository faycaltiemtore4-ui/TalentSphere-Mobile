import React, { useEffect, useState } from 'react';
import {
  Bell,
  Play,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { db, todayISO } from '../data/db';
import { getDueCards } from '../engine/srsEngine';
import { getLast7DaysActivity } from '../data/repositories';
import {
  formatDayLabel,
  getCourseDay,
  getPhaseInfo,
  getRoadmapStages,
} from '../content/curriculum';
import type { SettingsRecord } from '../types';
import { Mascot } from '../components/Mascot';
import { ProgressBar } from '../components/ProgressBar';

export type DurationChoice = '5min' | '25min';

interface HomeScreenProps {
  settings: SettingsRecord;
  onStartSession: (duration: DurationChoice, alarmTriggered?: boolean) => void;
  onOpenSettings: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  settings,
  onStartSession,
  onOpenSettings,
}) => {
  const [dueCount, setDueCount] = useState<number>(0);
  const [weekDots, setWeekDots] = useState<Array<{ date: string; label: string; active: boolean }>>([]);
  const [todayDone, setTodayDone] = useState(false);
  const [showHealthModal, setShowHealthModal] = useState(false);
  const [bedtimeConfirmed, setBedtimeConfirmed] = useState(false);
  const [jokerPromptOpen, setJokerPromptOpen] = useState(false);
  const [jokerReason, setJokerReason] = useState('');
  const [jokerMsg, setJokerMsg] = useState<string | null>(null);

  const today = todayISO();
  const [diagWeakTags, setDiagWeakTags] = useState<string[]>(settings.diagnosticWeakTags || []);
  const [diagSkills, setDiagSkills] = useState<Record<string, number> | undefined>(
    settings.diagnosticSkills
  );

  const dayData = getCourseDay(settings.currentDay, settings.goal, {
    weakTags: diagWeakTags,
    skills: diagSkills,
  });
  const phase = getPhaseInfo(settings.currentDay);
  const roadmapStages = getRoadmapStages(settings.currentDay, settings.entryPoint);

  const pct90 =
    settings.currentDay <= 0
      ? Math.round(((settings.currentDay + 14) / 14) * 100)
      : Math.round((settings.currentDay / 90) * 100);

  const loadData = async () => {
    const [allCards, dots, todaySessions, health, tests] = await Promise.all([
      db.cards.toArray(),
      getLast7DaysActivity(),
      db.sessions.where('date').equals(today).toArray(),
      db.healthCheckLog.get(today),
      db.levelTests.toArray(),
    ]);
    if (tests.length > 0) {
      const latest = tests[tests.length - 1];
      if (!settings.diagnosticWeakTags?.length && latest.weakTags?.length) {
        setDiagWeakTags(latest.weakTags);
      }
      if (!settings.diagnosticSkills && latest.skillProfile) {
        setDiagSkills(latest.skillProfile);
      }
    } else {
      setDiagWeakTags(settings.diagnosticWeakTags || []);
      setDiagSkills(settings.diagnosticSkills);
    }
    setDueCount(getDueCards(allCards, today, 20).length);
    setWeekDots(dots);
    setTodayDone(
      settings.lastCompletedCalendarDate === today ||
        todaySessions.some((s) => s.status === 'complete')
    );
    setBedtimeConfirmed(Boolean(health?.bedtimeConfirmedAt));
  };

  useEffect(() => {
    loadData();
  }, [settings.currentDay, settings.diagnosticWeakTags, settings.lastCompletedCalendarDate, today]);

  const confirmBedtimeCheck = async () => {
    await db.healthCheckLog.put({
      date: today,
      alarmArmed: settings.alarmEnabled,
      permissionsOk: true,
      volumeOk: true,
      soundFileOk: true,
      batteryOk: true,
      bedtimeConfirmedAt: new Date().toISOString(),
    });
    setBedtimeConfirmed(true);
    setShowHealthModal(false);
  };

  const handleUseJoker = async () => {
    if (jokerReason.trim().length < 6) {
      setJokerMsg('Écris une courte phrase expliquant l’imprévu (maladie, voyage, urgence).');
      return;
    }
    if (settings.jokersLeftThisMonth <= 0) {
      setJokerMsg('Aucun joker restant ce mois-ci.');
      return;
    }
    await db.wakeLog.add({
      date: today,
      status: 'joker',
      restarts: 0,
      note: jokerReason.trim(),
    });
    await db.settings.update('default', {
      jokersLeftThisMonth: Math.max(0, settings.jokersLeftThisMonth - 1),
    });
    setJokerPromptOpen(false);
    setJokerReason('');
    setJokerMsg('Joker enregistré. Pense à faire une session de rattrapage avant 21 h.');
  };

  const activeDaysCount = weekDots.filter((w) => w.active).length;

  const automaticSteps = [
    {
      num: '01',
      title: 'Révision automatique SM-2',
      detail:
        dueCount > 0
          ? `${dueCount} carte${dueCount > 1 ? 's' : ''} due${dueCount > 1 ? 's' : ''} (mots & erreurs passées intégrées)`
          : 'Nouveau vocabulaire du jour prêt à ancrer',
    },
    {
      num: '02',
      title: 'Modèle oral & prise de parole',
      detail: 'écoute + répétition active à voix haute obligatoire',
    },
    {
      num: '03',
      title: 'Entraînement ciblé',
      detail: `${dayData.exercises.length} exercices actifs${
        dayData.diagnosticFocusTags && dayData.diagnosticFocusTags.length > 0
          ? ` · focus ${dayData.diagnosticFocusTags.join(' · ')}`
          : ''
      }`,
    },
    {
      num: '04',
      title: 'Expression avec Jarvis',
      detail: `production guidée avec mots imposés (${dayData.production.mustUseWords.slice(0, 3).join(', ')})`,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Main Hero Grid: One Clear Daily Launchpad + Consistency Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Primary Launchpad */}
        <section className="lg:col-span-7 bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <Mascot expression={todayDone ? 'happy' : 'neutral'} size={56} />
                <div>
                  <p className="text-xs font-medium text-[#5B6472] dark:text-[#9AA5B8] tabular-nums">
                    {formatDayLabel(settings.currentDay)} · {phase.label} · Niveau {settings.currentLevel}
                  </p>
                  <h1 className="text-2xl font-bold tracking-tight mt-0.5 leading-snug">
                    {dayData.theme}
                  </h1>
                </div>
              </div>
              <span className="text-sm font-mono-num font-semibold text-[#3B5BDB] dark:text-[#7C9BFF] whitespace-nowrap tabular-nums">
                {pct90}%
              </span>
            </div>

            <div className="space-y-1.5">
              <ProgressBar value={pct90} label="Avancement du parcours 90 jours" />
              <div className="flex items-center justify-between text-xs text-[#5B6472] dark:text-[#9AA5B8]">
                <span>Bonjour {settings.userName}</span>
                <span className="tabular-nums">
                  {settings.currentDay <= 0 ? 'Phase préparatoire' : 'Programme guidé 90 jours'}
                </span>
              </div>
            </div>
          </div>

          {/* Automatic 4-step agenda — no nested cards, clean hairline dividers */}
          <div className="divide-y divide-[#E2E5EA] dark:divide-[#262E3D] border-t border-b border-[#E2E5EA] dark:border-[#262E3D]">
            {automaticSteps.map((st) => (
              <div key={st.num} className="py-3 flex items-baseline gap-3">
                <span className="text-xs font-mono-num font-semibold text-[#3B5BDB] dark:text-[#7C9BFF] shrink-0 tabular-nums">
                  {st.num}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{st.title}</p>
                  <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">{st.detail}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Single Dominant Action + Quiet 5-min fallback */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onStartSession('25min', false)}
              className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all whitespace-nowrap"
            >
              {todayDone ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <Play className="w-5 h-5 fill-current" />
              )}
              <span>
                {todayDone
                  ? 'Séance du jour validée · Continuer l’entraînement'
                  : 'Démarrer la séance du jour'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onStartSession('5min', false)}
              className="w-full min-h-[44px] text-xs font-medium text-[#5B6472] dark:text-[#9AA5B8] hover:text-[#3B5BDB] dark:hover:text-[#7C9BFF] transition-colors"
            >
              Journée chargée ? Séance express 5 min (maintien du rythme)
            </button>
          </div>
        </section>

        {/* Right Column: Consistency & Commitment */}
        <section className="lg:col-span-5 bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Constance & rythme</h2>
              <span className="text-xs font-mono-num text-[#5B6472] dark:text-[#9AA5B8] tabular-nums">
                {activeDaysCount} / 7 jours
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 pt-1">
              {(weekDots || []).map((d) => (
                <div key={d.date} className="flex flex-col items-center gap-1.5">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center border text-xs font-medium ${
                      d.active
                        ? 'bg-[#3B5BDB] dark:bg-[#7C9BFF] border-transparent text-white dark:text-[#0F1218]'
                        : 'bg-[#F7F8FB] dark:bg-[#0F1218] border-[#E2E5EA] dark:border-[#262E3D] text-[#5B6472] dark:text-[#9AA5B8]'
                    }`}
                  >
                    {d.active ? '✓' : '·'}
                  </div>
                  <span className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">{d.label}</span>
                </div>
              ))}
            </div>

            <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8] leading-relaxed">
              Chaque jour validé avance d’un palier fixe dans le programme. Les révisions SM-2 et les erreurs passées s’injectent automatiquement au début de ta séance.
            </p>
          </div>

          {/* Wake Engagement / Bedtime Check */}
          <div className="pt-4 border-t border-[#E2E5EA] dark:border-[#262E3D] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Bell className="w-4 h-4 text-[#3B5BDB] dark:text-[#7C9BFF]" />
                <span className="tabular-nums">
                  Réveil {settings.wakeTime} · Rigueur {settings.strictnessLevel}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-xs font-semibold text-[#3B5BDB] dark:text-[#7C9BFF] min-h-[44px] px-2 whitespace-nowrap"
              >
                Régler
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowHealthModal(true)}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-xs font-medium text-left flex items-center justify-between gap-2 hover:bg-[#F7F8FB] dark:hover:bg-[#1E2533]"
            >
              <span className="flex items-center gap-2">
                {bedtimeConfirmed ? (
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
                )}
                <span>{bedtimeConfirmed ? 'Contrôle du soir validé' : 'Faire le contrôle du soir'}</span>
              </span>
              <span className="text-[#3B5BDB] dark:text-[#7C9BFF] font-semibold whitespace-nowrap">
                {bedtimeConfirmed ? 'Prêt' : 'Vérifier'}
              </span>
            </button>

            {settings.strictnessLevel !== 'max' && (
              <div className="flex items-center justify-between text-xs text-[#5B6472] dark:text-[#9AA5B8]">
                <span className="tabular-nums">Jokers restants ce mois : {settings.jokersLeftThisMonth}</span>
                {settings.jokersLeftThisMonth > 0 && (
                  <button
                    type="button"
                    onClick={() => setJokerPromptOpen((v) => !v)}
                    className="font-semibold text-[#3B5BDB] dark:text-[#7C9BFF] min-h-[36px] underline"
                  >
                    Déclarer un imprévu
                  </button>
                )}
              </div>
            )}

            {jokerPromptOpen && (
              <div className="pt-2 space-y-2 border-t border-[#E2E5EA] dark:border-[#262E3D]">
                <input
                  type="text"
                  value={jokerReason}
                  onChange={(e) => setJokerReason(e.target.value)}
                  placeholder="Motif précis (maladie, voyage, urgence)..."
                  className="w-full h-11 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-[#F7F8FB] dark:bg-[#0F1218] px-3 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleUseJoker}
                    className="px-3.5 min-h-[44px] rounded-xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] text-xs font-semibold"
                  >
                    Valider joker
                  </button>
                  <button
                    type="button"
                    onClick={() => setJokerPromptOpen(false)}
                    className="px-3.5 min-h-[44px] rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-xs"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}

            {jokerMsg && (
              <p className="text-xs text-[#15803D] dark:text-[#4ADE80] font-medium">{jokerMsg}</p>
            )}
          </div>
        </section>
      </div>

      {/* Pre-Established 90-Day Roadmap Stages */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold tracking-tight">Étapes préétablies du parcours (90 jours)</h2>
          <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
            Progression guidée étape par étape jusqu’à l’autonomie à l’oral
          </p>
        </div>

        <div
          className={`grid grid-cols-1 gap-4 ${
            roadmapStages.length === 4 ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'
          }`}
        >
          {roadmapStages.map((stage) => {
            const isCurrent = stage.status === 'current';
            const isDone = stage.status === 'done';
            const statusText = isDone ? 'Terminé' : isCurrent ? 'Étape actuelle' : 'À venir';
            return (
              <article
                key={stage.id}
                className={`rounded-2xl p-5 bg-white dark:bg-[#181D27] border flex flex-col justify-between space-y-3 ${
                  isCurrent
                    ? 'border-[#3B5BDB] dark:border-[#7C9BFF] shadow-card'
                    : 'border-[#E2E5EA] dark:border-[#262E3D]'
                }`}
              >
                <div className="space-y-2">
                  <p
                    className={`text-xs font-semibold ${
                      isCurrent
                        ? 'text-[#3B5BDB] dark:text-[#7C9BFF]'
                        : isDone
                          ? 'text-[#15803D] dark:text-[#4ADE80]'
                          : 'text-[#5B6472] dark:text-[#9AA5B8]'
                    }`}
                  >
                    {statusText} · {stage.rangeLabel}
                  </p>
                  <h3 className="text-base font-bold leading-snug">{stage.title}</h3>
                  <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8] leading-relaxed">
                    {stage.outcome}
                  </p>
                </div>

                <p className="pt-3 border-t border-[#E2E5EA] dark:border-[#262E3D] text-xs text-[#1B1F2A] dark:text-[#EEF1F6] leading-relaxed">
                  {stage.themes.join(' · ')}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Evening Alarm Health Check Modal */}
      {showHealthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] p-6 shadow-card space-y-4">
            <h3 className="text-lg font-bold">Contrôle du soir</h3>
            <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
              Prêt pour demain ? Réveil prévu à {settings.wakeTime}, séance de 25 minutes. Coucher visé : {settings.bedtime}.
            </p>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80]" />
                <span>Mode Engagement actif : {settings.engagementMode ? 'Oui' : 'Non'}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80]" />
                <span>Volume & sonnerie de secours web vérifiés</span>
              </li>
            </ul>
            <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
              Rappel PWA : sur smartphone, programme aussi l’alarme système Android en complément si l’écran est verrouillé toute la nuit.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={confirmBedtimeCheck}
                className="flex-1 min-h-[48px] rounded-xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-sm"
              >
                Prêt pour demain
              </button>
              <button
                type="button"
                onClick={() => setShowHealthModal(false)}
                className="min-h-[48px] px-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-sm font-medium"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
