/* ShiftPay one-year work-record retention */
'use strict';
(() => {
  const RECORDS_KEY = 'shiftpay_records';
  const ATTENDANCE_KEY = 'shiftpay_attendance';
  const NOTICE_KEY = 'shiftpay_retention_notice_v1';
  const DAY = 86400000;

  const parseDate = value => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return null;
    const d = new Date(value + 'T00:00:00');
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const expiryFor = date => {
    const d = parseDate(date);
    if (!d) return null;
    const expiry = new Date(d);
    expiry.setFullYear(expiry.getFullYear() + 1);
    return expiry;
  };
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch (_) { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (_) { return false; }
  };
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let records = read(RECORDS_KEY, []);
  let attendance = read(ATTENDANCE_KEY, {});
  if (!Array.isArray(records)) records = [];
  if (!attendance || typeof attendance !== 'object' || Array.isArray(attendance)) attendance = {};

  const dates = new Set([
    ...records.map(record => record && record.date).filter(Boolean),
    ...Object.keys(attendance)
  ]);
  const expiredDates = new Set();
  const upcoming = [];

  dates.forEach(date => {
    const expiry = expiryFor(date);
    if (!expiry) return; // Keep undated legacy records rather than guessing.
    const daysLeft = Math.ceil((expiry.getTime() - today.getTime()) / DAY);
    if (daysLeft <= 0) expiredDates.add(date);
    else if (daysLeft <= 30) upcoming.push({ date, expiry, daysLeft });
  });

  let deletedCount = 0;
  if (expiredDates.size) {
    const keptRecords = records.filter(record => {
      const remove = record && expiredDates.has(record.date);
      if (remove) deletedCount++;
      return !remove;
    });
    const keptAttendance = { ...attendance };
    expiredDates.forEach(date => {
      if (Object.prototype.hasOwnProperty.call(keptAttendance, date)) {
        delete keptAttendance[date];
        deletedCount++;
      }
    });
    write(RECORDS_KEY, keptRecords);
    write(ATTENDANCE_KEY, keptAttendance);
    window.dispatchEvent(new Event('shiftpay-records-updated'));
  }

  const next = upcoming.sort((a, b) => a.daysLeft - b.daysLeft)[0] || null;
  let notice = null;
  if (deletedCount) {
    notice = { kind: 'deleted', count: deletedCount, key: 'deleted-' + today.toISOString().slice(0, 10) };
  } else if (next) {
    const tier = next.daysLeft <= 1 ? '1day' : next.daysLeft <= 7 ? '7days' : '30days';
    notice = {
      kind: 'warning', date: next.date, days: next.daysLeft,
      expiry: next.expiry.toISOString().slice(0, 10),
      key: 'warn-' + next.date + '-' + tier
    };
  }
  if (!notice) return;

  const previous = read(NOTICE_KEY, {});
  if (previous.key === notice.key) return;

  const show = () => {
    if (document.getElementById('sp-retention-notice')) return;
    const panel = document.createElement('section');
    panel.id = 'sp-retention-notice';
    panel.setAttribute('role', 'status');
    panel.setAttribute('aria-live', 'polite');
    panel.style.cssText = 'position:fixed;z-index:99999;left:14px;right:14px;bottom:calc(78px + env(safe-area-inset-bottom));max-width:560px;margin:auto;padding:16px 18px;border:1px solid #8aaa62;border-radius:16px;background:#101b12;color:#f0ffe8;box-shadow:0 14px 45px #0009;font:13px/1.55 Inter,system-ui,sans-serif';
    const title = document.createElement('strong');
    title.style.cssText = 'display:block;font-size:14px;margin-bottom:5px;color:#c9ff91';
    const message = document.createElement('div');
    if (notice.kind === 'deleted') {
      title.textContent = 'ShiftPay record retention';
      message.textContent = notice.count + ' expired work/attendance record item(s) have been removed. Records are kept for one year from the work date.';
    } else {
      title.textContent = 'Your ShiftPay records will expire soon';
      message.textContent = 'Your record dated ' + notice.date + ' is scheduled for deletion in ' + notice.days + ' day(s), on ' + notice.expiry + '. Please export or save a copy before that date. ShiftPay keeps work and attendance records for one year from the work date.';
    }
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Got it';
    close.style.cssText = 'margin-top:11px;border:0;border-radius:9px;padding:9px 15px;background:#b7ff78;color:#10200a;font-weight:800';
    close.addEventListener('click', () => {
      write(NOTICE_KEY, { key: notice.key, shownAt: new Date().toISOString() });
      panel.remove();
    });
    panel.append(title, message, close);
    document.body.appendChild(panel);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show, { once: true });
  else show();
})();