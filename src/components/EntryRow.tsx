import React from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Banknote, History, Smartphone } from 'lucide-react';
import { CustomLabel, TransactionEntry } from '../types';
import { useHisaab } from '../context/HisaabContext';
import { getEntryDisplayLabels } from '../utils/calculations';
import { getLabelDisplayByLang } from '../utils/i18n';
import { formatDisplayDate, formatPKR, formatTime12h, hexToRgba } from '../utils/format';

interface EntryRowProps {
  entry: TransactionEntry;
  labelsMap: Record<string, CustomLabel>;
  showDate?: boolean;
  onSelect: (entry: TransactionEntry) => void;
}

export const EntryRow: React.FC<EntryRowProps> = ({ entry, labelsMap, showDate = false, onSelect }) => {
  const { language, t } = useHisaab();
  const isIn = entry.type === 'in';
  const isOut = entry.type === 'out';
  const isTransfer = entry.type === 'transfer';

  const labelInfos = !isTransfer ? getEntryDisplayLabels(entry, labelsMap) : [];
  const primaryLabelDisplay =
    labelInfos.length > 0
      ? getLabelDisplayByLang(labelInfos[0].name, labelInfos[0].urduName, language)
      : null;
  const hasEdits = Boolean(entry.editHistory && entry.editHistory.length > 0);

  const walletName = (w: 'dakhal' | 'account') => (w === 'dakhal' ? t.dakhal : t.account);

  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      className="flex w-full items-center gap-3 rounded-2xl bg-white px-3.5 py-3 text-left transition-all active:scale-[0.99] ring-1 ring-slate-100 hover:ring-slate-200 surface-card-soft"
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
          isIn
            ? 'bg-emerald-50 text-emerald-600'
            : isOut
              ? 'bg-rose-50 text-rose-600'
              : 'bg-blue-50 text-blue-600'
        }`}
      >
        {isIn ? (
          <ArrowDownLeft className="h-[18px] w-[18px] stroke-[2.3]" />
        ) : isOut ? (
          <ArrowUpRight className="h-[18px] w-[18px] stroke-[2.3]" />
        ) : (
          <ArrowLeftRight className="h-4 w-4 stroke-[2.2]" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-slate-900">
          {entry.description
            ? entry.description
            : isTransfer
              ? `${walletName(entry.wallet)} → ${walletName(entry.toWallet ?? (entry.wallet === 'dakhal' ? 'account' : 'dakhal'))}`
              : isIn
                ? primaryLabelDisplay || `${t.moneyIn} (${walletName(entry.wallet)})`
                : primaryLabelDisplay || t.moneyOut}
        </p>

        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100/90 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
            {isTransfer ? (
              <>
                {walletName(entry.wallet)} → {walletName(entry.toWallet ?? (entry.wallet === 'dakhal' ? 'account' : 'dakhal'))}
              </>
            ) : entry.wallet === 'dakhal' ? (
              <>
                <Banknote className="h-3 w-3 text-slate-400" />
                {t.dakhal}
              </>
            ) : (
              <>
                <Smartphone className="h-3 w-3 text-slate-400" />
                {t.account}
              </>
            )}
          </span>

          {labelInfos.map((info) => {
            const lblText = getLabelDisplayByLang(info.name, info.urduName, language);
            return (
              <span
                key={info.id}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold"
                style={{
                  backgroundColor: hexToRgba(info.color, 0.11),
                  color: info.color,
                }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: info.color }} />
                {lblText}
              </span>
            );
          })}

          {hasEdits && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
              <History className="h-2.5 w-2.5" />
              Edited
            </span>
          )}
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p
          className={`tabular-nums whitespace-nowrap text-[14.5px] font-bold ${
            isIn ? 'text-emerald-600' : isOut ? 'text-red-600' : 'text-blue-600'
          }`}
        >
          {isIn ? '+' : isOut ? '-' : ''}
          {formatPKR(entry.amount)}
        </p>
        <p className="mt-0.5 whitespace-nowrap text-[10.5px] font-medium text-slate-400">
          {showDate ? `${formatDisplayDate(entry.date, { short: true })} · ` : ''}
          {formatTime12h(entry.time)}
        </p>
      </div>
    </button>
  );
};
