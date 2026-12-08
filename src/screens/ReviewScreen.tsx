import React, { useEffect, useState } from 'react';
import { Volume2, CheckCircle2, RotateCw } from 'lucide-react';
import { db, todayISO } from '../data/db';
import { getDueCards, gradeCard, previewIntervalDays, type Sm2Quality } from '../engine/srsEngine';
import { speakEnglish } from '../services/speechService';
import type { CardRecord, SettingsRecord } from '../types';
import { Mascot } from '../components/Mascot';
import { ProgressBar } from '../components/ProgressBar';

interface ReviewScreenProps {
  settings: SettingsRecord;
  onGoToWords: () => void;
}

export const ReviewScreen: React.FC<ReviewScreenProps> = ({ settings, onGoToWords }) => {
  const [queue, setQueue] = useState<CardRecord[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reviewedCount, setReviewedCount] = useState(0);

  const loadDue = async () => {
    setLoading(true);
    const all = await db.cards.toArray();
    const due = getDueCards(all, todayISO(), 20);
    setQueue(due);
    setIndex(0);
    setFlipped(false);
    setLoading(false);
  };

  useEffect(() => {
    loadDue();
  }, []);

  const currentCard = queue[index];

  const handleGrade = async (q: Sm2Quality) => {
    if (!currentCard) return;
    const updated = gradeCard(currentCard, q, todayISO());
    await db.cards.put(updated);
    await db.reviewLog.add({
      cardId: currentCard.id,
      date: todayISO(),
      quality: q,
    });
    setReviewedCount((c) => c + 1);
    setFlipped(false);
    setIndex((i) => i + 1);
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-8 text-center text-sm text-[#5B6472] dark:text-[#9AA5B8]">
        Chargement de tes cartes SM-2...
      </div>
    );
  }

  if (queue.length === 0 || !currentCard) {
    return (
      <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 md:p-8 shadow-card max-w-xl mx-auto text-center space-y-5">
        <div className="flex justify-center">
          <Mascot expression="happy" size={64} />
        </div>
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-[#15803D] dark:text-[#4ADE80] font-semibold">
            <CheckCircle2 className="w-5 h-5" />
            <span>
              {reviewedCount > 0
                ? `${reviewedCount} carte(s) révisée(s) aujourd’hui !`
                : 'Aucune carte due pour le moment'}
            </span>
          </div>
          <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
            Ton cerveau est à jour. Tu peux ajouter de nouveaux mots depuis le module 500 mots ou discuter avec Jarvis.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={onGoToWords}
            className="flex-1 h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-sm"
          >
            Ajouter des mots à réviser
          </button>
          <button
            type="button"
            onClick={loadDue}
            className="h-14 px-5 rounded-2xl border border-[#E2E5EA] dark:border-[#262E3D] font-medium text-sm inline-flex items-center justify-center gap-2"
          >
            <RotateCw className="w-4 h-4" />
            <span>Actualiser</span>
          </button>
        </div>
      </div>
    );
  }

  const total = queue.length;
  const pct = Math.round(((index + 1) / total) * 100);

  const buttons: Array<{ q: Sm2Quality; label: string; style: string }> = [
    {
      q: 1,
      label: 'Encore',
      style: 'border-[#B91C1C]/40 text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEE2E2]/40',
    },
    {
      q: 3,
      label: 'Difficile',
      style: 'border-[#B45309]/40 text-[#B45309] dark:text-[#FBBF24] hover:bg-[#FEF3C7]/40',
    },
    {
      q: 4,
      label: 'Bien',
      style: 'border-[#3B5BDB]/40 text-[#3B5BDB] dark:text-[#7C9BFF] hover:bg-[#E7ECFF]/50',
    },
    {
      q: 5,
      label: 'Facile',
      style: 'border-[#15803D]/40 text-[#15803D] dark:text-[#4ADE80] hover:bg-[#DCFCE7]/40',
    },
  ];

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-bold">Révision SM-2</h1>
        <span className="text-sm font-mono-num text-[#5B6472] dark:text-[#9AA5B8]">
          {index + 1} / {total}
        </span>
      </div>

      <ProgressBar value={pct} label="Cartes révisées" />

      {/* Flashcard */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setFlipped((f) => !f)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setFlipped((f) => !f);
          }
        }}
        className="w-full min-h-[260px] bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-6 shadow-card flex flex-col justify-between cursor-pointer transition-transform duration-150 active:scale-[0.99]"
      >
        <div className="flex items-center justify-between gap-2 text-xs text-[#5B6472] dark:text-[#9AA5B8]">
          <span>
            {currentCard.type === 'error' ? 'Erreur à corriger' : 'Vocabulaire'} ·{' '}
            {currentCard.topic}
          </span>
          <button
            type="button"
            aria-label="Écouter la prononciation"
            onClick={(e) => {
              e.stopPropagation();
              speakEnglish(currentCard.type === 'error' ? currentCard.back : currentCard.front, {
                voiceName: settings.voice,
                rate: settings.speechRate,
              });
            }}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF] flex items-center justify-center"
          >
            <Volume2 className="w-5 h-5" />
          </button>
        </div>

        <div className="py-6 text-center space-y-3">
          {currentCard.type === 'error' && (
            <p className="text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
              Phrase à éviter :
            </p>
          )}
          <p className="text-2xl font-display font-bold leading-snug">
            {currentCard.front}
          </p>

          {flipped ? (
            <div className="pt-4 border-t border-[#E2E5EA] dark:border-[#262E3D] space-y-2 transition-opacity duration-200">
              <p className="text-lg font-semibold text-[#15803D] dark:text-[#4ADE80]">
                {currentCard.back}
              </p>
              {currentCard.example && (
                <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">{currentCard.example}</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8] pt-3">
              Touche la carte pour voir la réponse
            </p>
          )}
        </div>

        <div className="text-center text-xs text-[#5B6472] dark:text-[#9AA5B8]">
          Intervalle actuel : {currentCard.interval} j · Facilité {currentCard.ease}
        </div>
      </div>

      {/* 4 SM-2 Grade Buttons */}
      {flipped ? (
        <div className="grid grid-cols-4 gap-2">
          {buttons.map((b) => {
            const nextDays = previewIntervalDays(currentCard, b.q);
            return (
              <button
                key={b.q}
                type="button"
                onClick={() => handleGrade(b.q)}
                className={`min-h-[60px] rounded-xl border bg-white dark:bg-[#181D27] px-2 py-2 flex flex-col items-center justify-center gap-0.5 transition-colors ${b.style}`}
              >
                <span className="text-sm font-semibold">{b.label}</span>
                <span className="text-xs font-mono-num opacity-80">{nextDays} j</span>
              </button>
            );
          })}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setFlipped(true)}
          className="w-full h-14 rounded-2xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-base"
        >
          Afficher la réponse
        </button>
      )}
    </div>
  );
};
