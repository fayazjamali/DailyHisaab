import React, { useEffect, useState } from 'react';
import { Banknote, Smartphone, X } from 'lucide-react';
import { useHisaab } from '../context/HisaabContext';
import { formatDisplayDate, formatPKR, parseAmountInput } from '../utils/format';

export const OpeningAdjustModal: React.FC = () => {
  const { openingAdjustDate, closeOpeningAdjustModal, getDaySnapshot, adjustOpening } = useHisaab();
  const [dakhalStr, setDakhalStr] = useState('');
  const [accountStr, setAccountStr] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [vvBox, setVvBox] = useState<{ top: number; height: number } | null>(null);

  const snap = openingAdjustDate ? getDaySnapshot(openingAdjustDate) : null;

  useEffect(() => {
    if (!openingAdjustDate) {
      setVvBox(null);
      return;
    }
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      setVvBox({
        top: Math.max(0, Math.round(vv.offsetTop)),
        height: Math.max(260, Math.round(vv.height)),
      });
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [openingAdjustDate]);

  useEffect(() => {
    if (!openingAdjustDate || !snap) return;
    setDakhalStr(String(snap.opening.dakhal));
    setAccountStr(String(snap.opening.account));
    setNote('');
  }, [openingAdjustDate]);

  if (!openingAdjustDate || !snap) return null;

  const nextDakhal = parseAmountInput(dakhalStr);
  const nextAccount = parseAmountInput(accountStr);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adjustOpening(openingAdjustDate, nextDakhal, nextAccount, note);
      closeOpeningAdjustModal();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={vvBox ? { top: `${vvBox.top}px`, height: `${vvBox.height}px` } : undefined}
      className={`fixed left-0 right-0 z-50 flex items-end justify-center bg-[#141518]/45 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4 ${
        vvBox ? '' : 'inset-0'
      }`}
      onClick={closeOpeningAdjustModal}
      role="dialog"
      aria-modal="true"
      aria-label="Adjust Opening Balance"
    >
      <div
        className="max-h-[calc(100%-12px)] w-full max-w-[460px] overflow-y-auto rounded-t-[26px] bg-white shadow-sheet animate-slide-up sm:rounded-[26px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Adjust Opening Balance</h2>
            <p className="text-xs font-medium text-slate-500">
              {formatDisplayDate(openingAdjustDate)} · Logged as audited adjustment
            </p>
          </div>
          <button
            type="button"
            onClick={closeOpeningAdjustModal}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 px-5 py-5 safe-bottom">
          <div>
            <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Banknote className="h-3.5 w-3.5" />
                Dakhal Opening (PKR)
              </span>
              <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                Was {formatPKR(snap.opening.dakhal)}
              </span>
            </label>
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 focus-within:border-slate-900 focus-within:bg-white">
              <span className="text-sm font-bold text-slate-400">Rs.</span>
              <input
                type="text"
                inputMode="decimal"
                value={dakhalStr}
                onChange={(e) => setDakhalStr(e.target.value.replace(/[^0-9.,]/g, ''))}
                className="w-full bg-transparent text-lg font-bold text-slate-900 focus:outline-none tabular-nums"
                placeholder="0"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Smartphone className="h-3.5 w-3.5" />
                Account Opening (PKR)
              </span>
              <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                Was {formatPKR(snap.opening.account)}
              </span>
            </label>
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 focus-within:border-slate-900 focus-within:bg-white">
              <span className="text-sm font-bold text-slate-400">Rs.</span>
              <input
                type="text"
                inputMode="decimal"
                value={accountStr}
                onChange={(e) => setAccountStr(e.target.value.replace(/[^0-9.,]/g, ''))}
                className="w-full bg-transparent text-lg font-bold text-slate-900 focus:outline-none tabular-nums"
                placeholder="0"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500">
              Adjustment Note
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={120}
              placeholder="e.g. Counted Rs. 500 extra in drawer this morning"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={closeOpeningAdjustModal}
              className="h-12 flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-12 flex-1 rounded-2xl bg-slate-900 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Adjustment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
