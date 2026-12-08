import { db, todayISO } from './db';
import { addDaysISO, isCardMastered } from '../engine/srsEngine';
import type {
  CardRecord,
  ErrorLogRecord,
  WordItem,
  ExitReason,
} from '../types';

export const RULE_LABELS: Record<string, { wrong: string; right: string; ruleFr: string }> = {
  'present-be': {
    wrong: 'My brother are an engineering student',
    right: 'My brother is an engineering student',
    ruleFr: "Avec he/she/it, on utilise 'is' au présent (am avec I, are avec you/we/they).",
  },
  'basic-vocab': {
    wrong: 'I check the sensor values on the chair',
    right: 'I check the sensor values on the screen',
    ruleFr: "'Screen' = écran (mot-outil essentiel du labo et du quotidien).",
  },
  'numbers-time': {
    wrong: 'Half past seven = 07:00',
    right: 'Half past seven = 07:30',
    ruleFr: "'Half past X' signifie X heures trente.",
  },
  'preposition-place': {
    wrong: 'The multimeter is between the desk',
    right: 'The multimeter is on the desk',
    ruleFr: "'on' = posé sur, 'in' = dedans, 'between' = entre deux objets.",
  },
  'present-simple': {
    wrong: 'She study Python every afternoon',
    right: 'She studies Python every afternoon',
    ruleFr: 'À la 3e personne du singulier au présent simple, le verbe prend -s/-ies.',
  },
  'basic-adjectives': {
    wrong: 'It costs 3 euros, it is very hungry',
    right: 'It costs 3 euros, it is very cheap',
    ruleFr: "'Cheap' = bon marché (contraire de 'expensive').",
  },
  'past-irregular': {
    wrong: 'Yesterday I go to the lab',
    right: 'Yesterday I went to the lab',
    ruleFr: 'Les verbes irréguliers changent au passé (go → went, make → made, take → took).',
  },
  'tech-vocab': {
    wrong: 'We use a thermometer to borrow the temperature',
    right: 'We use a thermometer to measure the temperature',
    ruleFr: "'Measure' = mesurer une grandeur physique.",
  },
  'past-questions': {
    wrong: 'Did you checked the battery voltage?',
    right: 'Did you check the battery voltage?',
    ruleFr: "Après 'Did', le verbe reste toujours à la base verbale (sans -ed).",
  },
  comparatives: {
    wrong: 'Fiber is more fast than copper',
    right: 'Fiber is faster than copper',
    ruleFr: 'Adjectif court → -er + than ; adjectif long → more + adjectif + than.',
  },
  'frequency-adverbs': {
    wrong: 'I check always my logs in the morning',
    right: 'I always check my logs in the morning',
    ruleFr: "L'adverbe de fréquence (always, often, never) se place avant le verbe principal.",
  },
  'preposition-time': {
    wrong: 'The node transmitted data since four hours',
    right: 'The node transmitted data for four hours',
    ruleFr: "'for' + durée (for four hours) ; 'since' + point de départ (since Monday).",
  },
  'conditional-1': {
    wrong: 'If I will have time, I test it',
    right: 'If I have time, I will test it',
    ruleFr: 'Dans le conditionnel 1, jamais de "will" après "if" (if + présent, will + base).',
  },
  'indirect-question': {
    wrong: 'Can you tell me where is the router?',
    right: 'Can you tell me where the router is?',
    ruleFr: 'Dans une question indirecte, le sujet passe avant le verbe.',
  },
  'relative-pronoun': {
    wrong: 'The sensor who measures temperature',
    right: 'The sensor which measures temperature',
    ruleFr: 'Utilise "which" (ou "that") pour un objet, "who" pour une personne.',
  },
  'suggest-ing': {
    wrong: 'I suggest to restart the server',
    right: 'I suggest restarting the server',
    ruleFr: 'Le verbe "suggest" est suivi de -ing (ou "that + sujet + base").',
  },
  'conditional-2': {
    wrong: 'If I would have an oscilloscope, I debugged it',
    right: 'If I had an oscilloscope, I would debug it',
    ruleFr: 'Conditionnel 2 : If + prétérit, sujet + would + base verbale.',
  },
  'present-perfect': {
    wrong: 'Our team worked on this prototype since January',
    right: 'Our team has worked on this prototype since January',
    ruleFr: "'Since' / 'for' avec action toujours en cours appelle le present perfect (have/has + participe).",
  },
  'b1-linking': {
    wrong: 'Because the latency was low, several packets were dropped',
    right: 'Although the latency was low, several packets were dropped',
    ruleFr: "'Although' (bien que) introduit une opposition ; 'Therefore' introduit une conséquence.",
  },
  'i-wish': {
    wrong: 'I wish I have more time',
    right: 'I wish I had more time',
    ruleFr: 'Après "I wish", utilise le prétérit pour exprimer un souhait présent.',
  },
  'past-perfect': {
    wrong: 'When I arrived, he already left',
    right: 'When I arrived, he had already left',
    ruleFr: 'Le past perfect (had + participe) marque une action antérieure à une autre au passé.',
  },
  'b2-collocations': {
    wrong: 'We need to speak the packet-loss issue',
    right: 'We need to address the packet-loss issue',
    ruleFr: "'Address an issue' = traiter / résoudre un problème technique.",
  },
  'passive-modal': {
    wrong: 'Every sensor must calibrated indoors',
    right: 'Every sensor must be calibrated indoors',
    ruleFr: 'Passif avec modal : modal + be + participe passé.',
  },
  'conditional-3': {
    wrong: 'If we had checked earlier, we avoided burning it',
    right: 'If we had checked earlier, we would have avoided burning it',
    ruleFr: 'Conditionnel 3 (regret passé) : If + had + participe, would have + participe.',
  },
  'reported-speech': {
    wrong: 'He said the firmware will be ready Friday',
    right: 'He said the firmware would be ready Friday',
    ruleFr: "Au discours rapporté au passé, 'will' devient 'would'.",
  },
  pronunciation: {
    wrong: 'Lecture rapide sans respecter les groupes de souffle',
    right: 'Shadowing posé sur les blocs oraux essentiels',
    ruleFr: 'Répète chaque groupe de mots clairement à vitesse 0.9x puis 1.0x.',
  },
};

