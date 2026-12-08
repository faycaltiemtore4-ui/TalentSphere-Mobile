import React, { useEffect, useRef, useState } from 'react';
import {
  Sun,
  Moon,
  Volume2,
  Download,
  Upload,
  RotateCcw,
  Bell,
  Lock,
  Smartphone,
} from 'lucide-react';
import { db } from '../data/db';
import { exportAllProgressJSON, importAllProgressJSON } from '../data/repositories';
import { getEnglishVoices, speakEnglish } from '../services/speechService';
import { alarmAudio } from '../services/alarmService';
import type { AlarmStyle, LearningGoal, SettingsRecord, StrictnessLevel } from '../types';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface SettingsScreenProps {
  settings: SettingsRecord;
  onSettingsUpdated: () => void;
  onRetakePlacement: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onSettingsUpdated,
  onRetakePlacement,
}) => {
  const [voices, setVoices] = useState<Array<{ name: string; lang: string }>>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [testingAlarm, setTestingAlarm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const loadVoices = () => setVoices(getEnglishVoices());
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      alarmAudio.stop();
    };
  }, []);

  const updateImmediate = async (patch: Partial<SettingsRecord>, message?: string) => {
    await db.settings.update('default', patch);
    if (patch.theme) {
      localStorage.setItem('jarvis-theme', patch.theme);
      document.documentElement.classList.toggle('dark', patch.theme === 'dark');
    }
    if (patch.textSize) {
      document.documentElement.classList.toggle('text-large', patch.textSize === 'large');
    }
    if (message) setStatusMsg(message);
    onSettingsUpdated();
  };

  // 7-day freeze rule: changes that RELAX discipline take effect in 7 days; stricter changes apply immediately
  const updateStrictnessOrEngagement = async (
    kind: 'strictness' | 'engagement' | 'wakeTime',
    value: StrictnessLevel | boolean | string
  ) => {
    const strictRank: Record<StrictnessLevel, number> = { standard: 1, strict: 2, max: 3 };
    let isRelaxing = false;
    let patch: Partial<SettingsRecord> = {};

    if (kind === 'strictness') {
      const next = value as StrictnessLevel;
      isRelaxing = strictRank[next] < strictRank[settings.strictnessLevel];
      const limits =
        next === 'standard'
          ? { maxPauses: 2, pauseBudgetMin: 15, jokersLeftThisMonth: 2 }
          : next === 'strict'
            ? { maxPauses: 1, pauseBudgetMin: 10, jokersLeftThisMonth: 1 }
            : { maxPauses: 1, pauseBudgetMin: 5, jokersLeftThisMonth: 0 };
      patch = { strictnessLevel: next, ...limits };
    } else if (kind === 'engagement') {
      const next = value as boolean;
      isRelaxing = !next && settings.engagementMode;
      patch = { engagementMode: next };
    } else if (kind === 'wakeTime') {
      const next = value as string;
      isRelaxing = next > settings.wakeTime;
      patch = { wakeTime: next };
    }

    if (isRelaxing) {
      const freezeDate = new Date();
      freezeDate.setDate(freezeDate.getDate() + 7);
      const pending = [
        ...(settings.pendingChanges || []),
        { appliesAt: freezeDate.toISOString(), patch },
      ];
      await db.settings.update('default', { pendingChanges: pending });
      setStatusMsg(
        `Gel de 7 jours activé : cet assouplissement s’appliquera le ${freezeDate.toLocaleDateString('fr-FR')}.`
      );
      onSettingsUpdated();
    } else {
      await updateImmediate(patch, 'Réglage renforcé appliqué immédiatement.');
    }
  };

  const handleExport = async () => {
    const json = await exportAllProgressJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `teacher-jarvis-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Sauvegarde JSON téléchargée.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importAllProgressJSON(text);
      setStatusMsg('Sauvegarde restaurée avec succès.');
      onSettingsUpdated();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Échec de l’importation.');
    }
  };

  const toggleAlarmTest = () => {
    if (testingAlarm) {
      alarmAudio.stop();
      setTestingAlarm(false);
    } else {
      alarmAudio.start(settings.alarmStyle);
      setTestingAlarm(true);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Réglages</h1>
        <PWAInstallButton />
      </div>

      {statusMsg && (
        <div
          role="status"
          className="p-4 rounded-xl bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF] text-sm font-medium"
        >
          {statusMsg}
        </div>
      )}

      {/* Profile & Appearance */}
      <section className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card space-y-5">
        <h2 className="text-lg font-semibold">Profil & affichage</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Prénom</span>
            <input
              type="text"
              value={settings.userName}
              onChange={(e) => updateImmediate({ userName: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#0F1218]"
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Objectif de vocabulaire</span>
            <select
              value={settings.goal}
              onChange={(e) => updateImmediate({ goal: e.target.value as LearningGoal })}
              className="w-full h-11 px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#0F1218]"
            >
              <option value="both">Général + Télécoms & IoT</option>
              <option value="telecom">Technique & Télécoms</option>
              <option value="general">Anglais général</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="space-y-1.5">
            <span className="text-sm font-medium">Thème</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => updateImmediate({ theme: 'light' })}
                className={`flex-1 min-h-[44px] rounded-xl border flex items-center justify-center gap-2 text-sm font-medium ${
                  settings.theme === 'light'
                    ? 'border-[#3B5BDB] bg-[#E7ECFF] text-[#3B5BDB]'
                    : 'border-[#E2E5EA] dark:border-[#262E3D]'
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>Clair</span>
              </button>
              <button
                type="button"
                onClick={() => updateImmediate({ theme: 'dark' })}
                className={`flex-1 min-h-[44px] rounded-xl border flex items-center justify-center gap-2 text-sm font-medium ${
                  settings.theme === 'dark'
                    ? 'border-[#7C9BFF] bg-[#242D44] text-[#7C9BFF]'
                    : 'border-[#E2E5EA] dark:border-[#262E3D]'
                }`}
              >
                <Moon className="w-4 h-4" />
                <span>Sombre</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-sm font-medium">Taille du texte</span>
            <div className="flex gap-2">
              {(['normal', 'large'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => updateImmediate({ textSize: sz })}
                  className={`flex-1 min-h-[44px] rounded-xl border text-sm font-medium ${
                    settings.textSize === sz
                      ? 'border-[#3B5BDB] dark:border-[#7C9BFF] bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF]'
                      : 'border-[#E2E5EA] dark:border-[#262E3D]'
                  }`}
                >
                  {sz === 'normal' ? 'Standard' : 'Grand'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Discipline, Engagement Mode & Alarm */}
      <section className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#3B5BDB] dark:text-[#7C9BFF]" />
            <h2 className="text-lg font-semibold">Mode Engagement & Réveil</h2>
          </div>
          <span className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
            Gel 7 j sur tout assouplissement
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 py-2">
          <div>
            <p className="font-medium text-sm">Verrouillage de session (Mode Engagement)</p>
            <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
              Contrat avant démarrage, détection de sortie et pause justifiée.
            </p>
          </div>
          <button
            type="button"
            onClick={() => updateStrictnessOrEngagement('engagement', !settings.engagementMode)}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap ${
              settings.engagementMode
                ? 'bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218]'
                : 'border border-[#E2E5EA] dark:border-[#262E3D]'
            }`}
          >
            {settings.engagementMode ? 'Activé' : 'Désactivé'}
          </button>
        </div>

        <div className="space-y-2">
          <span className="text-sm font-medium">Niveau de rigueur</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'standard', label: 'Standard', desc: '2 pauses · 15 min · 2 jokers/m' },
                { id: 'strict', label: 'Strict (reco)', desc: '1 pause · 10 min · 1 joker/m' },
                { id: 'max', label: 'Maximum', desc: '1 pause · 5 min · 0 joker' },
              ] as const
            ).map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => updateStrictnessOrEngagement('strictness', lvl.id)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  settings.strictnessLevel === lvl.id
                    ? 'border-[#3B5BDB] dark:border-[#7C9BFF] bg-[#E7ECFF]/60 dark:bg-[#242D44]'
                    : 'border-[#E2E5EA] dark:border-[#262E3D]'
                }`}
              >
                <div className="text-sm font-semibold">{lvl.label}</div>
                <div className="text-xs text-[#5B6472] dark:text-[#9AA5B8] mt-0.5">{lvl.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Heure de réveil</span>
            <input
              type="time"
              value={settings.wakeTime}
              onChange={(e) => updateStrictnessOrEngagement('wakeTime', e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#0F1218]"
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Coucher visé</span>
            <input
              type="time"
              value={settings.bedtime}
              onChange={(e) => updateImmediate({ bedtime: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#0F1218]"
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Style d’alarme</span>
            <select
              value={settings.alarmStyle}
              onChange={(e) => updateImmediate({ alarmStyle: e.target.value as AlarmStyle })}
              className="w-full h-11 px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#0F1218]"
            >
              <option value="ramp10">Montée douce (10 s)</option>
              <option value="brutal">Plein volume immédiat</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={toggleAlarmTest}
            className="min-h-[44px] px-4 rounded-xl bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF] text-sm font-semibold inline-flex items-center gap-2"
          >
            <Bell className="w-4 h-4" />
            <span>{testingAlarm ? 'Couper le test' : 'Tester la sonnerie'}</span>
          </button>

          {settings.pendingChanges && settings.pendingChanges.length > 0 && (
            <span className="text-xs text-[#B45309] dark:text-[#FBBF24]">
              {settings.pendingChanges.length} modification(s) en attente du délai de 7 jours.
            </span>
          )}
        </div>
      </section>

      {/* Voice */}
      <section className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card space-y-4">
        <h2 className="text-lg font-semibold">Voix & audio anglais</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Voix anglaise (TTS)</span>
            <select
              value={settings.voice}
              onChange={(e) => updateImmediate({ voice: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#0F1218]"
            >
              <option value="">Voix anglaise automatique</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Vitesse : {settings.speechRate}x</span>
            <input
              type="range"
              min="0.7"
              max="1.2"
              step="0.05"
              value={settings.speechRate}
              onChange={(e) => updateImmediate({ speechRate: Number(e.target.value) })}
              className="w-full mt-2"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() =>
            speakEnglish(
              `Hello ${settings.userName || 'friend'}! Today we will practice clear English together.`,
              {
                voiceName: settings.voice,
                rate: settings.speechRate,
              }
            )
          }
          className="min-h-[44px] px-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-sm font-medium inline-flex items-center gap-2"
        >
          <Volume2 className="w-4 h-4" />
          <span>Écouter la voix</span>
        </button>
      </section>

      {/* Backup & Placement */}
      <section className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card space-y-4">
        <h2 className="text-lg font-semibold">Sauvegarde & évaluation</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[48px] px-4 rounded-xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] text-sm font-semibold inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Exporter JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[48px] px-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-sm font-medium inline-flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            <span>Importer JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImport}
            className="hidden"
          />

          <button
            type="button"
            onClick={onRetakePlacement}
            className="min-h-[48px] px-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-sm font-medium inline-flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Refaire le test de placement</span>
          </button>

          <a
            href="/api/flutter-project.zip"
            download="teacher-jarvis-flutter.zip"
            className="min-h-[48px] px-4 rounded-xl border border-[#3B5BDB] dark:border-[#7C9BFF] text-[#3B5BDB] dark:text-[#7C9BFF] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#E7ECFF]/50 dark:hover:bg-[#242D44]/60 transition-colors"
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>Télécharger projet Flutter (.zip)</span>
          </a>
        </div>

        <div className="pt-3 border-t border-[#E2E5EA] dark:border-[#262E3D]">
          <PWAInstallButton variant="card" />
        </div>
      </section>
    </div>
  );
};
