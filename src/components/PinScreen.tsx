import React, { useState } from 'react';
import { Delete, Lock, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { hashPin } from '../services/pinService';

export const PinScreen: React.FC = () => {
  const { dataset, unlockApp } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleDigit = async (digit: string) => {
    if (pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    setError('');
    if (next.length >= 4 && dataset.settings.pin_hash) {
      const hashed = await hashPin(next);
      if (hashed === dataset.settings.pin_hash) {
        unlockApp();
      } else if (next.length === 4) {
        // allow 4 or 6 digit PINs; show error only if explicit submit or length 6
      }
    }
  };

  const handleVerify = async () => {
    if (!pin) return;
    const hashed = await hashPin(pin);
    if (hashed === dataset.settings.pin_hash) {
      unlockApp();
    } else {
      setError('الرمز السري غير صحيح، حاول مجدداً');
      setPin('');
    }
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'DEL'];

  return (
    <div className="min-h-screen bg-surface-950 text-white flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-xs text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-3xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
          <Lock className="w-8 h-8 text-emerald-400" />
        </div>
        <h1 className="text-xl font-black mb-1">{dataset.settings.office_name}</h1>
        <p className="text-xs text-slate-400 mb-6">أدخل الرمز السري لفتح المنظومة</p>

        <div className="flex justify-center gap-3 mb-3 h-8 items-center">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className={`w-3.5 h-3.5 rounded-full transition-all ${
                i < pin.length ? 'bg-emerald-400 scale-110' : 'bg-slate-700'
              }`}
            />
          ))}
        </div>

        {error && <p className="text-xs font-bold text-rose-400 mb-3">{error}</p>}

        <div className="grid grid-cols-3 gap-3 mt-4" dir="ltr">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                if (k === 'C') {
                  setPin('');
                  setError('');
                } else if (k === 'DEL') {
                  setPin((p) => p.slice(0, -1));
                } else {
                  void handleDigit(k);
                }
              }}
              className="h-14 rounded-2xl bg-surface-800 hover:bg-surface-700 active:scale-95 border border-slate-700/60 font-black text-lg flex items-center justify-center transition-all"
            >
              {k === 'DEL' ? <Delete className="w-5 h-5 text-slate-300" /> : k === 'C' ? 'مسح' : k}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void handleVerify()}
          disabled={pin.length < 4}
          className="mt-5 w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 font-black text-sm flex items-center justify-center gap-2 transition-all"
        >
          <ShieldCheck className="w-5 h-5" />
          <span>دخول</span>
        </button>
      </div>
    </div>
  );
};
