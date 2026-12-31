import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  ChevronDown,
  Clock,
  History,
  PencilLine,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { CustomLabel, TransactionEntry } from '../types';
import { useHisaab } from '../context/HisaabContext';
import { getEntryDisplayLabels } from '../utils/calculations';
import { getLabelDisplayByLang } from '../utils/i18n';
import {
  formatAuditTimestamp,
  formatDisplayDate,
  formatPKR,
  formatTime12h,
  hexToRgba,
} from '../utils/format';

interface EntryRowProps {
  entry: TransactionEntry;
  labelsMap: Record<string, CustomLabel>;
  showDate?: boolean;
  onSelect: (entry: TransactionEntry) => void;
}

export const EntryRow: React.FC<EntryRowProps> = ({
  entry,
  labelsMap,
  showDate = false,
  onSelect,
}) => {
  const { language, t, deleteEntry } = useHisaab();
  const [expanded, setExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isIn = entry.type === 'in';
  const isOut = entry.type === 'out';
  const isTransfer = entry.type === 'transfer';
  const isUrdu = language === 'ur_roman';

  const labelInfos = !isTransfer ? getEntryDisplayLabels(entry, labelsMap) : [];
  const primaryLabelDisplay =
    labelInfos.length > 0
      ? getLabelDisplayByLang(labelInfos[0].name, labelInfos[0].urduName, language)
      : null;
  const hasEdits = Boolean(entry.editHistory && entry.editHistory.length > 0);

  const walletName = (w: 'dakhal' | 'account') => (w === 'dakhal' ? t.dakhal : t.account);
  const destWallet = entry.toWallet ?? (entry.wallet === 'dakhal' ? 'account' : 'dakhal');

  const headline = entry.description
    ? entry.description
    : isTransfer
      ? `${walletName(entry.wallet)} → ${walletName(destWallet)}`
      : isIn
        ? primaryLabelDisplay || `${t.moneyIn} (${walletName(entry.wallet)})`
        : primaryLabelDisplay || t.moneyOut;

  const handleToggle = () => {
    setExpanded((prev) => {
      if (prev) setConfirmDelete(false);
      return !prev;
    });
  };

  const handleQuickDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteEntry(entry);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className={`overflow-hidden rounded-2xl bg-white transition-all ${
        expanded
          ? 'border border-[#141518]/20 shadow-sm'
          : 'border border-[#EAECEF] hover:border-[#D5D9E2]'
      }`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors active:bg-[#F8F9FB]"
      >
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
            isIn
              ? 'bg-emerald-50 text-emerald-700'
              : isOut
                ? 'bg-rose-50 text-rose-600'
                : 'bg-[#F0FAD2] text-[#141518]'
          }`}
        >
          {isIn ? (
            <ArrowDownLeft className="h-[17px] w-[17px] stroke-[2.3]" />
          ) : isOut ? (
            <ArrowUpRight className="h-[17px] w-[17px] stroke-[2.3]" />
          ) : (
            <ArrowLeftRight className="h-4 w-4 stroke-[2.2]" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold text-[#141518]">{headline}</p>

          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-neutral-500">
              {isTransfer ? (
                <span>
                  {walletName(entry.wallet)} → {walletName(destWallet)}
                </span>
              ) : entry.wallet === 'dakhal' ? (
                <>
                  <Banknote className="h-3 w-3 text-neutral-400" />
                  {t.dakhal}
                </>
              ) : (
                <>
                  <Smartphone className="h-3 w-3 text-neutral-400" />
                  {t.account}
                </>
              )}
            </span>

            {labelInfos.slice(0, expanded ? labelInfos.length : 1).map((info) => {
              const lblText = getLabelDisplayByLang(info.name, info.urduName, language);
              return (
                <span
                  key={info.id}
                  className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: hexToRgba(info.color, 0.1),
                    color: info.color,
                  }}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: info.color }} />
                  {lblText}
                </span>
              );
            })}
            {!expanded && labelInfos.length > 1 && (
              <span className="text-[10px] font-semibold text-neutral-400">
                +{labelInfos.length - 1}
              </span>
            )}

            {hasEdits && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-700">
                <History className="h-2.5 w-2.5" />
                Edited
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-right">
          <div>
            <p
              className={`tabular-nums whitespace-nowrap text-[14px] font-bold ${
                isIn ? 'text-emerald-700' : isOut ? 'text-[#141518]' : 'text-blue-700'
              }`}
            >
              {isIn ? '+' : isOut ? '-' : ''}
              {formatPKR(entry.amount)}
            </p>
            <p className="mt-0.5 whitespace-nowrap text-[10px] font-medium text-neutral-400">
              {showDate ? `${formatDisplayDate(entry.date, { short: true })} · ` : ''}
              {formatTime12h(entry.time)}
            </p>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-neutral-300 transition-transform duration-200 ${
              expanded ? 'rotate-180 text-[#141518]' : ''
            }`}
          />
        </div>
      </button>

      {/* Expanded Details Panel with Clear Info & Edit Button */}
      {expanded && (
        <div className="space-y-2.5 border-t border-[#F1F3F6] bg-[#FAFBFD] px-3.5 py-3 animate-fade-in">
          {/* Full description if present */}
          {entry.description && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                {t.note}
              </p>
              <p className="mt-0.5 break-words text-[13px] font-medium leading-snug text-[#141518]">
                {entry.description}
              </p>
            </div>
          )}

          {/* Metadata grid */}
          <div className="grid grid-cols-2 gap-2 text-[11.5px]">
            <div className="rounded-xl bg-white px-2.5 py-2 ring-1 ring-[#EAECEF]">
              <p className="text-[10px] font-semibold text-neutral-400">{t.walletLabel}</p>
              <p className="mt-0.5 font-bold text-[#141518]">
                {isTransfer
                  ? `${walletName(entry.wallet)} → ${walletName(destWallet)}`
                  : `${walletName(entry.wallet)} (${entry.wallet === 'dakhal' ? t.dakhalSub : t.accountSub})`}
              </p>
            </div>
            <div className="rounded-xl bg-white px-2.5 py-2 ring-1 ring-[#EAECEF]">
              <p className="text-[10px] font-semibold text-neutral-400">
                {t.date} &amp; {t.time}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 font-bold text-[#141518]">
                <Clock className="h-3 w-3 text-neutral-400" />
                {formatDisplayDate(entry.date, { short: true })} · {formatTime12h(entry.time)}
              </p>
            </div>
          </div>

          {/* All Labels */}
          {labelInfos.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {labelInfos.map((info) => {
                const lblText = getLabelDisplayByLang(info.name, info.urduName, language);
                return (
                  <span
                    key={info.id}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      backgroundColor: hexToRgba(info.color, 0.12),
                      color: info.color,
                    }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: info.color }} />
                    {lblText}
                  </span>
                );
              })}
            </div>
          )}

          {/* Latest Edit Audit Info if edited */}
          {hasEdits && entry.editHistory && (
            <div className="rounded-xl bg-amber-50/80 px-2.5 py-2 text-[11px] text-amber-900 ring-1 ring-amber-200/70">
              <p className="font-bold">
                {t.editHistory} ({entry.editHistory.length})
              </p>
              {(() => {
                const latest = entry.editHistory[entry.editHistory.length - 1];
                return (
                  <p className="mt-0.5 text-[10.5px] text-amber-800">
                    {latest.note} · {latest.summary} ({formatAuditTimestamp(latest.editedAt)})
                  </p>
                );
              })()}
            </div>
          )}

          {/* Action Buttons: Edit & Delete */}
          {confirmDelete ? (
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="h-9 flex-1 rounded-xl border border-[#E2E5EC] bg-white text-xs font-semibold text-neutral-700"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleQuickDelete}
                disabled={deleting}
                className="h-9 flex-1 rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? t.saving : t.confirmDelete}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => onSelect(entry)}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#141518] text-xs font-bold text-white transition-transform active:scale-[0.98] hover:bg-neutral-800"
              >
                <PencilLine className="h-3.5 w-3.5 text-[#CEF560]" />
                {isUrdu ? 'Entry Edit Karein' : 'Edit Entry'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                aria-label={t.delete}
                title={t.delete}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
