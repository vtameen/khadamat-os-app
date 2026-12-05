import type { User } from './session';
import type { IconName } from './icons';
import type { Source } from './records';
// Colours from src/theme.ts, repeated here so this catalogue has no React Native import (tests run it in Node).
const C = { teal: '#0B6B63', amber: '#8A5300', red: '#B3261E', blue: '#0A5BC4', indigo: '#4B4FB8', orange: '#B35C00', grey: '#6C6C70' };

// Every Khadamat OS module in the app (Ameen, 4–5 Dec 2026: "the app is the Khadamat OS application
// itself"). Grouped by division like the web home. A module shows when the person can open it on
// the web; each function shows when they hold that sub-module (same access map as /api/me).
// Settings and setup stay on the web and open in the browser.

export type Native = 'attendance' | 'approvals' | 'camps' | 'scan';
export type Fn = {
  key: string; label: string; sub?: string;
  /** [module, sub-module] the person needs. Omitted = anyone who can open the module. */
  need?: [string, string];
  /** Extra rule, e.g. Executive users only. */
  only?: (u: User) => boolean;
  /** Opens one of the app's own work screens. */
  native?: Native;
  /** Otherwise: the live list it reads. */
  source?: Source;
  /** Setup work that stays on the web: opens this page of khadamatos.com in the browser. */
  web?: string;
};
export type Mod = {
  key: string; label: string; division: string; tag: string; icon: IconName; color: string;
  /** Key in /api/home-summary for the module's figure. */
  glimpse?: string;
  /** Who can open it. Default: access to the module key. */
  open?: (u: User) => boolean;
  main?: { label: string; fn: string };
  fns: Fn[];
  /** Shown on the module's home, e.g. why something still needs the web. */
  note?: string;
};

const acc = (u: User) => (u.access ?? {}) as Record<string, any>;
export function canModule(u: User, m: string): boolean { return !!u.isOwner || !!acc(u)[m] || (u.modules ?? []).includes(m); }
export function canSub(u: User, m: string, sub: string): boolean {
  if (u.isOwner) return true;
  const a = acc(u)[m]; if (!a) return false;
  const lvl = a.subs?.[sub]; return !!lvl && lvl !== 'none';
}
export const canOpenMod = (u: User, m: Mod) => (m.open ? m.open(u) : canModule(u, m.key));
export const canFn = (u: User, f: Fn) => (!f.only || f.only(u)) && (!f.need || canSub(u, f.need[0], f.need[1]));
export const modsFor = (u: User) => MODS.filter((m) => canOpenMod(u, m));

const att = (p: '' | 'alm_', mod: 'attendance' | 'almabar', web: string): Fn[] => [
  { key: 'mark', label: 'Mark attendance', sub: 'Everyone starts present; change only the exceptions', need: [mod, 'mark'], ...(mod === 'attendance' ? { native: 'attendance' as Native } : { web }) },
  { key: 'employees', label: 'Employees', sub: 'Search, profile, status', need: [mod, 'employees'], source: { path: '/' + p + 'employees', sub: ['empId', 'designation', 'site', 'status'] } },
  { key: 'transfers', label: 'Transfers', sub: 'Site and camp moves', need: [mod, 'transfers'], source: { path: '/' + p + 'transfers' } },
  { key: 'leaves', label: 'Leave', sub: 'Who is on leave and when', need: [mod, 'leaves'], source: { path: '/' + p + 'leaves' } },
  { key: 'sites', label: 'Sites', need: [mod, 'sites'], source: { path: '/' + p + 'sites' } },
  { key: 'holidays', label: 'Holidays', need: [mod, 'holidays'], source: { path: '/' + p + 'holidays' } },
  { key: 'reports', label: 'Reports', sub: 'Daily, monthly, absence', need: [mod, 'reports'], web },
];
const store = (path: string, extra: Partial<Source> = {}): Source => ({ path, ...extra });
const prof = (k: string): Source => ({ path: '/profitability', pick: (j: any) => (j?.data?.[k] ?? []) });
const ad = (t: string): Source => ({ path: '/ad_documents', filter: (r) => String(r.type ?? r.docType ?? '') === t });

