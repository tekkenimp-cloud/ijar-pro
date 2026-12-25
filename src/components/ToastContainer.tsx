import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed top-4 inset-x-3 z-[110] flex flex-col items-center gap-2 pointer-events-none">
      {toasts.map((t) => {
        const style =
          t.type === 'success'
            ? 'bg-emerald-600 text-white border-emerald-500'
            : t.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : t.type === 'warning'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-800 text-white border-slate-700';

        const Icon =
          t.type === 'success'
            ? CheckCircle2
            : t.type === 'error'
              ? XCircle
              : t.type === 'warning'
                ? AlertTriangle
                : Info;

        return (
          <div
            key={t.id}
            className={`pointer-events-auto w-full max-w-md rounded-2xl border px-4 py-3 shadow-xl flex items-center gap-2.5 text-sm font-bold animate-fade-in ${style}`}
          >
            <Icon className="w-5 h-5 shrink-0" />
            <span className="flex-1 leading-snug">{t.text}</span>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="p-1 rounded-lg hover:bg-black/15 transition-colors"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
