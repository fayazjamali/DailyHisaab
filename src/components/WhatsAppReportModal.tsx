import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, Plus, Send, X } from 'lucide-react';
import { ReportLanguage } from '../types';
import { useHisaab } from '../context/HisaabContext';
import { computeRangeSummary } from '../utils/calculations';
import {
  buildDayWhatsAppReport,
  buildRangeWhatsAppReport,
  formatPhoneDisplay,
  openWhatsAppChat,
} from '../utils/whatsapp';
import { copyTextSafely, getTodayISO } from '../utils/format';

export const WhatsAppReportModal: React.FC = () => {
  const {
    reportPayload,
    closeReportModal,
    getDaySnapshot,
    entries,
    dailyRecords,
    labelsMap,
    whatsappContacts,
    addWhatsAppContact,
    language,
    showToast,
  } = useHisaab();

  const [reportLang, setReportLang] = useState<ReportLanguage>(language);
  const [includeEntries, setIncludeEntries] = useState(true);
  const [copied, setCopied] = useState(false);

  // Quick inline add number
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  useEffect(() => {
    if (!reportPayload) return;
    setReportLang(language === 'ur_roman' ? 'ur_roman' : 'en');
    setCopied(false);
    setShowAdd(false);
  }, [reportPayload, language]);

  const message = useMemo(() => {
    if (!reportPayload) return '';
    if (reportPayload.mode === 'day' && reportPayload.dayDate) {
      const snap = getDaySnapshot(reportPayload.dayDate);
      return buildDayWhatsAppReport(snap, labelsMap, reportLang, includeEntries);
    }
    const start = reportPayload.startDate || getTodayISO();
    const end = reportPayload.endDate || getTodayISO();
    const walletFilter = reportPayload.walletFilter || 'all';
    const summary = computeRangeSummary(start, end, entries, dailyRecords, walletFilter, [], labelsMap);
    const latestSnap = getDaySnapshot(getTodayISO());
    return buildRangeWhatsAppReport(start, end, summary, walletFilter, latestSnap, reportLang);
  }, [dailyRecords, entries, getDaySnapshot, includeEntries, labelsMap, reportLang, reportPayload]);

  if (!reportPayload) return null;

  const handleCopy = async () => {
    const ok = await copyTextSafely(message);
    if (ok) {
      setCopied(true);
      showToast(language === 'ur_roman' ? 'Message copy ho gaya!' : 'Report copied!');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleQuickAdd = async () => {
    const saved = await addWhatsAppContact(newName, newPhone);
    if (saved) {
      setNewName('');
      setNewPhone('');
      setShowAdd(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onClick={closeReportModal}
      role="dialog"
      aria-modal="true"
      aria-label="WhatsApp Report"
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-[24px] bg-white shadow-sheet animate-slide-up sm:rounded-[24px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <MessageCircle className="h-4 w-4 stroke-[2.3]" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-slate-900">{reportPayload.title}</h2>
              <p className="text-[10.5px] font-medium text-slate-400">
                {language === 'ur_roman' ? 'Formatted report 1 click mein bhejein' : 'Structured & ready to send'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeReportModal}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {/* Report Language Selector (3 options!) */}
          <div className="flex items-center justify-between gap-2">
            <div className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: 'en' as const, label: 'English' },
                  { id: 'ur_roman' as const, label: 'Roman Urdu' },
                  { id: 'ur' as const, label: 'اردو' },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setReportLang(opt.id)}
                  className={`h-8 rounded-lg text-xs font-bold transition-all ${
                    reportLang === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {reportPayload.mode === 'day' && (
            <label className="flex cursor-pointer items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200/70">
              <span>{language === 'ur_roman' ? 'Entries ki list shamil karein' : 'Include entry-by-entry list'}</span>
              <input
                type="checkbox"
                checked={includeEntries}
                onChange={(e) => setIncludeEntries(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
          )}

          {/* Formatted WhatsApp Preview Card */}
          <pre
            className={`max-h-[210px] overflow-y-auto whitespace-pre-wrap rounded-2xl border border-emerald-200/80 bg-[#E7F8ED] p-3.5 font-sans text-[12.5px] leading-relaxed text-slate-900 ${
              reportLang === 'ur' ? 'dir-rtl' : ''
            }`}
          >
            {message}
          </pre>

          {/* Saved WhatsApp Contacts */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {language === 'ur_roman' ? 'Save Numbers Par Bhejein' : 'Send to Saved Number'}
              </span>
              <button
                type="button"
                onClick={() => setShowAdd((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
              >
                <Plus className="h-3 w-3" />
                {language === 'ur_roman' ? 'Number Add' : 'Add'}
              </button>
            </div>

            {showAdd && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 animate-pop-in">
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    placeholder={language === 'ur_roman' ? 'Naam (e.g. Malik)' : 'Name (e.g. Owner)'}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium focus:border-slate-900 focus:outline-none"
                  />
                  <input
                    type="tel"
                    placeholder="0300 1234567"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleQuickAdd}
                  className="h-8 w-full rounded-lg bg-slate-900 text-xs font-bold text-white"
                >
                  {language === 'ur_roman' ? 'Number Save Karein' : 'Save Contact'}
                </button>
              </div>
            )}

            {whatsappContacts.length > 0 && (
              <div className="space-y-1.5">
                {whatsappContacts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openWhatsAppChat(c.phone, message)}
                    className="flex w-full items-center justify-between rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-left transition-colors hover:bg-emerald-50"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{c.name}</p>
                      <p className="text-[11px] font-medium text-slate-400 tabular-nums">
                        {formatPhoneDisplay(c.phone)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">
                      <Send className="h-3 w-3" />
                      Send
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex shrink-0 gap-2 border-t border-slate-100 bg-white px-4 py-3 safe-bottom">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied!' : 'Copy Text'}
          </button>
          <button
            type="button"
            onClick={() => openWhatsAppChat('', message)}
            className="inline-flex h-11 flex-[1.6] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            {language === 'ur_roman' ? 'WhatsApp Kholein' : 'Open WhatsApp'}
          </button>
        </div>
      </div>
    </div>
  );
};
