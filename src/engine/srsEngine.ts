import type { CardRecord } from '../types';
import { todayISO } from '../data/db';

export type Sm2Quality = 1 | 3 | 4 | 5;

export function addDaysISO(baseDateISO: string, days: number): string {
  const [y, m, d] = baseDateISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Exact SM-2 algorithm from specification §6.4:
 * q = 1 (Encore), 3 (Difficile), 4 (Bien), 5 (Facile)
 */
export function gradeCard(card: CardRecord, q: Sm2Quality, referenceDate = todayISO()): CardRecord {
  let reps = card.reps;
  let interval = card.interval;
  let lapses = card.lapses;

  if (q < 3) {
    reps = 0;
    interval = 1;
    lapses += 1;
  } else {
    reps += 1;
    if (reps === 1) {
      interval = 1;
    } else if (reps === 2) {
      interval = 6;
    } else {
      interval = Math.max(1, Math.round(interval * card.ease));
    }
  }

  const nextEase = Math.max(
    1.3,
    Number((card.ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)).toFixed(2))
  );

  return {
    ...card,
    reps,
    interval,
    lapses,
    ease: nextEase,
    due: addDaysISO(referenceDate, interval),
    lastQuality: q,
  };
}

export function previewIntervalDays(card: CardRecord, q: Sm2Quality): number {
  return gradeCard(card, q).interval;
}

export function getDueCards(cards: CardRecord[], referenceDate = todayISO(), maxCards = 20): CardRecord[] {
  return cards
    .filter((c) => c.due <= referenceDate)
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'error' ? -1 : 1;
      if (a.due !== b.due) return a.due.localeCompare(b.due);
      return a.interval - b.interval;
    })
    .slice(0, maxCards);
}

export function isCardMastered(card: CardRecord): boolean {
  return card.interval > 21 && (card.lastQuality === undefined || card.lastQuality >= 3);
}
