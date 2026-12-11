import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source = fs.readFileSync('retention.js', 'utf8');

function simulate(today, records, attendance) {
  const values = new Map([
    ['shiftpay_records', JSON.stringify(records)],
    ['shiftpay_attendance', JSON.stringify(attendance)]
  ]);
  const fixed = new Date(today + 'T12:00:00.000Z').getTime();
  class FixedDate extends Date {
    constructor(...args) {
      if (args.length === 0) super(fixed);
      else super(...args);
    }
    static now() { return fixed; }
  }
  const context = {
    Date: FixedDate,
    Event: class Event { constructor(type) { this.type = type; } },
    localStorage: {
      getItem(key) { return values.has(key) ? values.get(key) : null; },
      setItem(key, value) { values.set(key, String(value)); }
    },
    window: { dispatchEvent() {} },
    document: { readyState: 'loading', addEventListener() {} },
    console
  };
  vm.runInNewContext(source, context, { filename: 'retention.js' });
  return {
    records: JSON.parse(values.get('shiftpay_records') || '[]'),
    attendance: JSON.parse(values.get('shiftpay_attendance') || '{}')
  };
}

const records = [
  { id: 'old', date: '2026-01-01', total: 100 },
  { id: 'keep', date: '2026-01-02', total: 200 }
];
const attendance = {
  '2026-01-01': { status: 'Work' },
  '2026-01-02': { status: 'Work' }
};

const throughJan10 = simulate('2027-01-10', records, attendance);
assert.equal(throughJan10.records.length, 2, '01/01/2026 record must remain through 10/01/2027');
assert.ok(throughJan10.attendance['2026-01-01'], '01/01/2026 attendance must remain through 10/01/2027');

const afterJan10 = simulate('2027-01-11', records, attendance);
assert.deepEqual(afterJan10.records.map(r => r.id), ['keep'], '01/01/2026 salary record must be deleted from 11/01/2027');
assert.equal(afterJan10.attendance['2026-01-01'], undefined, '01/01/2026 attendance must be deleted from 11/01/2027');
assert.ok(afterJan10.attendance['2026-01-02'], '01/02/2026 attendance must remain on 11/01/2027');

console.log('RETENTION TEST PASSED: records are retained through day 1 year + 10 days, then expired records are deleted.');
