// npx tsx tests/records.test.ts — the forgiving list parsers behind the Modules tab.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const assert = require('assert').strict;
declare const process: { exit(n: number): never };
import { canFn, canSub, MODS, modsFor } from '../src/modules';
import { fieldsOf, label, rightOf, subOf, titleOf } from '../src/records';

const api = (j: any) => { (globalThis as any).fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify(j) }); };
(async () => {
  const { loadRows } = await import('../src/records');
  api({ data: [{ id: 'a', name: 'Room 1', date: '2026-11-01' }, { id: 'b', name: 'Room 2', date: '2026-12-01' }], version: 3 });
  let r = await loadRows({ path: '/x' });
  assert.equal(r.length, 2); assert.equal(r[0].id, 'b', 'newest first');
  api({ data: { projects: [{ name: 'P1' }], lpo: [] } });
  r = await loadRows({ path: '/profitability', pick: (j: any) => j?.data?.projects ?? [] }); assert.equal(r[0].name, 'P1');
  api({ entries: [{ type: 'advance', amount: 5 }, { type: 'expense', amount: 7 }], payees: [{ name: 'X' }] });
  r = await loadRows({ path: '/pettycash/list', pick: 'entries', filter: (x) => x.type !== 'advance' }); assert.equal(r.length, 1);
  api({ data: { cards: { k1: { name: 'C1' }, k2: { name: 'C2' } } } });
  r = await loadRows({ path: '/ts/list' }); assert.equal(r.length, 2, 'keyed object of records');
  api({ data: [{ assignedTo: 'u1', title: 'T1' }, { assignedTo: 'u2', title: 'T2' }] });
  r = await loadRows({ path: '/gen_tasks', mine: 'assignedTo' }, 'u1'); assert.deepEqual(r.map((x) => x.title), ['T1']);

  const rec = { id: 'r1', tenantName: 'ACME', refNo: 'RC-1', site: 'Camp 2', status: 'in_progress', amount: '1250.5', date: '2026-12-03', password: 'x', lines: [{ a: 1 }] };
  assert.equal(titleOf(rec), 'ACME'); assert.equal(subOf(rec), 'RC-1 · Camp 2 · In progress');
  assert.deepEqual(rightOf(rec), { v: '1,250.5', u: 'AED' });
  const f = fieldsOf(rec); assert.ok(!f.some((x) => x.k === 'Password')); assert.ok(f.some((x) => x.k === 'Date' && x.v === '03/Dec/2026'));
  assert.equal(label('expiryDate'), 'Expiry date');

  // Access: same map as /api/me.
  const sup: any = { id: 'u', access: { attendance: { subs: { mark: 'editor', employees: 'viewer', holidays: 'none' } } } };
  assert.deepEqual(modsFor(sup).map((m) => m.key), ['attendance', 'signatures']);
  assert.equal(canSub(sup, 'attendance', 'holidays'), false);
  const attFns = MODS.find((m) => m.key === 'attendance')!.fns.filter((x) => canFn(sup, x)).map((x) => x.key);
  assert.deepEqual(attFns, ['mark', 'employees']);
  assert.equal(modsFor({ id: 'o', isOwner: true } as any).length, MODS.length);
  console.log('records ok ·', MODS.length, 'modules');
})().catch((e) => { console.error(e); process.exit(1); });
