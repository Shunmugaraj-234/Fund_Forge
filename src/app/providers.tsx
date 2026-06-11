"use client";

import { useEffect } from 'react';
import { hydrateStore, useAppStore } from '@/lib/store';

export default function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    hydrateStore();
  }, []);

  const toasts = useAppStore(state => state.toasts);
  const removeToast = useAppStore(state => state.removeToast);

  return (
    <>
      {children}
      <div className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-3 max-w-md w-full">
        {toasts.map(t => (
          <div
            key={t.id}
            className="glass-panel backdrop-blur-md rounded-xl p-4 flex items-start gap-3 border border-violet-500/25 shadow-glass animate-fade-in-up transition-all"
          >
            <div className="flex-1">
              <h4 className="text-sm font-semibold text-slate-200">{t.title}</h4>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">{t.message}</p>
          </div>
            <button
              onClick={() => removeToast(t.id)}
              className="text-slate-400 hover:text-slate-200 transition-colors p-0.5 rounded-lg hover:bg-slate-800"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
