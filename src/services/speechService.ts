export interface EnglishVoiceOption {
  name: string;
  lang: string;
}

export function getEnglishVoices(): EnglishVoiceOption[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  return voices
    .filter((v) => v.lang.toLowerCase().startsWith('en'))
    .map((v) => ({ name: v.name, lang: v.lang }));
}

export function speakEnglish(
  text: string,
  options?: { voiceName?: string; rate?: number; onEnd?: () => void }
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = options?.rate ?? 0.95;

  const voices = window.speechSynthesis.getVoices();
  if (options?.voiceName) {
    const matched = voices.find((v) => v.name === options.voiceName);
    if (matched) utterance.voice = matched;
  } else {
    const preferred =
      voices.find((v) => v.lang === 'en-US' && !v.name.toLowerCase().includes('compact')) ||
      voices.find((v) => v.lang.startsWith('en'));
    if (preferred) utterance.voice = preferred;
  }

  if (options?.onEnd) {
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onEnd?.();
  }

  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startEnglishRecognition(callbacks: {
  onResult: (transcript: string) => void;
  onError: (msg: string) => void;
  onEnd: () => void;
}): () => void {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    callbacks.onError("La reconnaissance vocale n'est pas disponible sur ce navigateur.");
    callbacks.onEnd();
    return () => {};
  }

  const rec = new Ctor();
  rec.lang = 'en-US';
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  rec.onresult = (event) => {
    const first = event.results?.[0]?.[0]?.transcript || '';
    if (first) callbacks.onResult(first);
  };
  rec.onerror = (event) => {
    callbacks.onError(
      event.error === 'not-allowed'
        ? 'Micro refusé. Autorise le microphone ou saisis ta réponse au clavier.'
        : 'Impossible de capter ta voix. Réessaie ou écris la réponse.'
    );
  };
  rec.onend = () => callbacks.onEnd();

  try {
    rec.start();
  } catch {
    callbacks.onError('Erreur au démarrage du micro.');
    callbacks.onEnd();
  }

  return () => {
    try {
      rec.stop();
    } catch {
      // ignore
    }
  };
}
