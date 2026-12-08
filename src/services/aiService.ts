import type { CefrLevel, JarvisCorrection, LearningGoal } from '../types';

export interface ChatTurnPayload {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  reply: string;
  corrections: JarvisCorrection[];
}

export interface PlacementEvalResponse {
  feedbackFr: string;
  levelShift: number;
  scoreAccuracy: number;
  scoreVocab: number;
  scoreClarity: number;
  corrections: JarvisCorrection[];
}

export interface ProductionEvalResponse {
  recast: string;
  praiseFr: string;
  usedMustWords: boolean;
  corrections: JarvisCorrection[];
}

export interface JustificationEvalResponse {
  accepted: boolean;
  messageFr: string;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Mode hors ligne : le tuteur Jarvis nécessite une connexion.');
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errMsg =
      data && typeof data.error === 'string' && data.error
        ? data.error
        : `Erreur serveur (${res.status}).`;
    throw new Error(errMsg);
  }
  if (!data || typeof data !== 'object') {
    throw new Error('Réponse invalide du serveur Jarvis.');
  }
  return data as T;
}

function normalizeCorrections(raw: unknown): JarvisCorrection[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((c) => ({
      wrong: typeof c.wrong === 'string' ? c.wrong : '',
      right: typeof c.right === 'string' ? c.right : '',
      ruleTag: typeof c.ruleTag === 'string' && c.ruleTag.trim() ? c.ruleTag : 'grammar',
      ruleFr: typeof c.ruleFr === 'string' ? c.ruleFr : '',
    }))
    .filter((c) => c.wrong || c.right || c.ruleFr);
}

export const aiService = {
  async chat(params: {
    messages: ChatTurnPayload[];
    learnerLevel: CefrLevel;
    goal: LearningGoal;
    mode?: 'chat' | 'word-quiz';
    focusWord?: string;
    weakTags?: string[];
    userName?: string;
    dayNumber?: number;
    dailyTheme?: string;
    targetWords?: string[];
  }): Promise<ChatResponse> {
    const raw = await postJson<Partial<ChatResponse>>('/api/jarvis/chat', params);
    return {
      reply: typeof raw.reply === 'string' && raw.reply ? raw.reply : 'Good try! Tell me more.',
      corrections: normalizeCorrections(raw.corrections),
    };
  },

  async evaluatePlacement(params: {
    writing: string;
    goal: LearningGoal;
    adaptiveLevel: CefrLevel;
    userName?: string;
  }): Promise<PlacementEvalResponse> {
    const raw = await postJson<Partial<PlacementEvalResponse>>('/api/jarvis/evaluate-placement', params);
    return {
      feedbackFr:
        typeof raw.feedbackFr === 'string' && raw.feedbackFr
          ? raw.feedbackFr
          : 'Bien joué pour cette première production !',
      levelShift: typeof raw.levelShift === 'number' && Number.isFinite(raw.levelShift) ? raw.levelShift : 0,
      scoreAccuracy:
        typeof raw.scoreAccuracy === 'number' && Number.isFinite(raw.scoreAccuracy) ? raw.scoreAccuracy : 65,
      scoreVocab:
        typeof raw.scoreVocab === 'number' && Number.isFinite(raw.scoreVocab) ? raw.scoreVocab : 65,
      scoreClarity:
        typeof raw.scoreClarity === 'number' && Number.isFinite(raw.scoreClarity) ? raw.scoreClarity : 70,
      corrections: normalizeCorrections(raw.corrections),
    };
  },

  async evaluateProduction(params: {
    prompt: string;
    mustUseWords: string[];
    response: string;
    learnerLevel: CefrLevel;
    userName?: string;
  }): Promise<ProductionEvalResponse> {
    const raw = await postJson<Partial<ProductionEvalResponse>>('/api/jarvis/evaluate-production', params);
    return {
      recast: typeof raw.recast === 'string' && raw.recast ? raw.recast : params.response,
      praiseFr:
        typeof raw.praiseFr === 'string' && raw.praiseFr
          ? raw.praiseFr
          : 'Belle phrase ! On continue sur cette lancée.',
      usedMustWords: Boolean(raw.usedMustWords),
      corrections: normalizeCorrections(raw.corrections),
    };
  },

  async validateJustification(params: {
    reason: string;
    text: string;
  }): Promise<JustificationEvalResponse> {
    const raw = await postJson<Partial<JustificationEvalResponse>>(
      '/api/jarvis/validate-justification',
      params
    );
    return {
      accepted: Boolean(raw.accepted),
      messageFr:
        typeof raw.messageFr === 'string' && raw.messageFr
          ? raw.messageFr
          : 'Précise ta justification en une phrase claire.',
    };
  },
};
