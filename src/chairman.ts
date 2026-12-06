// Chairman mode (5 Dec 2026): a view-only story of five modules, Attendance, Property,
// Masaar Auto City, RFID and Recruitment, read live from the same routes the website uses.
// Each part loads on its own; a module the account can't see, or that fails, is left out.
import { api, SITE, todayYmd } from './api';
import type { User } from './session';
import { canModule } from './modules';

export type Att = { duty: number; p: number; a: number; l: number; week: Array<[string, number]>; status: Array<[string, number]>; sites: Array<[string, number, number, number, number]>; nsites: number };
export type Prop = { rooms: number; occ: number; free: number; active: number; clients: number; monthly: number; ending60: number; per: Array<[string, number, number]>; ending: Array<[string, string, string, number, number]> };
export type Mac = { zones: number; let: number; area: number; types: Array<[string, number, number, number]>; leases: Array<[string, string, string]> };
export type Rfid = { bought: number; tagged: number; onOrder: number; muni: number; client: number; today: number; sizes: Array<[string, number, number]>; streams: Array<[string, number]>; days: Array<[string, number]>; months: Array<[string, number]> };
export type Rec = { inProcess: number; vacancies: number; signed: number; new7: number; stages: Array<[string, number]>; openings: Array<[string, number, number, number]>; agencies: Array<[string, number]> };
export type Story = { at: Date; att?: Att; prop?: Prop; mac?: Mac; rfid?: Rfid; rec?: Rec };

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const arr = (x: any, ...keys: string[]): any[] => { if (Array.isArray(x)) return x; for (const k of keys) if (Array.isArray(x?.[k])) return x[k]; return []; };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const dm = (ymd: string) => { const [, m, d] = ymd.split('-').map(Number); return d + ' ' + MON[(m || 1) - 1]; };
const nice = (s: string) => String(s).replace(/^Corporate-/i, '').split(/(\s+|-)/).map((w) => (/^[A-Z&]{2,3}$/.test(w) || w === 'GSPD' ? w : w.toLowerCase().replace(/^\S/, (c) => c.toUpperCase()))).join('');

/** A view-only account: not owner or executive, and no module function above viewer. */
export function isViewOnly(u: User): boolean {
  if (u.isOwner || u.canExec) return false;
  const acc = (u.access ?? {}) as Record<string, { subs?: Record<string, string> }>;
  const levels = Object.values(acc).flatMap((m) => Object.values(m?.subs ?? {}));
  return levels.length > 0 && levels.every((l) => l === 'viewer' || l === 'none');
}

export function attendance(emps: any[], entries: any[], today: Date): Att {
  const work = emps.filter((e) => e.status === 'Working');
  const byId: Record<string, any> = {}; for (const e of emps) byId[e.id] = e;
  const t = todayYmd(today);
  const now = entries.filter((x) => x.date === t);
  const p = now.filter((x) => x.status === 'P').length, a = now.filter((x) => x.status === 'A').length;
  const week: Array<[string, number]> = [];
  for (let i = 6; i >= 0; i--) { const d = addDays(today, -i), k = todayYmd(d); week.push([DOW[d.getDay()] + ' ' + d.getDate(), entries.filter((x) => x.date === k && x.status === 'P').length]); }
  const st: Record<string, number> = {}; for (const e of emps) if (e.active !== false && e.status) st[e.status] = (st[e.status] || 0) + 1;
  const sites: Record<string, [string, number, number, number, number]> = {};
  for (const e of work) { const s = e.site || 'Other'; (sites[s] ??= [nice(s), 0, 0, 0, 0])[1]++; }
  for (const x of now) { const e = byId[x.empId]; if (!e || e.status !== 'Working') continue; const r = sites[e.site || 'Other']; if (!r) continue; r[4]++; if (x.status === 'P') r[2]++; else if (x.status === 'A') r[3]++; }
  const list = Object.values(sites).sort((x, y) => y[1] - x[1]);
  return { duty: work.length, p, a, l: now.length - p - a, week, status: Object.entries(st).sort((x, y) => y[1] - x[1]).slice(0, 7), sites: list.slice(0, 10), nsites: list.length };
}

