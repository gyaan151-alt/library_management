import assert from 'node:assert/strict';
import { toWa91, extract10Digit, daysRemaining, isInAutoReminderWindow, computeRenewalSchedule, buildReceiptPayload, DAY_MS } from './src/securityUtils.js';

assert.equal(toWa91('9876543210'), '919876543210');
assert.equal(toWa91('09876543210'), '919876543210');
assert.equal(toWa91('919876543210'), '919876543210');
assert.equal(extract10Digit('919876543210'), '9876543210');

const now = new Date('2026-12-11T10:00:00Z').getTime();
assert.equal(isInAutoReminderWindow(now + 2 * DAY_MS, now), true);
assert.equal(isInAutoReminderWindow(now - 2 * DAY_MS, now), true);
assert.equal(isInAutoReminderWindow(now - 3 * DAY_MS, now), false);

const ren = computeRenewalSchedule(now, '2026-12-15', 1, now);
assert.equal(new Date(ren.joinTs).toISOString().slice(0, 10), '2026-12-15');
assert.equal(new Date(ren.expTs).toISOString().slice(0, 10), '2027-01-15');

const rec = buildReceiptPayload(
  { id: 101, sid: 'SRL-0001', name: 'Aman Verma', phone_91: '919876543210', email: 'aman@example.com', shift: 'Full-day 12 hours', seat: '4', fee: 1200, exp_ts: ren.expTs, paid: [{ d: now, amt: 1200, mode: 'UPI' }] },
  { name: 'SR Library', address: 'Vijay Nagar, Indore', mobile: '9244140220' },
  'gyaan151@gmail.com'
);
assert.equal(rec.from_email, 'gyaan151@gmail.com');
assert.ok(rec.message.includes('919876543210'));
assert.ok(rec.message.includes('Aman Verma'));
console.log('ALL_UNIT_TESTS_PASSED');
