// Chairman story figures: run with `npx tsx tests/chairman.test.ts`.
const assert = require('assert').strict;
declare const process: { exit(code: number): void };
import { attendance, property, masaar, rfid, recruit, isViewOnly } from '../src/chairman';

const today = new Date(2026, 11, 5, 12, 35);
const emps = [
  { id: 'a', status: 'Working', site: 'PROSCAPE', active: true }, { id: 'b', status: 'Working', site: 'PROSCAPE', active: true },
  { id: 'c', status: 'Working', site: 'GSPD', active: true }, { id: 'd', status: 'Annual Leave', site: 'Annual Leave', active: true },
];
const entries = [{ empId: 'a', date: '2026-12-05', status: 'P' }, { empId: 'b', date: '2026-12-05', status: 'A' }, { empId: 'a', date: '2026-12-04', status: 'P' }];
const A = attendance(emps, entries, today);
assert.equal(A.duty, 3); assert.equal(A.p, 1); assert.equal(A.a, 1); assert.equal(A.l, 0);
assert.deepEqual(A.week[6], ['Sat 5', 1]); assert.deepEqual(A.week[5], ['Fri 4', 1]);
assert.deepEqual(A.sites[0], ['Proscape', 2, 1, 1, 2]); assert.deepEqual(A.sites[1], ['GSPD', 1, 0, 0, 0]);

const P = property(
  [{ id: 1, name: 'Camp 01' }, { id: 9, name: 'Dummy Contract' }],
  [{ id: 1, propertyId: 1, status: 'occupied' }, { id: 2, propertyId: 1, status: 'available' }, { id: 3, propertyId: 9, status: 'occupied' }],
  [{ propertyId: 1, clientId: 5, status: 'active', startDate: '2026-01-01', endDate: '2026-12-20', monthlyRate: 5000, rooms: [{ roomId: 1 }] },
   { propertyId: 1, clientId: 6, status: 'expired', startDate: '2025-01-01', endDate: '2025-12-31', monthlyRate: 900 }],
  [{ id: 5, companyName: 'Water in Motion' }], today);
assert.equal(P.rooms, 2); assert.equal(P.occ, 1); assert.equal(P.free, 1); assert.equal(P.monthly, 5000); assert.equal(P.ending60, 1);
assert.deepEqual(P.ending[0], ['Camp 01', 'Water in Motion', '20 Dec', 5000, 1]);

const M = masaar({ zones: [{ zone: 'S1', type: 'Showroom', areaFt: 100, status: 'occupied' }, { zone: 'S2', type: 'Showroom', areaFt: 50, status: 'vacant' }, { zone: 'P1', type: 'Open Shed (Interior)', areaFt: 10, status: 'vacant' }], contracts: [] });
assert.equal(M.zones, 3); assert.equal(M.let, 1); assert.equal(M.area, 160);
assert.deepEqual(M.types[0], ['Showroom', 2, 150, 1]); assert.equal(M.types[1][0], 'Open shed, interior');

const R = rfid({ totals: { purchased: 10, tagged: 8, on_order: 2, tagged_gw: 8 }, sizes: { '4.5': { tagged: 8, purchased: 10 } }, days: { '2026-12-05': { tags: { '4.5': 3 } }, '2026-11-30': { tags: { '4.5': 5 } } } }, today);
assert.equal(R.today, 3); assert.deepEqual(R.sizes[0], ['4.5 CBM bins', 8, 10]); assert.deepEqual(R.months, [['November', 5], ['December so far', 3]]);

const now = Date.UTC(2026, 11, 5) / 1000;
const C = recruit([{ stage: 'visa_issued', opening_id: 1, agency_name: 'X', created_at: now - 100 }, { stage: 'rejected', opening_id: 1 }, { stage: 'processing', opening_id: 1, offer_signed_at: 1, created_at: now - 30 * 86400 }],
  [{ id: 1, title: 'ROAD CLEANER', vacancies: 48, status: 'open' }], now);
assert.equal(C.inProcess, 2); assert.equal(C.vacancies, 48); assert.equal(C.new7, 1); assert.equal(C.signed, 1);
assert.deepEqual(C.openings[0], ['Road Cleaner', 48, 2, 1]);

assert.equal(isViewOnly({ id: 'x', access: { attendance: { subs: { mark: 'viewer', reports: 'none' } } } }), true);
assert.equal(isViewOnly({ id: 'x', access: { attendance: { subs: { mark: 'admin' } } } }), false);
assert.equal(isViewOnly({ id: 'x', isOwner: true, access: {} }), false);
assert.equal(isViewOnly({ id: 'x', access: {} }), false);
console.log('chairman ok');