export function property(props: any[], rooms: any[], cons: any[], clients: any[], today: Date): Prop {
  const real = props.filter((p) => !/dummy|test/i.test(p.name || ''));
  const ids = new Set(real.map((p) => p.id));
  const rs = rooms.filter((r) => ids.has(r.propertyId));
  const isOcc = (r: any) => /occup|let|rent/i.test(r.status || '');
  const t = todayYmd(today), t60 = todayYmd(addDays(today, 60));
  const active = cons.filter((c) => /active/i.test(c.status || '') && ids.has(c.propertyId) && (c.startDate || '') <= t && (c.endDate || '9') >= t);
  const name = (id: any) => (clients.find((k) => k.id === id) || {}).companyName || 'Tenant';
  const pname = (id: any) => (real.find((p) => p.id === id) || {}).name || '';
  const ending = active.filter((c) => c.endDate && c.endDate <= t60).sort((a, b) => (a.endDate < b.endDate ? -1 : 1));
  const per = real.map((p) => { const r = rs.filter((x) => x.propertyId === p.id); return [String(p.name).replace(/\s+/g, ' ').trim(), r.filter(isOcc).length, r.length] as [string, number, number]; }).filter((x) => x[2] > 0).sort((a, b) => b[2] - a[2]);
  const occ = rs.filter(isOcc).length;
  return { rooms: rs.length, occ, free: rs.length - occ, active: active.length, clients: new Set(active.map((c) => c.clientId)).size,
    monthly: active.reduce((s, c) => s + (+c.monthlyRate || 0), 0), ending60: ending.length, per,
    ending: ending.slice(0, 6).map((c) => [pname(c.propertyId), name(c.clientId), dm(c.endDate), +c.monthlyRate || 0, (c.rooms || []).length]) };
}

export function masaar(b: any): Mac {
  const z = arr(b, 'zones');
  const free = (x: any) => /avail|vacant|free/i.test(x.status || '');
  const by: Record<string, [string, number, number, number]> = {};
  for (const x of z) { const k = x.type || 'Other'; const r = (by[k] ??= [k, 0, 0, 0]); r[1]++; r[2] += +x.areaFt || 0; if (!free(x)) r[3]++; }
  const leases: Array<[string, string, string]> = arr(b, 'contracts').filter((c) => /active/i.test(c.status || '')).map((c) => [c.zone, c.tenant || 'Tenant', (c.startDate ? dm(c.startDate) : '') + (c.endDate ? ' to ' + dm(c.endDate) : '')]);
  for (const x of z) if (!free(x) && !leases.some((l) => l[0] === x.zone)) leases.push([x.zone, x.tenant || x.type, x.contractEnd ? 'to ' + dm(x.contractEnd) : 'Marked ' + x.status]);
  return { zones: z.length, let: z.filter((x) => !free(x)).length, area: z.reduce((s, x) => s + (+x.areaFt || 0), 0),
    types: Object.values(by).map(([t, n, a, l]) => [t.replace(/\s*\((.+)\)/, ', $1').replace(/^(.)(.*)$/, (m, c, r) => c + r.toLowerCase()), n, a, l] as [string, number, number, number]).sort((a, b) => b[1] - a[1]), leases };
}

const SIZE: Record<string, string> = { '1.1': '1.1 CBM bins', '4.5': '4.5 CBM bins', '8': '8 CBM C&D skips', '10': '10 CBM bins and skips' };
export function rfid(x: any, today: Date): Rfid {
  const tot = x?.totals ?? {}, sizes = x?.sizes ?? {}, days = x?.days ?? {};
  const n = (k: string) => Object.values((days[k] || {}).tags || {}).reduce((s: number, v: any) => s + (+v || 0), 0) as number;
  const d14: Array<[string, number]> = []; for (let i = 13; i >= 0; i--) { const d = addDays(today, -i); d14.push([String(d.getDate()), n(todayYmd(d))]); }
  const months: Record<string, number> = {}; for (const k of Object.keys(days).sort()) months[k.slice(0, 7)] = (months[k.slice(0, 7)] || 0) + n(k);
  const cur = todayYmd(today).slice(0, 7);
  return { bought: +tot.purchased || 0, tagged: +tot.tagged || 0, onOrder: +tot.on_order || 0, muni: +tot.muni || 0, client: +tot.client || 0, today: n(todayYmd(today)),
    sizes: Object.entries(sizes).map(([k, v]: [string, any]) => [SIZE[k] || k + ' CBM', +v.tagged || 0, +v.purchased || 0] as [string, number, number]).sort((a, b) => b[2] - a[2]),
    streams: ([['General waste', +tot.tagged_gw || 0], ['C&D skips', +tot.tagged_cd || 0], ['Non-compactable skips', +tot.tagged_ncw || 0]] as Array<[string, number]>).filter((s) => s[1] > 0),
    days: d14, months: Object.entries(months).slice(-3).map(([k, v]) => [MONTH[+k.slice(5, 7) - 1] + (k === cur ? ' so far' : ''), v]) };
}

