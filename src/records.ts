import { api } from './api';

// Generic, read-only record lists for every module (5 Dec 2026, "the whole OS in the app").
// Each module function names the live route the website itself reads; the app pulls the same
// data with the same session, so the server's own permission checks decide what comes back.
// Shapes differ by module, so the parsers below are deliberately forgiving.

export type Rec = Record<string, any>;
export type Source = {
  /** API path under /api, e.g. '/receipts' or '/lpo/list'. */
  path: string;
  /** Where the rows sit in the answer. Default: the first array of objects found. */
  pick?: string | ((j: any) => any[]);
  /** Field names to try for the title, sub line and right-hand figure. */
  title?: string[]; sub?: string[]; amount?: string[]; date?: string[];
  /** Keep only rows that pass. */
  filter?: (r: Rec) => boolean;
  /** Keep only rows where this field is the signed-in user's id (e.g. tasks assigned to me). */
  mine?: string;
};

const TITLE = ['name', 'title', 'subject', 'tenantName', 'clientName', 'customerName', 'companyName', 'partyName', 'client', 'tenant', 'customer',
  'supplier', 'employeeName', 'empName', 'candidateName', 'fullName', 'itemName', 'item', 'description', 'label', 'reqNo', 'lpoNo', 'refNo', 'id'];
const REF = ['refNo', 'receiptNo', 'voucherNo', 'quoteNo', 'quotationNo', 'contractNo', 'invoiceNo', 'chequeNo', 'docNo', 'lpoNo', 'reqNo', 'no', 'number', 'empId', 'code'];
const PLACE = ['site', 'siteName', 'camp', 'campName', 'property', 'propertyName', 'area', 'division', 'unitLabel', 'roomNo', 'room'];
const AMOUNT = ['amount', 'total', 'grandTotal', 'value', 'rent', 'balance', 'net'];
const DATE = ['date', 'expiryDate', 'dueDate', 'endDate', 'startDate', 'createdAt', 'updatedAt', 'submittedAt', 'lpoDate'];

const isObj = (v: any) => v && typeof v === 'object' && !Array.isArray(v);
function firstArray(j: any, depth = 0): any[] | null {
  if (Array.isArray(j)) return j.length === 0 || isObj(j[0]) ? j : null;
  if (!isObj(j) || depth > 2) return null;
  for (const k of ['data', 'rows', 'records', 'list', 'items', 'entries', 'candidates', 'requests', 'contracts', 'cards', 'docs']) {
    const a = firstArray(j[k], depth + 1); if (a) return a;
  }
  for (const k of Object.keys(j)) { const a = firstArray(j[k], depth + 1); if (a && a.length) return a; }
  // A keyed object of records ({id: {...}}) counts as a list too.
  const vals = Object.values(j);
  if (depth > 0 && vals.length && vals.every(isObj)) return vals as any[];
  return null;
}

export async function loadRows(src: Source, uid = ''): Promise<Rec[]> {
  const j = await api<any>(src.path);
  let rows: any[] = [];
  if (typeof src.pick === 'function') rows = src.pick(j) ?? [];
  else if (typeof src.pick === 'string') rows = src.pick.split('.').reduce((o: any, k) => (o ? o[k] : undefined), j) ?? [];
  else rows = firstArray(j) ?? [];
  if (isObj(rows)) rows = Object.values(rows);
  rows = (Array.isArray(rows) ? rows : []).filter(isObj);
  if (src.filter) rows = rows.filter(src.filter);
  if (src.mine) rows = rows.filter((r) => String(r[src.mine as string] ?? '') === uid);
  const d = (r: Rec) => String(pick(r, src.date ?? DATE) ?? '');
  return rows.sort((a, b) => d(b).localeCompare(d(a)));
}

export function pick(r: Rec, keys: string[]): any {
  for (const k of keys) { const v = r?.[k]; if (v !== undefined && v !== null && v !== '' && typeof v !== 'object') return v; }
  return undefined;
}
export function titleOf(r: Rec, src?: Source): string { return String(pick(r, [...(src?.title ?? []), ...TITLE]) ?? 'Record'); }
export function subOf(r: Rec, src?: Source): string {
  if (src?.sub) return src.sub.map((k) => fmt(k, r[k])).filter(Boolean).join(' · ');
  const t = titleOf(r, src);
  return [pick(r, REF), pick(r, PLACE), r.status ? label(String(r.status)) : '']
    .map((v) => (v === undefined || v === null ? '' : String(v))).filter((v) => v && v !== t).join(' · ');
}
export function rightOf(r: Rec, src?: Source): { v: string; u?: string } | null {
  const a = pick(r, src?.amount ?? AMOUNT);
  if (a !== undefined && !isNaN(Number(a)) && Number(a) !== 0) return { v: num(Number(a)), u: 'AED' };
  const d = pick(r, src?.date ?? DATE);
  if (d) return { v: dmy(String(d)) };
  return null;
}
export function matches(r: Rec, q: string): boolean {
  if (!q) return true;
  const s = q.toLowerCase();
  return Object.values(r).some((v) => (typeof v === 'string' || typeof v === 'number') && String(v).toLowerCase().includes(s));
}

/** Fields of one record, as label → text, for the detail screen. Nested lists show as counts. */
export function fieldsOf(r: Rec): Array<{ k: string; v: string }> {
  const out: Array<{ k: string; v: string }> = [];
  for (const [k, v] of Object.entries(r)) {
    if (v === null || v === undefined || v === '' || /^(_|id$|password|pin|hash|token|sig|signature|photo|image|file|data:)/i.test(k)) continue;
    if (Array.isArray(v)) { if (v.length) out.push({ k: label(k), v: v.length + (v.length === 1 ? ' item' : ' items') }); continue; }
    if (typeof v === 'object') continue;
    const t = fmt(k, v); if (t && t.length < 600) out.push({ k: label(k), v: t });
  }
  return out;
}
export function arraysOf(r: Rec): Array<{ k: string; rows: Rec[] }> {
  return Object.entries(r).filter(([, v]) => Array.isArray(v) && v.length && isObj(v[0])).map(([k, v]) => ({ k: label(k), rows: v as Rec[] }));
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function dmy(s: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '');
  if (m) return m[3] + '/' + MON[Number(m[2]) - 1] + '/' + m[1];
  if (/^\d{10,13}$/.test(s)) { const d = new Date(Number(s) * (s.length === 10 ? 1000 : 1)); return d.getDate() + '/' + MON[d.getMonth()] + '/' + d.getFullYear(); }
  return s;
}
export const num = (n: number) => (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
export function fmt(k: string, v: any): string {
  if (v === true) return 'Yes'; if (v === false) return 'No';
  const s = String(v);
  if (/date|At$|expiry|due|from|to$/i.test(k) && /^\d{4}-\d{2}-\d{2}/.test(s)) return dmy(s);
  if (/amount|total|rent|balance|price|value|net/i.test(k) && s !== '' && !isNaN(Number(s))) return 'AED ' + num(Number(s));
  if (/^status$/i.test(k)) return label(s);
  return s;
}
/** camelCase / snake_case → "Sentence case". */
export function label(k: string): string {
  const s = k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
