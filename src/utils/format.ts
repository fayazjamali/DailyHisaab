export const LABEL_COLOR_PALETTE = [
  { name: 'Red', hex: '#DC2626' },
  { name: 'Orange', hex: '#EA580C' },
  { name: 'Amber', hex: '#D97706' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Sky', hex: '#0284C7' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Violet', hex: '#7C3AED' },
  { name: 'Pink', hex: '#DB2777' },
  { name: 'Slate', hex: '#475569' },
];

export const UNCATEGORIZED_LABEL_ID = '__uncategorized__';
export const UNCATEGORIZED_LABEL_NAME = 'Uncategorized';
export const UNCATEGORIZED_COLOR = '#64748B';

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function formatPKR(amount: number, showDecimalsIfNeeded = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe * 100) / 100;
  const isNegative = rounded < 0;
  const abs = Math.abs(rounded);
  const hasDecimals = showDecimalsIfNeeded && Math.abs(abs - Math.round(abs)) > 0.001;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(abs);
  return `${isNegative ? '-' : ''}Rs. ${formatted}`;
}

export function formatSignedPKR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe * 100) / 100;
  if (rounded === 0) return 'Rs. 0';
  return rounded > 0 ? `+${formatPKR(rounded)}` : formatPKR(rounded);
}

export function formatCompactPKR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}Rs. ${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 100_000) return `${sign}Rs. ${(abs / 1_000).toFixed(0)}K`;
  return formatPKR(safe);
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateISO(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayISO(): string {
  return toLocalDateISO(new Date());
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function parseLocalDate(dateISO: string): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function toTimestamp(dateISO: string, timeHHMM: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  const [hh, mm] = (timeHHMM || '12:00').split(':').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

export function addDays(dateISO: string, days: number): string {
  const d = parseLocalDate(dateISO);
  d.setDate(d.getDate() + days);
  return toLocalDateISO(d);
}

export function formatDisplayDate(dateISO: string, options?: { short?: boolean; relative?: boolean }): string {
  const today = getTodayISO();
  const yesterday = addDays(today, -1);
  if (options?.relative !== false) {
    if (dateISO === today) return 'Today';
    if (dateISO === yesterday) return 'Yesterday';
  }
  const d = parseLocalDate(dateISO);
  return d.toLocaleDateString('en-US', {
    weekday: options?.short ? undefined : 'short',
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() !== new Date().getFullYear() || !options?.short ? 'numeric' : undefined,
  });
}

export function formatFullDate(dateISO: string): string {
  const d = parseLocalDate(dateISO);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatTime12h(timeHHMM: string): string {
  if (!timeHHMM) return '';
  const [hStr, mStr] = timeHHMM.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeHHMM;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${pad2(m)} ${period}`;
}

export function formatAuditTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-US', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function getPresetRange(preset: 'today' | 'yesterday' | 'this_week' | 'this_month' | 'this_year' | 'all_time', allDates: string[]): { start: string; end: string } {
  const today = getTodayISO();
  switch (preset) {
    case 'today':
      return { start: today, end: today };
    case 'yesterday': {
      const y = addDays(today, -1);
      return { start: y, end: y };
    }
    case 'this_week': {
      const d = parseLocalDate(today);
      const dayOfWeek = d.getDay(); // 0 = Sun, 1 = Mon
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const start = addDays(today, diffToMonday);
      return { start, end: today };
    }
    case 'this_month': {
      const d = parseLocalDate(today);
      const start = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-01`;
      return { start, end: today };
    }
    case 'this_year': {
      const d = parseLocalDate(today);
      return { start: `${d.getFullYear()}-01-01`, end: today };
    }
    case 'all_time': {
      if (allDates.length === 0) return { start: today, end: today };
      const sorted = [...allDates].sort();
      const start = sorted[0] < today ? sorted[0] : today;
      const end = sorted[sorted.length - 1] > today ? sorted[sorted.length - 1] : today;
      return { start, end };
    }
  }
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getByteSize(content: string): number {
  try {
    return new Blob([content]).size;
  } catch {
    return content.length;
  }
}

export async function shareFileOrDownload(
  content: string,
  filename: string,
  mimeType: string,
  title: string
): Promise<'share' | 'download'> {
  try {
    const file = new File([content], filename, { type: mimeType });
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title,
        text: `${title} (${filename})`,
        files: [file],
      });
      return 'share';
    }
  } catch (err) {
    // User cancelled share sheet or platform threw — fall back only if share unsupported
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
  }
  downloadFile(content, filename, mimeType);
  return 'download';
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function parseAmountInput(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  const normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
  const num = parseFloat(normalized);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(100, 116, 139, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