const STAGES: Array<[string, string]> = [['docs_pending', 'Documents pending'], ['docs_submitted', 'Documents submitted'], ['processing', 'Processing'], ['offer_issued', 'Offer issued'], ['ecr_clearance', 'ECR clearance'], ['visa_issued', 'Visa issued'], ['travel', 'Travel booked']];
export function recruit(cands: any[], openings: any[], nowSec: number): Rec {
  const live = new Set(STAGES.map((s) => s[0]));
  const inp = cands.filter((c) => live.has(c.stage));
  const ag: Record<string, number> = {}; for (const c of inp) { const k = c.agency_name || 'Direct'; ag[k] = (ag[k] || 0) + 1; }
  const open = openings.filter((o) => /open/i.test(o.status || 'open'));
  return { inProcess: inp.length, vacancies: open.reduce((s, o) => s + (+o.vacancies || 0), 0), signed: cands.filter((c) => c.offer_signed_at).length,
    new7: cands.filter((c) => +c.created_at > nowSec - 7 * 86400).length,
    stages: STAGES.map(([k, l]) => [l, inp.filter((c) => c.stage === k).length] as [string, number]).filter((s) => s[1] > 0),
    openings: open.map((o) => { const t = o.title, mine = inp.filter((c) => c.opening_id === o.id); return [nice(t), +o.vacancies || 0, mine.length, mine.filter((c) => c.stage === 'visa_issued' || c.stage === 'travel').length] as [string, number, number, number]; }).sort((a, b) => b[1] - a[1]),
    agencies: Object.entries(ag).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => [nice(k), v]) };
}

async function site<T = any>(path: string): Promise<T> {
  const r = await fetch(SITE + path, { credentials: 'include', headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('Request failed (' + r.status + ')');
  return r.json();
}
const safe = async <T,>(f: () => Promise<T>): Promise<T | undefined> => { try { return await f(); } catch { return undefined; } };

export async function loadStory(u: User): Promise<Story> {
  if (process.env.EXPO_PUBLIC_DEMO === '1') return (await import('./chairmanDemo')).demoStory();
  const now = new Date(), t = todayYmd(now), from = todayYmd(addDays(now, -6));
  const can = (m: string) => canModule(u, m);
  const [att, prop, mac, rf, rec] = await Promise.all([
    can('attendance') ? safe(async () => { const [e, x] = await Promise.all([api('/employees'), api(`/entries?from=${from}&to=${t}`)]); return attendance(arr(e, 'data'), arr(x, 'data'), now); }) : undefined,
    can('property') ? safe(async () => { const [p, r, c, k] = await Promise.all(['/prop_properties', '/prop_rooms', '/prop_contracts', '/prop_clients'].map((x) => api(x))); return property(arr(p, 'data'), arr(r, 'data'), arr(c, 'data'), arr(k, 'data'), now); }) : undefined,
    can('masaar') ? safe(async () => masaar(await site('/masaar/api.php?action=bootstrap'))) : undefined,
    can('rfid') ? safe(async () => rfid(await api('/rfid/exec'), now)) : undefined,
    can('recruit') ? safe(async () => { const [c, o] = await Promise.all([api('/recruit/candidates'), api('/recruit/openings')]); return recruit(arr(c, 'candidates', 'data'), arr(o, 'openings', 'data'), Date.now() / 1000); }) : undefined,
  ]);
  return { at: now, att, prop, mac, rfid: rf, rec };
}

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
export function longDate(d: Date) { return DOW[d.getDay()].replace(/^(\w+)/, (m) => ({ Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' } as any)[m]) + ' ' + d.getDate() + ' ' + MONTH[d.getMonth()] + ' ' + d.getFullYear(); }
export function clock(d: Date) { const h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0'); return ((h + 11) % 12 + 1) + ':' + m + (h < 12 ? ' AM' : ' PM'); }