export const DIVISIONS = ['HR and Manpower', 'Camps and Facilities', 'Property and Leasing', 'Waste and RFID', 'Finance and Purchasing', 'Work tools'];

export const MODS: Mod[] = [
  // ── HR and Manpower
  { key: 'attendance', label: 'Attendance', division: 'HR and Manpower', tag: 'ATT', icon: 'attendance', color: C.teal, glimpse: 'attendance',
    main: { label: 'Mark today', fn: 'mark' },
    fns: [...att('', 'attendance', '/attendance/'), { key: 'approvals', label: 'Transfer and leave approvals', sub: 'Waiting for a decision', need: ['attendance', 'approvals'], source: { path: '/mpa/inbox' } }] },
  { key: 'almabar', label: 'Al Mabar', division: 'HR and Manpower', tag: 'ALM', icon: 'attendance', color: C.orange, glimpse: 'almabar',
    main: { label: 'Mark today', fn: 'mark' }, fns: att('alm_', 'almabar', '/almabar/') },
  { key: 'recruit', label: 'Recruitment', division: 'HR and Manpower', tag: 'REC', icon: 'me', color: C.indigo,
    fns: [
      { key: 'candidates', label: 'Candidates', sub: 'Pipeline by stage', need: ['recruit', 'candidates'], source: store('/recruit/candidates', { sub: ['stage', 'position', 'agencyName', 'nationality'] }) },
      { key: 'pro', label: 'PRO desk', sub: 'Visas, medical, Emirates ID', need: ['recruit', 'pro'], source: store('/recruit/visas/inbox') },
      { key: 'dashboard', label: 'Dashboard', sub: 'Figures by stage', need: ['recruit', 'dashboard'], web: '/recruit/' },
      { key: 'openings', label: 'Openings', need: ['recruit', 'openings'], web: '/recruit/' },
    ] },
  { key: 'profitability', label: 'Manpower Division', division: 'HR and Manpower', tag: 'MPD', icon: 'list', color: C.indigo, glimpse: 'profitability',
    fns: [
      { key: 'projects', label: 'Projects', need: ['profitability', 'projects'], source: prof('projects') },
      { key: 'lpo', label: 'Client LPOs', need: ['profitability', 'lpo'], source: prof('lpo') },
      { key: 'timesheets', label: 'Timesheets', need: ['profitability', 'timesheets'], source: { path: '/ts/list', pick: (j: any) => j?.data?.cards ?? [] } },
      { key: 'invoices', label: 'Invoices', need: ['profitability', 'invoices'], source: prof('invoices') },
      { key: 'payroll', label: 'Payroll', need: ['profitability', 'payroll'], source: prof('payroll') },
      { key: 'costs', label: 'Costs', need: ['profitability', 'costs'], source: prof('costs') },
      { key: 'provisions', label: 'Provisions', need: ['profitability', 'provisions'], source: prof('provisions') },
      { key: 'dashboard', label: 'Revenue, profit and reconciliation', need: ['profitability', 'dashboard'], web: '/profitability/' },
    ] },
  { key: 'autodocs', label: 'AutoDocs', division: 'HR and Manpower', tag: 'DOC', icon: 'doc', color: C.grey, glimpse: 'autodocs',
    fns: [
      { key: 'offer', label: 'Offer letters', need: ['autodocs', 'offer'], source: ad('offer') },
      { key: 'increment', label: 'Salary increments', need: ['autodocs', 'increment'], source: ad('increment') },
      { key: 'restructure', label: 'Job restructuring', need: ['autodocs', 'restructure'], source: ad('restructure') },
      { key: 'contract', label: 'Rental contracts', need: ['autodocs', 'contract'], source: ad('contract') },
      { key: 'renewal', label: 'Rental renewals', need: ['autodocs', 'renewal'], source: ad('renewal') },
      { key: 'quotation', label: 'Quotations (PD)', need: ['autodocs', 'quotation'], source: ad('quotation') },
      { key: 'compose', label: 'Write a new document', sub: 'Composing with Claude wording', web: '/autodocs/' },
    ] },
  { key: 'payslips', label: 'Payslips', division: 'HR and Manpower', tag: 'PSL', icon: 'doc', color: C.grey, open: (u) => !!u.isOwner,
    fns: [
      { key: 'periods', label: 'Published months', source: store('/payslip/admin/periods') },
      { key: 'stats', label: 'Who opened', source: store('/payslip/admin/stats') },
      { key: 'publish', label: 'Publish a month', web: '/payslips/' },
    ] },
  { key: 'grievances', label: 'Grievances', division: 'HR and Manpower', tag: 'GRV', icon: 'warn', color: C.red, open: (u) => !!u.isOwner,
    note: 'Planned with the HR manager and Mujeeb (4 Dec). The worker app and the grievance records are not built on the server yet, so this module has no data.',
    fns: [] },
  // ── Camps and Facilities
  { key: 'campops', label: 'Camp Ops', division: 'Camps and Facilities', tag: 'OPS', icon: 'building', color: C.teal,
    fns: [
      { key: 'camps', label: 'Camps today', sub: 'Attendance, rounds, tickets per camp', native: 'camps', only: (u) => !!u.canExec },
      { key: 'tickets', label: 'Open tickets', need: ['campops', 'ops'], source: store('/campops/tickets?status=live', { title: ['title'], sub: ['no', 'campCode', 'category', 'status'] }) },
      { key: 'registers', label: 'Registers', sub: 'Gate passes, visitors, keys', need: ['campops', 'ops'], source: store('/campops/registers') },
      { key: 'settings', label: 'Settings and field accounts', need: ['campops', 'settings'], web: '/campops/' },
    ] },
  { key: 'cleaning', label: 'Cleaning Materials', division: 'Camps and Facilities', tag: 'CLN', icon: 'list', color: C.teal, glimpse: 'cleaning',
    fns: [{ key: 'items', label: 'Stock items', source: store('/clean_items') }, { key: 'txns', label: 'Use, deliveries and transfers', source: store('/clean_transactions') }] },
  { key: 'maintenance', label: 'Maintenance Materials', division: 'Camps and Facilities', tag: 'MNT', icon: 'list', color: C.orange, glimpse: 'maintenance',
    fns: [{ key: 'items', label: 'Stock items', source: store('/maint_items') }, { key: 'txns', label: 'Use, deliveries and transfers', source: store('/maint_transactions') }] },
  { key: 'handover', label: 'Handover and Damage', division: 'Camps and Facilities', tag: 'HND', icon: 'camera', color: C.amber, open: (u) => canModule(u, 'property'),
    fns: [{ key: 'list', label: 'Handovers and vacating', sub: 'With damage reports', source: store('/hv/list') }] },
  { key: 'sijil', label: 'Sijil', division: 'Camps and Facilities', tag: 'SJL', icon: 'doc', color: C.grey, glimpse: 'sijil',
    fns: [
      { key: 'expiring', label: 'Expiring in 60 days', need: ['sijil', 'records'], source: store('/sijil_records', { date: ['expiryDate'], filter: (r) => { const d = Date.parse(String(r.expiryDate ?? '')); return !isNaN(d) && d < Date.now() + 60 * 864e5; } }) },
      { key: 'records', label: 'All records', need: ['sijil', 'records'], source: store('/sijil_records', { date: ['expiryDate'] }) },
      { key: 'payments', label: 'Recurring payments', need: ['sijil', 'records'], source: store('/sijil_pay_accounts') },
      { key: 'types', label: 'Document types', need: ['sijil', 'types'], source: store('/sijil_types') },
    ] },
  // ── Property and Leasing
  { key: 'property', label: 'Property Manager', division: 'Property and Leasing', tag: 'PRP', icon: 'building', color: C.blue, glimpse: 'property',
    fns: [
      { key: 'contracts', label: 'Contracts', source: store('/prop_contracts') },
      { key: 'clients', label: 'Tenants', source: store('/prop_clients') },
      { key: 'rooms', label: 'Rooms', source: store('/prop_rooms') },
      { key: 'properties', label: 'Properties and camps', source: store('/prop_properties') },
    ] },
  { key: 'masaar', label: 'Masaar Auto City', division: 'Property and Leasing', tag: 'MSR', icon: 'building', color: C.grey,
    note: 'Masaar has its own sign-in on the web, so its data does not reach the app yet.',
    fns: [{ key: 'open', label: 'Open Masaar', web: '/masaar/' }] },
  { key: 'receipts', label: 'Receipts', division: 'Property and Leasing', tag: 'RCP', icon: 'doc', color: C.teal, glimpse: 'receipts',
    fns: [
      { key: 'vouchers', label: 'Receipts and vouchers', need: ['receipts', 'vouchers'], source: store('/receipts') },
      { key: 'quotations', label: 'Quotations', need: ['receipts', 'quotations'], source: store('/rcpt_quotations') },
      { key: 'cheques', label: 'Guarantee cheques', need: ['receipts', 'guarantee_cheques'], source: store('/rcpt_guarantee_cheques') },
      { key: 'pending', label: 'Pending', need: ['receipts', 'pending'], source: store('/rcpt_pending') },
    ] },
  { key: 'receivables', label: 'Receivables', division: 'Property and Leasing', tag: 'RCV', icon: 'doc', color: C.blue, glimpse: 'receivables',
    fns: [
      { key: 'statements', label: 'Statements by client', need: ['receivables', 'statements'], source: store('/rcv/soa/rows') },
      { key: 'followup', label: 'Follow-up', sub: 'Who to chase', need: ['receivables', 'statements'], source: store('/rcv/followup/rows') },
      { key: 'cd', label: 'C&D register', need: ['receivables', 'cd'], source: store('/rcv/cd/register') },
      { key: 'send', label: 'Send statements and bulk mail', need: ['receivables', 'statements'], web: '/receivables/' },
    ] },
  // ── Waste and RFID
  { key: 'waste', label: 'Site Visits', division: 'Waste and RFID', tag: 'WST', icon: 'pin', color: C.orange, glimpse: 'waste',
    fns: [
      { key: 'tasks', label: 'Tasks', need: ['waste', 'tasks'], source: store('/waste_tasks') },
      { key: 'sites', label: 'Sites', need: ['waste', 'tasks'], source: store('/waste_sites') },
      { key: 'dashboard', label: 'Dashboard', need: ['waste', 'dashboard'], web: '/waste/' },
    ] },
  { key: 'rfid', label: 'RFID', division: 'Waste and RFID', tag: 'RFD', icon: 'scan', color: C.indigo,
    fns: [
      { key: 'install', label: 'Contracts and bins', need: ['rfid', 'install'], source: store('/rfid/boot') },
      { key: 'exec', label: 'Progress', sub: 'Purchases against tagged', need: ['rfid', 'exec'], source: store('/rfid/exec') },
      { key: 'scan', label: 'Tag a bin', sub: 'Scanner', need: ['rfid', 'install'], native: 'scan' },
    ] },
  { key: 'contract_change', label: 'Contract Change', division: 'Waste and RFID', tag: 'CCR', icon: 'pen', color: C.blue,
    fns: [{ key: 'revisions', label: 'Contract revisions', need: ['contract_change', 'revisions'], source: store('/cc/boot') }, { key: 'settings', label: 'Price book', need: ['contract_change', 'settings'], web: '/contract-change/' }] },
  // ── Finance and Purchasing
  { key: 'payreq', label: 'Payment Requests', division: 'Finance and Purchasing', tag: 'PAY', icon: 'doc', color: C.indigo, glimpse: 'payreq',
    fns: [
      { key: 'sign', label: 'Waiting for me', sub: 'Open, then sign', native: 'approvals' },
      { key: 'manpower', label: 'Manpower', need: ['payreq', 'manpower'], source: store('/payreq/list', { filter: (r) => r.division === 'manpower', title: ['subject', 'to'], sub: ['reqNo', 'site', 'status'] }) },
      { key: 'waste', label: 'Waste Management', need: ['payreq', 'waste'], source: store('/payreq/list', { filter: (r) => r.division === 'waste', title: ['subject', 'to'], sub: ['reqNo', 'site', 'status'] }) },
      { key: 'property', label: 'Property', need: ['payreq', 'property'], source: store('/payreq/list', { filter: (r) => r.division === 'property', title: ['subject', 'to'], sub: ['reqNo', 'site', 'status'] }) },
      { key: 'new', label: 'New request', sub: 'Photo of the invoice', web: '/payreq/' },
    ] },
  { key: 'lpo', label: 'LPO', division: 'Finance and Purchasing', tag: 'LPO', icon: 'pen', color: C.blue,
    fns: [
      { key: 'sign', label: 'Waiting for me', native: 'approvals' },
      { key: 'register', label: 'All LPOs', need: ['lpo', 'register'], source: store('/lpo/list', { title: ['supplier'], sub: ['lpoNo', 'unitLabel', 'status', 'curName'], date: ['lpoDate', 'since'] }) },
      { key: 'settings', label: 'Signing chains', need: ['lpo', 'settings'], web: '/lpo/' },
    ] },
  { key: 'pettycash', label: 'Petty Cash', division: 'Finance and Purchasing', tag: 'PCS', icon: 'doc', color: C.amber, glimpse: 'pettycash',
    fns: [
      { key: 'register', label: 'Register', sub: 'Loads and spending', need: ['pettycash', 'register'], source: store('/pettycash/list', { pick: 'entries', filter: (r) => !['advance', 'invoice', 'return', 'reimburse'].includes(String(r.type)) }) },
      { key: 'advances', label: 'Paid to users and settlements', need: ['pettycash', 'advances'], source: store('/pettycash/list', { pick: 'entries', filter: (r) => ['advance', 'invoice', 'return', 'reimburse'].includes(String(r.type)) }) },
      { key: 'payees', label: 'Users list', need: ['pettycash', 'payees'], source: store('/pettycash/list', { pick: 'payees' }) },
    ] },
  { key: 'einv', label: 'e-Invoicing', division: 'Finance and Purchasing', tag: 'EIN', icon: 'doc', color: C.grey,
    fns: [{ key: 'register', label: 'Partners and submissions', need: ['einv', 'register'], source: store('/einv/list') }] },
  // ── Work tools
  { key: 'tasks', label: 'Tasks', division: 'Work tools', tag: 'TSK', icon: 'check', color: C.indigo, glimpse: 'tasks',
    fns: [
      { key: 'mine', label: 'My tasks', source: store('/gen_tasks', { mine: 'assignedTo', filter: (r) => r.status !== 'done', date: ['dueDate'] }) },
      { key: 'byme', label: 'Assigned by me', source: store('/gen_tasks', { mine: 'assignedBy', filter: (r) => r.status !== 'done', date: ['dueDate'] }) },
      { key: 'all', label: 'All tasks', source: store('/gen_tasks', { date: ['dueDate'] }) },
    ] },
  { key: 'signatures', label: 'Signatures', division: 'Work tools', tag: 'SIG', icon: 'pen', color: C.blue, open: () => true,
    fns: [{ key: 'sign', label: 'Waiting for my signature', native: 'approvals' }, { key: 'list', label: 'All signature requests', source: store('/sign/list') }] },
  { key: 'leads', label: 'Business Leads', division: 'Work tools', tag: 'BL', icon: 'transfer', color: C.teal,
    fns: [{ key: 'list', label: 'Leads', source: store('/leads/list') }] },
  { key: 'mail', label: 'Mail', division: 'Work tools', tag: 'MAIL', icon: 'bell', color: C.grey, open: (u) => !!u.isOwner,
    fns: [{ key: 'outbox', label: 'Outbox', sub: 'Mail sent by the modules', source: store('/mail/outbox') }, { key: 'bulk', label: 'Bulk sends', source: store('/mail/bulk/list') }] },
];
