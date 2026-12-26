import React from 'react';
import { CheckCircle2, Copy, FolderOpen, Share2, X } from 'lucide-react';
import { useHisaab } from '../context/HisaabContext';
import { formatBytes } from '../utils/format';

export const ExportReceiptModal: React.FC = () => {
  const { exportReceipt, clearExportReceipt, exportBackupJson, language } = useHisaab();

  if (!exportReceipt) return null;

  const isUrdu = language === 'ur_roman';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] animate-fade-in"
      onClick={clearExportReceipt}
      role="dialog"
      aria-modal="true"
      aria-label="Backup Saved"
    >
      <div
        className="w-full max-w-[400px] rounded-[24px] bg-white p-5 shadow-2xl animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {exportReceipt.method === 'copy'
                  ? isUrdu
                    ? 'Backup Copy Ho Gaya!'
                    : 'Backup Copied!'
                  : isUrdu
                    ? 'File Save Ho Gayi!'
                    : 'File Exported!'}
              </h3>
              <p className="text-[11px] font-medium text-slate-500">
                {exportReceipt.entryCount} entries · {formatBytes(exportReceipt.sizeBytes)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={clearExportReceipt}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Exact File Name & Location Card */}
        <div className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <FolderOpen className="h-4 w-4 shrink-0 text-blue-600" />
            <span className="break-all">{exportReceipt.filename}</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            <strong className="text-slate-800">
              {isUrdu ? 'Kahan save hui:' : 'Where to find it:'}
            </strong>{' '}
            {exportReceipt.locationHint}
          </p>
          <p className="text-[11px] text-slate-400">
            {isUrdu ? 'Arsa:' : 'Covers:'} {exportReceipt.dateRangeLabel}
          </p>
        </div>

        {/* Simple 3-step Restore Guide */}
        <div className="mt-3.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3 text-[11.5px] leading-relaxed text-amber-900">
          <p className="font-bold">
            {isUrdu ? 'Agli baar data wapas kaise layein:' : 'How to restore on any phone later:'}
          </p>
          <ol className="mt-1 list-inside list-decimal space-y-0.5 text-amber-800">
            <li>
              {isUrdu
                ? 'Is file ko Google Drive ya apne WhatsApp par bhi bhej kar rakh dein.'
                : 'Tip: Save a copy to Google Drive or your own WhatsApp chat.'}
            </li>
            <li>
              {isUrdu
                ? 'Settings → Restore Backup (.json) dabayein.'
                : 'Open Settings → Restore Backup (.json).'}
            </li>
            <li>
              {isUrdu
                ? 'Downloads se ye file chunein — saal bhar ka data wapas aa jayega!'
                : 'Pick this file from Downloads — all months & years restore instantly!'}
            </li>
          </ol>
        </div>

        {/* Extra Safe Actions for JSON backups */}
        {exportReceipt.kind === 'json' && exportReceipt.method === 'download' && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => exportBackupJson('share')}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Share2 className="h-3.5 w-3.5 text-emerald-600" />
              {isUrdu ? 'Drive / WhatsApp' : 'Share File'}
            </button>
            <button
              type="button"
              onClick={() => exportBackupJson('copy')}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5 text-blue-600" />
              {isUrdu ? 'Copy Text' : 'Copy Text'}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={clearExportReceipt}
          className="mt-3 h-11 w-full rounded-xl bg-slate-900 text-sm font-bold text-white hover:bg-slate-800"
        >
          {isUrdu ? 'Theek Hai' : 'Got It'}
        </button>
      </div>
    </div>
  );
};