export async function addErrorAndSrsCard(params: {
  wrong: string;
  right: string;
  ruleTag: string;
  ruleFr: string;
  topic?: string;
}): Promise<{ errorId: string; cardId: string }> {
  const date = todayISO();
  const normWrong = params.wrong.trim();
  const normRight = params.right.trim();
  const tag = params.ruleTag.trim().toLowerCase() || 'grammar';

  const cardId = `err-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const errorId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const card: CardRecord = {
    id: cardId,
    type: 'error',
    front: normWrong,
    back: normRight,
    example: params.ruleFr,
    topic: params.topic || tag,
    ruleTag: tag,
    ease: 2.5,
    interval: 0,
    reps: 0,
    lapses: 0,
    due: date,
    createdAt: date,
  };

  const errEntry: ErrorLogRecord = {
    id: errorId,
    date,
    wrong: normWrong,
    right: normRight,
    ruleTag: tag,
    ruleText: params.ruleFr,
    cardId,
  };

  await db.transaction('rw', db.cards, db.errorLog, async () => {
    await db.cards.put(card);
    await db.errorLog.put(errEntry);
  });

  return { errorId, cardId };
}

export async function seedWeakTagCards(
  weakTags: string[],
  missedQuestions?: Array<{ question: string; answer: string; ruleTag: string; ruleFr: string }>
): Promise<number> {
  const existing = await db.cards.toArray();
  const existingTags = new Set(existing.map((c) => c.ruleTag));
  let seeded = 0;

  if (missedQuestions && missedQuestions.length > 0) {
    for (const mq of missedQuestions) {
      if (existingTags.has(mq.ruleTag)) continue;
      existingTags.add(mq.ruleTag);
      await addErrorAndSrsCard({
        wrong: mq.question,
        right: mq.answer,
        ruleTag: mq.ruleTag,
        ruleFr: mq.ruleFr,
        topic: 'placement',
      });
      seeded += 1;
    }
  }

  for (const tag of Array.isArray(weakTags) ? weakTags : []) {
    if (existingTags.has(tag)) continue;
    const preset = RULE_LABELS[tag];
    if (preset) {
      existingTags.add(tag);
      await addErrorAndSrsCard({
        wrong: preset.wrong,
        right: preset.right,
        ruleTag: tag,
        ruleFr: preset.ruleFr,
        topic: 'placement',
      });
      seeded += 1;
    }
  }

  return seeded;
}

export async function addWordToSrs(word: WordItem): Promise<boolean> {
  const existing = await db.cards.get(`word-${word.id}`);
  if (existing) return false;

  const date = todayISO();
  const card: CardRecord = {
    id: `word-${word.id}`,
    type: 'word',
    front: word.word,
    back: word.translationFr,
    example: (Array.isArray(word.examples) && word.examples[0]) || '',
    topic: word.category,
    ease: 2.5,
    interval: 0,
    reps: 0,
    lapses: 0,
    due: date,
    createdAt: date,
  };
  await db.cards.put(card);
  return true;
}

export async function getLast7DaysActivity(): Promise<Array<{ date: string; label: string; active: boolean }>> {
  const today = todayISO();
  const sessions = await db.sessions.toArray();
  const activeDates = new Set(
    sessions.filter((s) => Array.isArray(s.doneBlocks) && s.doneBlocks.length > 0).map((s) => s.date)
  );
  const daysShort = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
  const result: Array<{ date: string; label: string; active: boolean }> = [];

  for (let offset = -6; offset <= 0; offset++) {
    const iso = addDaysISO(today, offset);
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    result.push({
      date: iso,
      label: daysShort[dt.getDay()],
      active: activeDates.has(iso),
    });
  }
  return result;
}

export async function getWeeklySummary() {
  const today = todayISO();
  const weekStart = addDaysISO(today, -6);

  const [sessions, cards, exits, errors] = await Promise.all([
    db.sessions.where('date').between(weekStart, today, true, true).toArray(),
    db.cards.toArray(),
    db.exitLog.where('date').between(weekStart, today, true, true).toArray(),
    db.errorLog.where('date').between(weekStart, today, true, true).toArray(),
  ]);

  const activeDays = new Set(
    sessions.filter((s) => Array.isArray(s.doneBlocks) && s.doneBlocks.length > 0).map((s) => s.date)
  ).size;
  const completeSessions = sessions.filter((s) => s.status === 'complete').length;
  const sentencesProduced = sessions.reduce((acc, s) => acc + (s.sentencesProduced || 0), 0);
  const newWords = sessions.reduce((acc, s) => acc + (s.newWords || 0), 0);
  const focusMinutes = sessions.reduce((acc, s) => acc + (s.focusMinutes || 0), 0);
  const reviewed = sessions.reduce((acc, s) => acc + (s.cardsReviewed || 0), 0);
  const correct = sessions.reduce((acc, s) => acc + (s.cardsCorrect || 0), 0);
  const recallRate = reviewed > 0 ? Math.round((correct / reviewed) * 100) : 0;

  const masteredWords = cards.filter((c) => c.type === 'word' && isCardMastered(c)).length;

  const tagCounts: Record<string, number> = {};
  for (const e of errors) {
    tagCounts[e.ruleTag] = (tagCounts[e.ruleTag] || 0) + 1;
  }
  const topErrorTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([tag, count]) => ({ tag, count }));

  const exitsByReason: Record<ExitReason, number> = {
    emergency: 0,
    physiological: 0,
    imposed: 0,
    lookup: 0,
    technical: 0,
    other: 0,
  };
  for (const ex of exits) {
    if (ex.reason in exitsByReason) {
      exitsByReason[ex.reason] += 1;
    }
  }

  return {
    activeDays,
    completeSessions,
    sentencesProduced,
    newWords,
    focusMinutes,
    recallRate,
    masteredWords,
    topErrorTags,
    exitsByReason,
    totalExits: exits.length,
  };
}

export async function exportAllProgressJSON(): Promise<string> {
  const [
    settings,
    dayProgress,
    cards,
    reviewLog,
    errorLog,
    levelTests,
    chatSessions,
    sessions,
    exitLog,
    wakeLog,
    productionLog,
    healthCheckLog,
  ] = await Promise.all([
    db.settings.toArray(),
    db.dayProgress.toArray(),
    db.cards.toArray(),
    db.reviewLog.toArray(),
    db.errorLog.toArray(),
    db.levelTests.toArray(),
    db.chatSessions.toArray(),
    db.sessions.toArray(),
    db.exitLog.toArray(),
    db.wakeLog.toArray(),
    db.productionLog.toArray(),
    db.healthCheckLog.toArray(),
  ]);

  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        settings,
        dayProgress,
        cards,
        reviewLog,
        errorLog,
        levelTests,
        chatSessions,
        sessions,
        exitLog,
        wakeLog,
        productionLog,
        healthCheckLog,
      },
    },
    null,
    2
  );
}

export async function importAllProgressJSON(rawJson: string): Promise<void> {
  const parsed = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== 'object' || !parsed.data) {
    throw new Error('Format de sauvegarde invalide.');
  }
  const d = parsed.data;
  await db.transaction(
    'rw',
    [
      db.settings,
      db.dayProgress,
      db.cards,
      db.reviewLog,
      db.errorLog,
      db.levelTests,
      db.chatSessions,
      db.sessions,
      db.exitLog,
      db.wakeLog,
      db.productionLog,
      db.healthCheckLog,
    ],
    async () => {
      await Promise.all([
        db.settings.clear(),
        db.dayProgress.clear(),
        db.cards.clear(),
        db.reviewLog.clear(),
        db.errorLog.clear(),
        db.levelTests.clear(),
        db.chatSessions.clear(),
        db.sessions.clear(),
        db.exitLog.clear(),
        db.wakeLog.clear(),
        db.productionLog.clear(),
        db.healthCheckLog.clear(),
      ]);

      if (Array.isArray(d.settings) && d.settings.length) await db.settings.bulkPut(d.settings);
      if (Array.isArray(d.dayProgress) && d.dayProgress.length) await db.dayProgress.bulkPut(d.dayProgress);
      if (Array.isArray(d.cards) && d.cards.length) await db.cards.bulkPut(d.cards);
      if (Array.isArray(d.reviewLog) && d.reviewLog.length) await db.reviewLog.bulkPut(d.reviewLog);
      if (Array.isArray(d.errorLog) && d.errorLog.length) await db.errorLog.bulkPut(d.errorLog);
      if (Array.isArray(d.levelTests) && d.levelTests.length) await db.levelTests.bulkPut(d.levelTests);
      if (Array.isArray(d.chatSessions) && d.chatSessions.length) await db.chatSessions.bulkPut(d.chatSessions);
      if (Array.isArray(d.sessions) && d.sessions.length) await db.sessions.bulkPut(d.sessions);
      if (Array.isArray(d.exitLog) && d.exitLog.length) await db.exitLog.bulkPut(d.exitLog);
      if (Array.isArray(d.wakeLog) && d.wakeLog.length) await db.wakeLog.bulkPut(d.wakeLog);
      if (Array.isArray(d.productionLog) && d.productionLog.length) await db.productionLog.bulkPut(d.productionLog);
      if (Array.isArray(d.healthCheckLog) && d.healthCheckLog.length) await db.healthCheckLog.bulkPut(d.healthCheckLog);
    }
  );
}

export async function generateFinalReportText(): Promise<string> {
  const [settings, tests, productions, cards, sessions] = await Promise.all([
    db.settings.get('default'),
    db.levelTests.toArray(),
    db.productionLog.toArray(),
    db.cards.toArray(),
    db.sessions.toArray(),
  ]);

  const mastered = cards.filter((c) => c.type === 'word' && isCardMastered(c));
  const totalFocus = sessions.reduce((a, b) => a + (b.focusMinutes || 0), 0);

  const lines: string[] = [
    'TEACHER JARVIS — RAPPORT DE PROGRESSION 90 JOURS',
    `Apprenant : ${settings?.userName || 'Apprenant'}`,
    `Niveau actuel : ${settings?.currentLevel || 'A2'}`,
    `Jour courant : ${settings?.currentDay || 1} / 90`,
    `Sessions complètes : ${sessions.filter((s) => s.status === 'complete').length}`,
    `Temps de concentration cumulé : ${totalFocus} min`,
    `Mots maîtrisés (intervalle > 21 j) : ${mastered.length}`,
    '',
    '=== TESTS DE NIVEAU ===',
    ...(tests || []).map(
      (t) =>
        `• ${(t.kind || 'placement').toUpperCase()} (${t.date}) → ${t.estimatedLevel} | Grammaire ${t.skillProfile?.grammar ?? 55}% · Vocab ${t.skillProfile?.vocab ?? 60}% · Écoute ${t.skillProfile?.listening ?? 50}% · Écriture ${t.skillProfile?.writing ?? 55}%`
    ),
    '',
    '=== JOURNAL DE PRODUCTION ===',
    ...(productions || []).map(
      (p) =>
        `[${p.date} · ${p.source}]\nConsigne : ${p.prompt}\nÉcrit : ${p.userText}\nVersion Jarvis : ${p.correctedText}\n`
    ),
  ];

  return lines.join('\n');
}
