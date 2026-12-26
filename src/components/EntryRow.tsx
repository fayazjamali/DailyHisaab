import React from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Banknote, History, Smartphone } from 'lucide-react';
import { CustomLabel, TransactionEntry } from '../types';
import { useHisaab } from '../context/HisaabContext';
import { getEntryDisplayLabel } from '../utils/calculations';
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

  const hasLabel = isOut || (isIn && Boolean(entry.labelId || entry.labelSnapshot));
  const labelInfo = hasLabel ? getEntryDisplayLabel(entry, labelsMap) : null;
  const labelDisplay = labelInfo ? getLabelDisplayByLang(labelInfo.name, labelInfo.urduName, language) : null;
  const hasEdits = Boolean(entry.editHistory && entry.editHistory.length > 0);

  const walletName = (w: 'dakhal' | 'account') => (w === 'dakhal' ? t.dakhal : t.account);

  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      className="flex w-full items-center gap-3 rounded-2xl surface-card px-3.5 py-3 text-left ring-1 ring-slate-100/90 transition-all active:scale-[0.99] hover:ring-slate-200"
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          isIn
            ? 'bg-emerald-50 text-emerald-600'
            : isOut
              ? 'bg-red-50 text-red-600'
              : 'bg-blue-50 text-blue-600'
        }`}
      >
        {isIn ? (
          <ArrowDownLeft className="h-5 w-5 stroke-[2.2]" />
        ) : isOut ? (
          <ArrowUpRight className="h-5 w-5 stroke-[2.2]" />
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
                ? labelDisplay || `${t.moneyIn} (${walletName(entry.wallet)})`
                : labelDisplay || t.moneyOut}
        </p>

        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
            {isTransfer ? (
              <>
                {walletName(entry.wallet)} → {walletName(entry.toWallet ?? (entry.wallet === 'dakhal' ? 'account' : 'dakhal'))}
              </>
            ) : entry.wallet === 'dakhal' ? (
              <>
                <Banknote className="h-3 w-3 text-slate-500" />
                {t.dakhal}
              </>
            ) : (
              <>
                <Smartphone className="h-3 w-3 text-slate-500" />
                {t.account}
              </>
            )}
          </span>

          {labelInfo && labelDisplay && (
            <span
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold"
              style={{
                backgroundColor: hexToRgba(labelInfo.color, 0.12),
                color: labelInfo.color,
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: labelInfo.color }} />
              {labelDisplay}
            </span>
          )}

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
