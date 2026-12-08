import React, { useEffect, useRef, useState } from 'react';
import { Send, Mic, MicOff, Volume2, CheckCircle2, RotateCcw, AlertCircle } from 'lucide-react';
import { db, todayISO } from '../data/db';
import { addErrorAndSrsCard } from '../data/repositories';
import { aiService } from '../services/aiService';
import {
  isSpeechRecognitionSupported,
  speakEnglish,
  startEnglishRecognition,
} from '../services/speechService';
import { getCourseDay, getDailyChatMission } from '../content/curriculum';
import type { ChatMessage, SettingsRecord } from '../types';
import { Mascot } from '../components/Mascot';

interface ChatScreenProps {
  settings: SettingsRecord;
}

export const ChatScreen: React.FC<ChatScreenProps> = ({ settings }) => {
  const [sessionId, setSessionId] = useState<string>(`chat-${todayISO()}`);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const stopRecRef = useRef<(() => void) | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const dayData = getCourseDay(settings.currentDay, settings.goal, {
    weakTags: settings.diagnosticWeakTags,
    skills: settings.diagnosticSkills,
  });
  const mission = getDailyChatMission(settings.currentDay, dayData.theme, settings.goal);

  useEffect(() => {
    const loadChat = async () => {
      const todayId = `chat-${todayISO()}`;
      setSessionId(todayId);
      const existing = await db.chatSessions.get(todayId);
      if (existing && existing.messages.length > 0) {
        setMessages(existing.messages);
      } else {
        const starter: ChatMessage = {
          id: 'welcome-1',
          role: 'assistant',
          content: `Hi ${settings.userName}! ${mission.starterAssistant}`,
          timestamp: new Date().toISOString(),
        };
        setMessages([starter]);
        await db.chatSessions.put({
          id: todayId,
          date: todayISO(),
          messages: [starter],
          correctionsCount: 0,
        });
      }
    };
    loadChat();
  }, [settings.userName, settings.goal, settings.currentDay]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      let weakTags = settings.diagnosticWeakTags;
      if (!weakTags || weakTags.length === 0) {
        const tests = await db.levelTests.toArray();
        weakTags = tests.length > 0 ? tests[tests.length - 1].weakTags : [];
      }
      const res = await aiService.chat({
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        learnerLevel: settings.currentLevel,
        goal: settings.goal,
        mode: 'chat',
        weakTags,
      });

      const corrections = Array.isArray(res?.corrections) ? res.corrections : [];
      // Attach gentle corrections to the user's message and save SRS error cards
      const enrichedUserMsg: ChatMessage = {
        ...userMsg,
        corrections,
      };
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res?.reply || 'Good try! Tell me more.',
        timestamp: new Date().toISOString(),
      };

      const finalMessages = [...messages, enrichedUserMsg, botMsg];
      setMessages(finalMessages);

      for (const corr of corrections) {
        await addErrorAndSrsCard({
          wrong: corr?.wrong || '',
          right: corr?.right || '',
          ruleTag: corr?.ruleTag || 'grammar',
          ruleFr: corr?.ruleFr || '',
          topic: 'chat-jarvis',
        });
      }

      await db.productionLog.add({
        date: todayISO(),
        source: 'chat',
        prompt: 'Conversation avec Jarvis',
        userText: trimmed,
        correctedText:
          corrections.length > 0 ? corrections.map((c) => c?.right || '').join(' · ') : trimmed,
        ruleTags: corrections.map((c) => c?.ruleTag || 'grammar'),
      });

      const totalCorr = finalMessages.reduce(
        (acc, m) => acc + (m.corrections?.length || 0),
        0
      );
      await db.chatSessions.put({
        id: sessionId,
        date: todayISO(),
        messages: finalMessages,
        correctionsCount: totalCorr,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erreur lors de la discussion avec Jarvis.'
      );
      // Roll back optimistic message if failed so user can retry cleanly
      setMessages(messages);
      setInput(trimmed);
    } finally {
      setLoading(false);
    }
  };

  const toggleMic = () => {
    if (listening) {
      stopRecRef.current?.();
      setListening(false);
      return;
    }
    setError(null);
    setListening(true);
    stopRecRef.current = startEnglishRecognition({
      onResult: (transcript) => {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      },
      onError: (msg) => setError(msg),
      onEnd: () => setListening(false),
    });
  };

  const resetChat = async () => {
    const starter: ChatMessage = {
      id: `welcome-${Date.now()}`,
      role: 'assistant',
      content: `${mission.starterAssistant}`,
      timestamp: new Date().toISOString(),
    };
    setMessages([starter]);
    await db.chatSessions.put({
      id: sessionId,
      date: todayISO(),
      messages: [starter],
      correctionsCount: 0,
    });
  };

  return (
    <div className="max-w-3xl mx-auto flex flex-col h-[calc(100vh-11rem)] md:h-[calc(100vh-6rem)] bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl shadow-card overflow-hidden">
      {/* Chat Header */}
      <div className="px-4 py-3 border-b border-[#E2E5EA] dark:border-[#262E3D] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Mascot expression={loading ? 'thinking' : 'happy'} size={44} />
          <div className="min-w-0">
            <h1 className="font-bold text-base truncate">{mission.title}</h1>
            <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
              Niveau {settings.currentLevel} · Parle ou écris en anglais, Jarvis reformule tes phrases
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={resetChat}
          className="min-h-[40px] px-3 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-xs font-medium inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Nouveau sujet</span>
        </button>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} space-y-2`}
          >
            <div className="flex items-end gap-2 max-w-[85%]">
              {m.role === 'assistant' && <Mascot expression="neutral" size={32} />}
              <div
                className={`rounded-2xl px-4 py-3 text-sm md:text-base leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218]'
                    : 'bg-[#E7ECFF] dark:bg-[#242D44] text-[#1B1F2A] dark:text-[#EEF1F6]'
                }`}
              >
                <p>{m.content}</p>
                {m.role === 'assistant' && (
                  <button
                    type="button"
                    aria-label="Écouter la réponse de Jarvis"
                    onClick={() =>
                      speakEnglish(m.content, {
                        voiceName: settings.voice,
                        rate: settings.speechRate,
                      })
                    }
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#3B5BDB] dark:text-[#7C9BFF]"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Écouter</span>
                  </button>
                )}
              </div>
            </div>

            {/* Gentle Recast Corrections */}
            {Array.isArray(m.corrections) && m.corrections.length > 0 && (
              <div className="max-w-[85%] rounded-xl bg-[#DCFCE7]/70 dark:bg-[#15803D]/20 border border-[#15803D]/25 px-3.5 py-2.5 text-xs space-y-1.5">
                {m.corrections.map((c, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <div className="flex items-start gap-1.5 font-semibold text-[#15803D] dark:text-[#4ADE80]">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{c.right}</span>
                    </div>
                    <p className="text-[#5B6472] dark:text-[#9AA5B8] pl-5">
                      {c.wrong} → {c.right} · {c.ruleFr}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-[#5B6472] dark:text-[#9AA5B8]">
            <Mascot expression="thinking" size={28} />
            <span>Jarvis prépare sa réponse...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Error Bar */}
      {error && (
        <div
          role="alert"
          className="mx-4 mb-2 p-3 rounded-xl bg-[#FEE2E2] dark:bg-[#FEE2E2]/15 text-[#B91C1C] dark:text-[#F87171] text-xs flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Quick Guided Speaking Prompts */}
      <div className="px-3 pt-2 pb-1 border-t border-[#E2E5EA] dark:border-[#262E3D] flex items-center gap-2 overflow-x-auto">
        {mission.quickPrompts.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => setInput(qp)}
            className="min-h-[36px] px-3 rounded-lg border border-[#E2E5EA] dark:border-[#262E3D] bg-[#F7F8FB] dark:bg-[#0F1218] text-xs font-medium text-[#5B6472] dark:text-[#9AA5B8] hover:text-[#3B5BDB] dark:hover:text-[#7C9BFF] whitespace-nowrap shrink-0"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Input Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="p-3 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Écris en anglais ici..."
          className="flex-1 h-12 px-4 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] bg-[#F7F8FB] dark:bg-[#0F1218] text-sm focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]"
        />

        {isSpeechRecognitionSupported() && (
          <button
            type="button"
            onClick={toggleMic}
            aria-label={listening ? 'Arrêter le micro' : 'Parler en anglais'}
            className={`min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center border ${
              listening
                ? 'bg-[#FEE2E2] border-[#B91C1C] text-[#B91C1C]'
                : 'border-[#E2E5EA] dark:border-[#262E3D] text-[#5B6472] dark:text-[#9AA5B8]'
            }`}
          >
            {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
        )}

        <button
          type="submit"
          disabled={!input.trim() || loading}
          aria-label="Envoyer"
          className="min-h-[48px] min-w-[48px] px-4 rounded-xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] flex items-center justify-center disabled:opacity-40"
        >
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
};
