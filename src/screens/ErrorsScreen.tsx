import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { db } from '../data/db';
import type { ErrorLogRecord } from '../types';

export const ErrorsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [errors, setErrors] = useState<ErrorLogRecord[]>([]);
  const [filterTag, setFilterTag] = useState<string>('all');

  useEffect(() => {
    db.errorLog
      .toArray()
      .then((list) => setErrors(list.sort((a, b) => b.date.localeCompare(a.date))));
  }, []);

  const tags = Array.from(new Set(errors.map((e) => e.ruleTag)));
  const visible = filterTag === 'all' ? errors : errors.filter((e) => e.ruleTag === filterTag);

  return (
    <div className="space-y-5">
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
          <h1 className="text-xl font-bold">Journal d’erreurs</h1>
          <p className="text-xs text-[#5B6472] dark:text-[#9AA5B8]">
            Chaque erreur crée automatiquement une carte de révision SM-2.
          </p>
        </div>
      </div>

      {tags.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilterTag('all')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap ${
              filterTag === 'all'
                ? 'bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218]'
                : 'bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D]'
            }`}
          >
            Toutes ({errors.length})
          </button>
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterTag(t)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap ${
                filterTag === t
                  ? 'bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218]'
                  : 'bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-8 text-center text-sm text-[#5B6472] dark:text-[#9AA5B8]">
          Aucune erreur enregistrée pour le moment. Continue tes sessions et discussions avec Jarvis !
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((err) => (
            <article
              key={err.id}
              className="bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] rounded-2xl p-5 shadow-card space-y-2"
            >
              <div className="flex items-center justify-between text-xs text-[#5B6472] dark:text-[#9AA5B8]">
                <span>{err.ruleTag}</span>
                <span className="font-mono-num">{err.date}</span>
              </div>
              <div className="flex items-start gap-2 text-sm text-[#B91C1C] dark:text-[#F87171]">
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{err.wrong}</span>
              </div>
              <div className="flex items-start gap-2 text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{err.right}</span>
              </div>
              <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8] pt-1">{err.ruleText}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
