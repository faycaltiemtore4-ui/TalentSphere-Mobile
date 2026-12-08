import React, { useEffect, useMemo, useState } from 'react';
import { Volume2, Plus, Check, Search, ArrowLeft, Sparkles } from 'lucide-react';
import { WORDS_DATA } from '../content/curriculum';
import { db } from '../data/db';
import { addWordToSrs } from '../data/repositories';
import { speakEnglish } from '../services/speechService';
import { aiService } from '../services/aiService';
import type { SettingsRecord, WordItem } from '../types';
import { Mascot } from '../components/Mascot';

interface WordsScreenProps {
  settings: SettingsRecord;
  onBack: () => void;
}

const CATEGORIES: Array<{ id: 'all' | WordItem['category']; label: string }> = [
  { id: 'all', label: 'Tous' },
  { id: 'electronics', label: 'Électronique' },
  { id: 'telecoms', label: 'Télécoms & IoT' },
  { id: 'verbs', label: 'Verbes' },
  { id: 'adjectives', label: 'Adjectifs' },
  { id: 'prepositions', label: 'Prépositions' },
  { id: 'city', label: 'Ville' },
  { id: 'nature', label: 'Nature' },
  { id: 'animals', label: 'Animaux' },
];

export const WordsScreen: React.FC<WordsScreenProps> = ({ settings, onBack }) => {
  const [category, setCategory] = useState<'all' | WordItem['category']>('all');
  const [query, setQuery] = useState('');
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [quizWord, setQuizWord] = useState<WordItem | null>(null);
  const [quizPrompt, setQuizPrompt] = useState<string>('');
  const [quizInput, setQuizInput] = useState('');
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);

  useEffect(() => {
    db.cards
      .where('type')
      .equals('word')
      .toArray()
      .then((cards) => {
        setSavedIds(new Set(cards.map((c) => c.id.replace(/^word-/, ''))));
      });
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WORDS_DATA.filter((w) => {
      if (category !== 'all' && w.category !== category) return false;
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        w.translationFr.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const handleAdd = async (item: WordItem) => {
    await addWordToSrs(item);
    setSavedIds((prev) => new Set(prev).add(item.id));
  };

  const handleAddCategoryPack = async () => {
    const subset = filtered.slice(0, 10);
    for (const w of subset) {
      await addWordToSrs(w);
    }
    setSavedIds((prev) => {
      const next = new Set(prev);
      subset.forEach((w) => next.add(w.id));
      return next;
    });
  };

  const startWordQuiz = async (w: WordItem) => {
    setQuizWord(w);
    setQuizInput('');
    setQuizFeedback(null);
    setQuizPrompt('');
    setQuizLoading(true);
    try {
      const res = await aiService.chat({
        messages: [{ role: 'user', content: `Give me a quick exercise for the word "${w.word}".` }],
        learnerLevel: settings.currentLevel,
        goal: settings.goal,
        mode: 'word-quiz',
        focusWord: w.word,
      });
      setQuizPrompt(res.reply);
    } catch (err) {
      setQuizPrompt(
        err instanceof Error
          ? err.message
          : `Complète ou utilise le mot "${w.word}" dans une phrase courte.`
      );
    } finally {
      setQuizLoading(false);
    }
  };

  const submitQuizAnswer = async () => {
    if (!quizWord || !quizInput.trim()) return;
    setQuizLoading(true);
    try {
      const res = await aiService.chat({
        messages: [
          { role: 'assistant', content: quizPrompt },
          { role: 'user', content: quizInput.trim() },
        ],
        learnerLevel: settings.currentLevel,
        goal: settings.goal,
        mode: 'word-quiz',
        focusWord: quizWord.word,
      });
      const corrections = Array.isArray(res?.corrections) ? res.corrections : [];
      const corrText =
        corrections.length > 0
          ? ` Correction : ${corrections[0].right} (${corrections[0].ruleFr})`
          : '';
      setQuizFeedback(`${res?.reply || ''}${corrText}`);
    } catch (err) {
      setQuizFeedback(err instanceof Error ? err.message : 'Erreur réseau.');
    } finally {
      setQuizLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Retour"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold">Lexique de référence (500 mots)</h1>
            <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8] tabular-nums">
              {WORDS_DATA.length} fiches · {savedIds.size} intégrées automatiquement aux séances
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddCategoryPack}
          className="min-h-[44px] px-4 rounded-xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] text-sm font-semibold whitespace-nowrap"
        >
          + Ajouter 10 mots en bonus
        </button>
      </div>

      {/* Search & Category tabs */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5B6472] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un mot en anglais ou français..."
            className="w-full h-12 pl-10 pr-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#181D27] text-sm"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                category === c.id
                  ? 'bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218]'
                  : 'bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] text-[#5B6472] dark:text-[#9AA5B8]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Word Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((item) => {
          const isSaved = savedIds.has(item.id);
          return (
            <article
              key={item.id}
              className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-5 shadow-card space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-baseline gap-2">
                    <h2 className="text-lg font-bold">{item.word}</h2>
                    <span className="text-xs font-mono-num text-[#5B6472] dark:text-[#9AA5B8]">
                      {item.phonetic}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#3B5BDB] dark:text-[#7C9BFF]">
                    {item.translationFr}
                  </p>
                  <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8] mt-0.5">
                    {item.category} · {item.level}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Écouter ${item.word}`}
                    onClick={() =>
                      speakEnglish(item.word, {
                        voiceName: settings.voice,
                        rate: settings.speechRate,
                      })
                    }
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF] flex items-center justify-center"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdd(item)}
                    disabled={isSaved}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 ${
                      isSaved
                        ? 'bg-[#DCFCE7] dark:bg-[#15803D]/25 text-[#15803D] dark:text-[#4ADE80]'
                        : 'border border-[#E2E5EA] dark:border-[#262E3D] hover:bg-[#F7F8FB] dark:hover:bg-[#1E2533]'
                    }`}
                  >
                    {isSaved ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    <span>{isSaved ? 'En SM-2' : 'Réviser'}</span>
                  </button>
                </div>
              </div>

              <ul className="space-y-1.5 pt-2 border-t border-[#E2E5EA] dark:border-[#262E3D] text-sm text-[#1B1F2A] dark:text-[#EEF1F6]">
                {(item.examples || []).map((ex, idx) => (
                  <li key={idx} className="flex items-start justify-between gap-2">
                    <span className="leading-snug">{ex}</span>
                    <button
                      type="button"
                      aria-label="Écouter l’exemple"
                      onClick={() =>
                        speakEnglish(ex, {
                          voiceName: settings.voice,
                          rate: settings.speechRate,
                        })
                      }
                      className="text-[#5B6472] hover:text-[#3B5BDB] dark:text-[#9AA5B8] p-1 shrink-0"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => startWordQuiz(item)}
                className="text-xs font-semibold text-[#3B5BDB] dark:text-[#7C9BFF] inline-flex items-center gap-1 pt-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Mini-quiz avec Jarvis</span>
              </button>
            </article>
          );
        })}
      </div>

      {/* Jarvis Word Quiz Modal */}
      {quizWord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] p-6 shadow-card space-y-4">
            <div className="flex items-center gap-3">
              <Mascot expression="encouraging" size={48} />
              <div>
                <h3 className="font-bold text-base">Quiz mot : {quizWord.word}</h3>
                <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
                  {quizWord.translationFr}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#E7ECFF]/60 dark:bg-[#242D44] text-sm">
              {quizLoading && !quizPrompt ? 'Jarvis prépare ta phrase...' : quizPrompt}
            </div>

            <input
              type="text"
              value={quizInput}
              onChange={(e) => setQuizInput(e.target.value)}
              placeholder="Ta réponse en anglais..."
              className="w-full h-12 px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-white dark:bg-[#0F1218] text-sm"
            />

            {quizFeedback && (
              <div className="p-3 rounded-xl bg-[#F7F8FB] dark:bg-[#0F1218] border border-[#E2E5EA] dark:border-[#262E3D] text-sm">
                {quizFeedback}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={quizLoading || !quizInput.trim()}
                onClick={submitQuizAnswer}
                className="flex-1 min-h-[48px] rounded-xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-sm disabled:opacity-50"
              >
                {quizLoading ? 'Vérification...' : 'Envoyer'}
              </button>
              <button
                type="button"
                onClick={() => setQuizWord(null)}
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
