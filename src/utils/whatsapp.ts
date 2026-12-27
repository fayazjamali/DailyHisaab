import { CustomLabel, DaySnapshot, ReportLanguage, WalletFilter } from '../types';
import { getEntryDisplayLabels, RangeSummary, roundMoney } from './calculations';
import { formatDisplayDate, formatFullDate, formatPKR, formatSignedPKR, formatTime12h } from './format';

/**
 * Normalizes Pakistani & international numbers into digits for wa.me links.
 * Examples:
 * - "0300 1234567" -> "923001234567"
 * - "+92-300-1234567" -> "923001234567"
 * - "3001234567" -> "923001234567"
 */
export function normalizeWhatsAppPhone(raw: string): string {
  let digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.startsWith('3') && digits.length === 10) {
    digits = `92${digits}`;
  }
  return digits;
}

export function formatPhoneDisplay(digits: string): string {
  if (digits.startsWith('92') && digits.length === 12) {
    return `+92 ${digits.slice(2, 5)} ${digits.slice(5)}`;
  }
  return digits.startsWith('+') ? digits : `+${digits}`;
}

export function openWhatsAppChat(phoneDigits: string, message: string): void {
  const cleanPhone = normalizeWhatsAppPhone(phoneDigits);
  const encoded = encodeURIComponent(message);
  const url = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

function getLabelText(
  info: { name: string; urduName?: string },
  lang: ReportLanguage
): string {
  if (lang === 'en') return info.name;
  return info.urduName?.trim() || info.name;
}

function statusWord(diff: number, lang: ReportLanguage): string {
  const clean = roundMoney(diff);
  if (clean === 0) {
    return lang === 'ur' ? 'برابر ✅' : lang === 'ur_roman' ? 'Barabar ✅' : 'Matched ✅';
  }
  if (clean > 0) {
    return lang === 'ur'
      ? `زیادہ (${formatSignedPKR(clean)})`
      : lang === 'ur_roman'
        ? `Zyada (${formatSignedPKR(clean)})`
        : `Over (${formatSignedPKR(clean)})`;
  }
  return lang === 'ur'
    ? `کم (${formatSignedPKR(clean)}) ⚠️`
    : lang === 'ur_roman'
      ? `Kam (${formatSignedPKR(clean)}) ⚠️`
      : `Short (${formatSignedPKR(clean)}) ⚠️`;
}

export function buildDayWhatsAppReport(
  snap: DaySnapshot,
  labelsMap: Record<string, CustomLabel>,
  lang: ReportLanguage,
  includeEntries = true
): string {
  const dateText = formatFullDate(snap.date);
  const totalIn = roundMoney(snap.dakhalIn + snap.accountIn);
  const totalOut = snap.totalWentOut;

  // Compute label breakdowns for Money In and Money Out (supports multiple labels per entry)
  const lblOutTotals = new Map<string, { name: string; urduName?: string; total: number; count: number }>();
  const lblInTotals = new Map<string, { name: string; urduName?: string; total: number; count: number }>();
  for (const e of snap.entries) {
    if (e.type === 'out') {
      for (const info of getEntryDisplayLabels(e, labelsMap)) {
        const prev = lblOutTotals.get(info.id);
        if (prev) {
          prev.total = roundMoney(prev.total + e.amount);
          prev.count += 1;
        } else {
          lblOutTotals.set(info.id, {
            name: info.name,
            urduName: info.urduName,
            total: roundMoney(e.amount),
            count: 1,
          });
        }
      }
    } else if (e.type === 'in') {
      for (const info of getEntryDisplayLabels(e, labelsMap)) {
        const prev = lblInTotals.get(info.id);
        if (prev) {
          prev.total = roundMoney(prev.total + e.amount);
          prev.count += 1;
        } else {
          lblInTotals.set(info.id, {
            name: info.name,
            urduName: info.urduName,
            total: roundMoney(e.amount),
            count: 1,
          });
        }
      }
    }
  }
  const sortedLabels = Array.from(lblOutTotals.values()).sort((a, b) => b.total - a.total);
  const sortedInLabels = Array.from(lblInTotals.values()).sort((a, b) => b.total - a.total);

  const lines: string[] = [];

  if (lang === 'ur') {
    lines.push(`*📊 روز کھاتہ — روزانہ رپورٹ*`);
    lines.push(`📅 تاریخ: *${dateText}*`);
    lines.push(`━━━━━━━━━━━━━━━━`);
    lines.push(`*💰 موجودہ بیلنس*`);
    lines.push(`• دخل (کیش): *${formatPKR(snap.expectedDakhal)}*`);
    lines.push(`• اکاؤنٹ (جاز کیش): *${formatPKR(snap.expectedAccount)}*`);
    lines.push(`• کل رقم: *${formatPKR(snap.combinedAmount)}*`);
    lines.push(``);
    lines.push(`*🌅 صبح کا اوپننگ*`);
    lines.push(`• دخل: ${formatPKR(snap.opening.dakhal)} | اکاؤنٹ: ${formatPKR(snap.opening.account)}`);
    lines.push(``);
    lines.push(`*⬇️ آج آیا: ${formatPKR(totalIn)}*`);
    lines.push(`• دخل آیا: ${formatPKR(snap.dakhalIn)}`);
    lines.push(`• اکاؤنٹ آیا: ${formatPKR(snap.accountIn)}`);
    if (sortedInLabels.length > 0) {
      for (const l of sortedInLabels) {
        lines.push(`  ↳ ${getLabelText(l, lang)}: ${formatPKR(l.total)} (${l.count})`);
      }
    }
    lines.push(``);
    lines.push(`*⬆️ آج گیا: ${formatPKR(totalOut)}*`);
    lines.push(`• دخل سے: ${formatPKR(snap.dakhalOut)} | اکاؤنٹ سے: ${formatPKR(snap.accountOut)}`);
    if (sortedLabels.length > 0) {
      lines.push(`*🏷️ لیبلز کے مطابق خرچ*`);
      for (const l of sortedLabels) {
        lines.push(`• ${getLabelText(l, lang)}: ${formatPKR(l.total)} (${l.count})`);
      }
    }
    if (snap.transferDakhalToAccount > 0 || snap.transferAccountToDakhal > 0) {
      lines.push(``);
      lines.push(`*🔄 اندرونی ٹرانسفر*`);
      if (snap.transferDakhalToAccount > 0) {
        lines.push(`• دخل ← اکاؤنٹ: ${formatPKR(snap.transferDakhalToAccount)}`);
      }
      if (snap.transferAccountToDakhal > 0) {
        lines.push(`• اکاؤنٹ ← دخل: ${formatPKR(snap.transferAccountToDakhal)}`);
      }
    }
    lines.push(``);
    if (snap.isClosed && snap.closing) {
      const diffD = snap.liveDiffDakhal ?? snap.closing.diffDakhalAtClose;
      const diffA = snap.liveDiffAccount ?? snap.closing.diffAccountAtClose;
      lines.push(`*🔒 کلوزنگ چیک (دن بند)*`);
      lines.push(`• دخل گنا ہوا: ${formatPKR(snap.closing.actualDakhal)} — ${statusWord(diffD, lang)}`);
      lines.push(`• اکاؤنٹ بیلنس: ${formatPKR(snap.closing.actualAccount)} — ${statusWord(diffA, lang)}`);
      if (snap.closing.note) lines.push(`• نوٹ: ${snap.closing.note}`);
    } else {
      lines.push(`• حالت: *دن ابھی کھلا ہے*`);
    }
  } else if (lang === 'ur_roman') {
    lines.push(`*📊 RozKhata — Rozana Report*`);
    lines.push(`📅 Tareekh: *${dateText}*`);
    lines.push(`━━━━━━━━━━━━━━━━`);
    lines.push(`*💰 Maujooda Balance*`);
    lines.push(`• Dakhal (Cash): *${formatPKR(snap.expectedDakhal)}*`);
    lines.push(`• Account (JazzCash): *${formatPKR(snap.expectedAccount)}*`);
    lines.push(`• Kul Balance: *${formatPKR(snap.combinedAmount)}*`);
    lines.push(``);
    lines.push(`*🌅 Subah Ka Opening*`);
    lines.push(`• Dakhal: ${formatPKR(snap.opening.dakhal)} | Account: ${formatPKR(snap.opening.account)}`);
    lines.push(``);
    lines.push(`*⬇️ Aaj Aaya: ${formatPKR(totalIn)}*`);
    lines.push(`• Dakhal Aaya: ${formatPKR(snap.dakhalIn)}`);
    lines.push(`• Account Aaya: ${formatPKR(snap.accountIn)}`);
    if (sortedInLabels.length > 0) {
      for (const l of sortedInLabels) {
        lines.push(`  ↳ ${getLabelText(l, lang)}: ${formatPKR(l.total)} (${l.count})`);
      }
    }
    lines.push(``);
    lines.push(`*⬆️ Aaj Gaya: ${formatPKR(totalOut)}*`);
    lines.push(`• Dakhal se: ${formatPKR(snap.dakhalOut)} | Account se: ${formatPKR(snap.accountOut)}`);
    if (sortedLabels.length > 0) {
      lines.push(`*🏷️ Labels Ke Mutabiq Kharch*`);
      for (const l of sortedLabels) {
        lines.push(`• ${getLabelText(l, lang)}: ${formatPKR(l.total)} (${l.count})`);
      }
    }
    if (snap.transferDakhalToAccount > 0 || snap.transferAccountToDakhal > 0) {
      lines.push(``);
      lines.push(`*🔄 Apas Mein Transfer*`);
      if (snap.transferDakhalToAccount > 0) {
        lines.push(`• Dakhal → Account: ${formatPKR(snap.transferDakhalToAccount)}`);
      }
      if (snap.transferAccountToDakhal > 0) {
        lines.push(`• Account → Dakhal: ${formatPKR(snap.transferAccountToDakhal)}`);
      }
    }
    lines.push(``);
    if (snap.isClosed && snap.closing) {
      const diffD = snap.liveDiffDakhal ?? snap.closing.diffDakhalAtClose;
      const diffA = snap.liveDiffAccount ?? snap.closing.diffAccountAtClose;
      lines.push(`*🔒 Closing Check (Din Band)*`);
      lines.push(`• Dakhal Gina Hua: ${formatPKR(snap.closing.actualDakhal)} — ${statusWord(diffD, lang)}`);
      lines.push(`• Account Balance: ${formatPKR(snap.closing.actualAccount)} — ${statusWord(diffA, lang)}`);
      if (snap.closing.note) lines.push(`• Note: ${snap.closing.note}`);
    } else {
      lines.push(`• Haalat: *Din abhi khula hai*`);
    }
  } else {
    lines.push(`*📊 RozKhata — Daily Summary*`);
    lines.push(`📅 Date: *${dateText}*`);
    lines.push(`━━━━━━━━━━━━━━━━`);
    lines.push(`*💰 Current Expected Balance*`);
    lines.push(`• Dakhal (Cash): *${formatPKR(snap.expectedDakhal)}*`);
    lines.push(`• Account (JazzCash): *${formatPKR(snap.expectedAccount)}*`);
    lines.push(`• Combined Total: *${formatPKR(snap.combinedAmount)}*`);
    lines.push(``);
    lines.push(`*🌅 Morning Opening*`);
    lines.push(`• Dakhal: ${formatPKR(snap.opening.dakhal)} | Account: ${formatPKR(snap.opening.account)}`);
    lines.push(``);
    lines.push(`*⬇️ Money In Today: ${formatPKR(totalIn)}*`);
    lines.push(`• Dakhal Got: ${formatPKR(snap.dakhalIn)}`);
    lines.push(`• Account Got: ${formatPKR(snap.accountIn)}`);
    if (sortedInLabels.length > 0) {
      for (const l of sortedInLabels) {
        lines.push(`  ↳ ${getLabelText(l, lang)}: ${formatPKR(l.total)} (${l.count})`);
      }
    }
    lines.push(``);
    lines.push(`*⬆️ Money Out Today: ${formatPKR(totalOut)}*`);
    lines.push(`• Dakhal Out: ${formatPKR(snap.dakhalOut)} | Account Out: ${formatPKR(snap.accountOut)}`);
    if (sortedLabels.length > 0) {
      lines.push(`*🏷️ Spending by Label*`);
      for (const l of sortedLabels) {
        lines.push(`• ${getLabelText(l, lang)}: ${formatPKR(l.total)} (${l.count})`);
      }
    }
    if (snap.transferDakhalToAccount > 0 || snap.transferAccountToDakhal > 0) {
      lines.push(``);
      lines.push(`*🔄 Internal Transfers*`);
      if (snap.transferDakhalToAccount > 0) {
        lines.push(`• Dakhal → Account: ${formatPKR(snap.transferDakhalToAccount)}`);
      }
      if (snap.transferAccountToDakhal > 0) {
        lines.push(`• Account → Dakhal: ${formatPKR(snap.transferAccountToDakhal)}`);
      }
    }
    lines.push(``);
    if (snap.isClosed && snap.closing) {
      const diffD = snap.liveDiffDakhal ?? snap.closing.diffDakhalAtClose;
      const diffA = snap.liveDiffAccount ?? snap.closing.diffAccountAtClose;
      lines.push(`*🔒 Closing Check (Closed)*`);
      lines.push(`• Dakhal Counted: ${formatPKR(snap.closing.actualDakhal)} — ${statusWord(diffD, lang)}`);
      lines.push(`• Account Balance: ${formatPKR(snap.closing.actualAccount)} — ${statusWord(diffA, lang)}`);
      if (snap.closing.note) lines.push(`• Note: ${snap.closing.note}`);
    } else {
      lines.push(`• Status: *Open Day*`);
    }
  }

  if (includeEntries && snap.entries.length > 0) {
    const shown = [...snap.entries].reverse().slice(0, 25);
    lines.push(``);
    lines.push(
      lang === 'ur'
        ? `*📝 تفصیل (${snap.entries.length} اندراجات)*`
        : lang === 'ur_roman'
          ? `*📝 Tafseel (${snap.entries.length} entries)*`
          : `*📝 Entries (${snap.entries.length})*`
    );
    for (const e of shown) {
      const sign = e.type === 'in' ? '+' : e.type === 'out' ? '-' : '⇄';
      const wName =
        e.type === 'transfer'
          ? `${e.wallet === 'dakhal' ? 'D' : 'A'}→${e.toWallet === 'dakhal' ? 'D' : 'A'}`
          : e.wallet === 'dakhal'
            ? lang === 'ur'
              ? 'دخل'
              : 'Dakhal'
            : lang === 'ur'
              ? 'اکاؤنٹ'
              : 'Account';
      const lbls =
        e.type !== 'transfer'
          ? getEntryDisplayLabels(e, labelsMap)
              .map((l) => getLabelText(l, lang))
              .filter(Boolean)
          : [];
      const lbl = lbls.join(', ');
      const desc = e.description || lbl || (e.type === 'transfer' ? 'Transfer' : e.type === 'in' ? 'In' : 'Out');
      const timeStr = formatTime12h(e.time);
      lines.push(`${sign}${formatPKR(e.amount)} | ${wName}${lbl ? ` [${lbl}]` : ''} — ${desc} (${timeStr})`);
    }
    if (snap.entries.length > shown.length) {
      lines.push(`... +${snap.entries.length - shown.length} more`);
    }
  }

  lines.push(`━━━━━━━━━━━━━━━━`);
  lines.push(`_RozKhata · Powered By Fayaz Jamali_`);
  return lines.join('\n');
}

export function buildRangeWhatsAppReport(
  startDate: string,
  endDate: string,
  summary: RangeSummary,
  walletFilter: WalletFilter,
  latestSnap: DaySnapshot,
  lang: ReportLanguage
): string {
  const period =
    startDate === endDate
      ? formatDisplayDate(startDate)
      : `${formatDisplayDate(startDate, { short: true })} → ${formatDisplayDate(endDate, { short: true })}`;

  const walletTag =
    walletFilter === 'all'
      ? lang === 'ur'
        ? 'دخل + اکاؤنٹ'
        : 'Dakhal + Account'
      : walletFilter === 'dakhal'
        ? lang === 'ur'
          ? 'صرف دخل'
          : 'Dakhal Only'
        : lang === 'ur'
          ? 'صرف اکاؤنٹ'
          : 'Account Only';

  const lines: string[] = [];

  if (lang === 'ur') {
    lines.push(`*📊 روز کھاتہ — حساب رپورٹ*`);
    lines.push(`📅 عرصہ: *${period}* (${walletTag})`);
    lines.push(`━━━━━━━━━━━━━━━━`);
    lines.push(`• کل آیا: *${formatPKR(summary.totalIn)}*`);
    lines.push(`  (دخل: ${formatPKR(summary.dakhalIn)} | اکاؤنٹ: ${formatPKR(summary.accountIn)})`);
    lines.push(`• کل گیا: *${formatPKR(summary.totalOut)}*`);
    lines.push(`  (دخل: ${formatPKR(summary.dakhalOut)} | اکاؤنٹ: ${formatPKR(summary.accountOut)})`);
    lines.push(`• خالص فرق: *${formatSignedPKR(summary.netChange)}*`);
    if (summary.labelBreakdown.length > 0) {
      lines.push(``);
      lines.push(`*🏷️ لیبلز کا خرچ*`);
      for (const l of summary.labelBreakdown) {
        lines.push(`• ${getLabelText(l, lang)}: ${formatPKR(l.total)} (${l.count})`);
      }
    }
    lines.push(``);
    lines.push(`*💰 موجودہ کل بیلنس*`);
    lines.push(`• دخل: ${formatPKR(latestSnap.expectedDakhal)} | اکاؤنٹ: ${formatPKR(latestSnap.expectedAccount)}`);
    lines.push(`• کل: *${formatPKR(latestSnap.combinedAmount)}*`);
    lines.push(`• کلوزنگ فرق والے دن: ${summary.mismatchDates.length}`);
  } else if (lang === 'ur_roman') {
    lines.push(`*📊 RozKhata — Record Report*`);
    lines.push(`📅 Arsa: *${period}* (${walletTag})`);
    lines.push(`━━━━━━━━━━━━━━━━`);
    lines.push(`• Kul Aaya: *${formatPKR(summary.totalIn)}*`);
    lines.push(`  (Dakhal: ${formatPKR(summary.dakhalIn)} | Account: ${formatPKR(summary.accountIn)})`);
    lines.push(`• Kul Gaya: *${formatPKR(summary.totalOut)}*`);
    lines.push(`  (Dakhal: ${formatPKR(summary.dakhalOut)} | Account: ${formatPKR(summary.accountOut)})`);
    lines.push(`• Net Farq: *${formatSignedPKR(summary.netChange)}*`);
    if (summary.labelBreakdown.length > 0) {
      lines.push(``);
      lines.push(`*🏷️ Labels Ka Kharch*`);
      for (const l of summary.labelBreakdown) {
        lines.push(`• ${getLabelText(l, lang)}: ${formatPKR(l.total)} (${l.count})`);
      }
    }
    lines.push(``);
    lines.push(`*💰 Maujooda Balance*`);
    lines.push(`• Dakhal: ${formatPKR(latestSnap.expectedDakhal)} | Account: ${formatPKR(latestSnap.expectedAccount)}`);
    lines.push(`• Kul: *${formatPKR(latestSnap.combinedAmount)}*`);
    lines.push(`• Farq wale band din: ${summary.mismatchDates.length}`);
  } else {
    lines.push(`*📊 RozKhata — Period Summary*`);
    lines.push(`📅 Period: *${period}* (${walletTag})`);
    lines.push(`━━━━━━━━━━━━━━━━`);
    lines.push(`• Total Money In: *${formatPKR(summary.totalIn)}*`);
    lines.push(`  (Dakhal: ${formatPKR(summary.dakhalIn)} | Account: ${formatPKR(summary.accountIn)})`);
    lines.push(`• Total Money Out: *${formatPKR(summary.totalOut)}*`);
    lines.push(`  (Dakhal: ${formatPKR(summary.dakhalOut)} | Account: ${formatPKR(summary.accountOut)})`);
    lines.push(`• Net Change: *${formatSignedPKR(summary.netChange)}*`);
    if (summary.labelBreakdown.length > 0) {
      lines.push(``);
      lines.push(`*🏷️ Spending by Label*`);
      for (const l of summary.labelBreakdown) {
        lines.push(`• ${getLabelText(l, lang)}: ${formatPKR(l.total)} (${l.count})`);
      }
    }
    lines.push(``);
    lines.push(`*💰 Latest Balance*`);
    lines.push(`• Dakhal: ${formatPKR(latestSnap.expectedDakhal)} | Account: ${formatPKR(latestSnap.expectedAccount)}`);
    lines.push(`• Combined: *${formatPKR(latestSnap.combinedAmount)}*`);
    lines.push(`• Days with closing mismatch: ${summary.mismatchDates.length}`);
  }

  lines.push(`━━━━━━━━━━━━━━━━`);
  lines.push(`_RozKhata · Powered By Fayaz Jamali_`);
  return lines.join('\n');
}
