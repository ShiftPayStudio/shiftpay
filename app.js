
/* ShiftPay — calculator, records, edit/delete, dashboard and annual cleanup. */
'use strict';

const $ = id => document.getElementById(id);
const STORAGE_KEY = 'shiftpay_records';
const CURRENCY = 'MYR';

let current = null;
let records = [];
let editingId = null;

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  records = Array.isArray(saved) ? saved : [];
} catch (_) {
  records = [];
}

function localDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function money(value, code = CURRENCY) {
  const amount = Number(value) || 0;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  } catch (_) {
    return `${code} ${amount.toFixed(2)}`;
  }
}

function timeMinutes(value) {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) return NaN;
  const [hours, minutes] = value.split(':').map(Number);
  if (hours > 23 || minutes > 59) return NaN;
  return hours * 60 + minutes;
}

function showZeroResults() {
  if ($('totalPay')) $('totalPay').textContent = money(0);
  if ($('hoursWorked')) $('hoursWorked').textContent = '0.00 h';
  if ($('regularPay')) $('regularPay').textContent = money(0);
  if ($('overtimeHours')) $('overtimeHours').textContent = '0.00 h';
  if ($('overtimePay')) $('overtimePay').textContent = money(0);
}

function calc(showErrors = false) {
  const start = timeMinutes($('startTime')?.value);
  const end = timeMinutes($('endTime')?.value);
  const rate = Number($('hourlyRate')?.value);
  const breakHours = Number($('breakHours')?.value || 0);
  const regularLimit = Number($('regularHours')?.value);
  const multiplier = Number($('otMultiplier')?.value);

  const invalid =
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !Number.isFinite(rate) ||
    !Number.isFinite(breakHours) ||
    !Number.isFinite(regularLimit) ||
    !Number.isFinite(multiplier) ||
    rate < 0 || breakHours < 0 ||
    regularLimit < 0 || multiplier < 1;

  if (invalid) {
    current = null;
    showZeroResults();
    if (showErrors) {
      alert('Sila semak waktu mula/tamat, kadar sejam, rehat, jam biasa dan pengganda OT.');
    }
    return null;
  }

  let minutes = end - start;
  if (minutes < 0) minutes += 24 * 60;
  minutes -= breakHours * 60;

  if (minutes < 0) {
    current = null;
    showZeroResults();
    if (showErrors) alert('Tempoh rehat tidak boleh melebihi tempoh syif.');
    return null;
  }

  const hours = minutes / 60;
  const regular = Math.min(hours, regularLimit);
  const ot = Math.max(0, hours - regularLimit);
  const regularPayAmount = regular * rate;
  const overtimePayAmount = ot * rate * multiplier;

  current = {
    hours,
    regular,
    ot,
    regularPay: regularPayAmount,
    otPay: overtimePayAmount,
    total: regularPayAmount + overtimePayAmount
  };

  if ($('totalPay')) $('totalPay').textContent = money(current.total);
  if ($('hoursWorked')) $('hoursWorked').textContent = `${hours.toFixed(2)} h`;
  if ($('regularPay')) $('regularPay').textContent = money(regularPayAmount);
  if ($('overtimeHours')) $('overtimeHours').textContent = `${ot.toFixed(2)} h`;
  if ($('overtimePay')) $('overtimePay').textContent = money(overtimePayAmount);

  return current;
}

/* ---------- Annual record cleanup ---------- */

function checkAnnualCleanup() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();

  const oldRecords = records.filter(record => {
    const recordYear = Number(String(record.date || '').slice(0, 4));
    return Number.isFinite(recordYear) && recordYear < year;
  });

  if (!oldRecords.length) return;

  if (month === 1 && day <= 9) {
    showExpiryNotice(oldRecords.length, year - 1);
    return;
  }

  if (month === 1 && day >= 10) {
    records = records.filter(record => {
      const recordYear = Number(String(record.date || '').slice(0, 4));
      return !Number.isFinite(recordYear) || recordYear >= year;
    });

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (_) {}

    alert(
      `Peringatan ShiftPay:\n\n` +
      `${oldRecords.length} rekod dari tahun sebelumnya telah dipadam secara automatik.`
    );
  }
}

function showExpiryNotice(count, previousYear) {
  if ($('expiryNotice')) return;

  const notice = document.createElement('section');
  notice.id = 'expiryNotice';
  notice.style.cssText = `
    margin:15px 0;padding:16px;border:1px solid #b98b35;
    border-radius:14px;background:#352b18;color:#fff;
    font-size:12px;line-height:1.6
  `;

  const title = document.createElement('strong');
  title.textContent = 'Annual Record Reminder';

  const message = document.createElement('p');
  message.textContent =
    `${count} rekod tahun ${previousYear} akan dipadam pada 10 Januari. ` +
    'Sila eksport rekod anda sebelum tarikh tersebut.';

  const exportButton = document.createElement('button');
  exportButton.type = 'button';
  exportButton.className = 'gold';
  exportButton.textContent = 'Export Records Now';
  exportButton.addEventListener('click', exportCSV);

  notice.append(title, message, exportButton);

  const main = $('dashboard');
  if (main) main.insertBefore(notice, main.firstChild);
}

/* ---------- Dashboard ---------- */

function renderDashboard() {
  const today = localDateString();
  const now = new Date();
  const startOfWeek = new Date(now);
  const weekday = startOfWeek.getDay();

  startOfWeek.setDate(startOfWeek.getDate() - weekday);
  startOfWeek.setHours(0, 0, 0, 0);

  const weekStart = localDateString(startOfWeek);
  const month = today.slice(0, 7);

  const todayRecords = records.filter(r => r.date === today);
  const weekRecords = records.filter(r =>
    r.date && r.date >= weekStart && r.date <= today
  );
  const monthRecords = records.filter(r =>
    r.date && r.date.startsWith(month)
  );

  const sumPay = list =>
    list.reduce((sum, r) => sum + Number(r.total || 0), 0);

  if ($('dashTodayPay')) {
    $('dashTodayPay').textContent = money(sumPay(todayRecords));
  }
  if ($('dashWeekPay')) {
    $('dashWeekPay').textContent = money(sumPay(weekRecords));
  }
  if ($('dashMonthPay')) {
    $('dashMonthPay').textContent = money(sumPay(monthRecords));
  }

  const recent = $('dashboardRecent');
  if (recent) {
    recent.replaceChildren();

    const sorted = records.slice().sort((a, b) =>
      String(b.date || '').localeCompare(String(a.date || ''))
    ).slice(0, 5);

    if (!sorted.length) {
      const item = document.createElement('div');
      item.className = 'record';

      const info = document.createElement('div');
      info.innerHTML = '<b>No saved records yet</b><small>Saved shifts will appear here</small>';

      item.appendChild(info);
      recent.appendChild(item);
    } else {
      sorted.forEach(record => {
        const item = document.createElement('div');
        item.className = 'record';

        const date = document.createElement('div');
        date.className = 'date';
        date.textContent = String(record.date || '-').slice(5);

        const info = document.createElement('div');
        const name = document.createElement('b');
        name.textContent = record.note && record.note.trim()
          ? record.note
          : 'Work shift';

        const detail = document.createElement('small');
        detail.textContent = `${record.date || '-'} · ${Number(record.hours || 0).toFixed(2)} hours`;

        info.append(name, detail);

        const pay = document.createElement('div');
        pay.className = 'pay';
        pay.textContent = money(record.total || 0, record.currency || CURRENCY);

        item.append(date, info, pay);
        recent.appendChild(item);
      });
    }
  }
}

/* ---------- History and monthly summary ---------- */

function render() {
  const body = $('historyBody');

  if (body) {
    body.replaceChildren();

    const sorted = records.slice().sort((a, b) =>
      String(b.date || '').localeCompare(String(a.date || ''))
    );

    if (!sorted.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.className = 'empty';
      td.colSpan = 5;
      td.textContent = 'No records yet';
      tr.appendChild(td);
      body.appendChild(tr);
    }

    sorted.forEach(record => {
      const tr = document.createElement('tr');

      const values = [
        record.date || '-',
        Number(record.hours || 0).toFixed(2),
        money(record.total || 0, record.currency || CURRENCY),
        record.note && String(record.note).trim()
          ? String(record.note)
          : '-'
      ];

      values.forEach((value, index) => {
        const td = document.createElement('td');
        td.textContent = value;
        if (index === 3) td.className = 'note-cell';
        tr.appendChild(td);
      });

      const actionCell = document.createElement('td');

      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'secondary';
      editButton.textContent = 'Edit';
      editButton.style.cssText = 'padding:6px 9px;margin-right:5px';
      editButton.addEventListener('click', () => openEdit(record.id));

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'danger';
      deleteButton.textContent = '×';
      deleteButton.setAttribute('aria-label', 'Delete record');
      deleteButton.addEventListener('click', () => {
        if (!confirm('Padam rekod ini?')) return;
        records = records.filter(item => item.id !== record.id);
        persist();
      });

      actionCell.append(editButton, deleteButton);
      tr.appendChild(actionCell);
      body.appendChild(tr);
    });
  }

  const month = localDateString().slice(0, 7);
  const monthly = records.filter(record =>
    record.date && record.date.startsWith(month)
  );

  const workDays = new Set(monthly.map(record => record.date));

  if ($('monthDays')) $('monthDays').textContent = String(workDays.size);

  if ($('monthHours')) {
    $('monthHours').textContent = monthly
      .reduce((sum, record) => sum + Number(record.hours || 0), 0)
      .toFixed(2) + ' h';
  }

  if ($('monthPay')) {
    $('monthPay').textContent = money(
      monthly.reduce((sum, record) => sum + Number(record.total || 0), 0)
    );
  }

  renderDashboard();
}

/* ---------- Edit record ---------- */

function createEditModal() {
  if ($('shiftpayEditModal')) return;

  const style = document.createElement('style');
  style.textContent = `
    #shiftpayEditModal{
      position:fixed;inset:0;z-index:9999;background:#000b;
      display:none;align-items:center;justify-content:center;padding:16px
    }
    #shiftpayEditModal .edit-box{
      width:100%;max-width:420px;background:#0b1d3a;
      border:1px solid #345578;border-radius:18px;padding:20px;
      color:#edf5ff;max-height:90vh;overflow:auto
    }
    #shiftpayEditModal label{display:block;font-size:11px;margin:12px 0 6px;color:#b9cce4}
    #shiftpayEditModal input,#shiftpayEditModal textarea{
      width:100%;padding:11px;border-radius:9px;
      border:1px solid #345578;background:#071831;color:white
    }
    #shiftpayEditModal .edit-actions{display:flex;gap:8px;margin-top:16px}
    #shiftpayEditModal button{flex:1}
  `;
  document.head.appendChild(style);

  const modal = document.createElement('div');
  modal.id = 'shiftpayEditModal';
  modal.innerHTML = `
    <div class="edit-box">
      <h2 style="margin:0 0 12px;font-size:18px">Edit Record</h2>
      <label for="editDate">Work date</label>
      <input id="editDate" type="date">
      <label for="editHours">Hours worked</label>
      <input id="editHours" type="number" min="0" step="0.01">
      <label for="editTotal">Total pay (MYR)</label>
      <input id="editTotal" type="number" min="0" step="0.01">
      <label for="editNote">Note</label>
      <textarea id="editNote" rows="3"></textarea>
      <div class="edit-actions">
        <button type="button" class="primary" id="editSave">Save Changes</button>
        <button type="button" class="secondary" id="editCancel">Cancel</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  $('editCancel').addEventListener('click', closeEdit);
  modal.addEventListener('click', event => {
    if (event.target === modal) closeEdit();
  });

  $('editSave').addEventListener('click', saveEdit);
}

function openEdit(id) {
  const record = records.find(item => item.id === id);
  if (!record) return;

  createEditModal();
  editingId = id;

  $('editDate').value = record.date || localDateString();
  $('editHours').value = Number(record.hours || 0);
  $('editTotal').value = Number(record.total || 0);
  $('editNote').value = record.note || '';

  $('shiftpayEditModal').style.display = 'flex';
}

function closeEdit() {
  const modal = $('shiftpayEditModal');
  if (modal) modal.style.display = 'none';
  editingId = null;
}

function saveEdit() {
  const record = records.find(item => item.id === editingId);
  if (!record) return;

  const date = $('editDate').value;
  const hours = Number($('editHours').value);
  const total = Number($('editTotal').value);
  const note = $('editNote').value.trim();

  if (!date || !Number.isFinite(hours) || hours < 0 ||
      !Number.isFinite(total) || total < 0) {
    alert('Sila semak tarikh, jam bekerja dan jumlah bayaran.');
    return;
  }

  const oldHours = Number(record.hours || 0);
  const oldRegular = Number(record.regular || 0);
  const oldOT = Number(record.ot || 0);
  const regularRatio = oldHours > 0 ? oldRegular / oldHours : 1;
  const newRegular = Math.min(hours, hours * regularRatio);
  const newOT = Math.max(0, hours - newRegular);
  const oldTotal = Number(record.total || 0);
  const regularPayRatio = oldTotal > 0
    ? Number(record.regularPay || 0) / oldTotal
    : 1;

  record.date = date;
  record.hours = hours;
  record.regular = newRegular;
  record.ot = newOT;
  record.total = total;
  record.regularPay = total * regularPayRatio;
  record.otPay = total - record.regularPay;
  record.note = note;

  closeEdit();
  persist();
  alert('Rekod berjaya dikemaskini.');
}

/* ---------- Save and delete ---------- */

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    render();
  } catch (_) {
    alert('Rekod tidak dapat disimpan. Semak ruang storan pelayar telefon.');
  }
}

function saveRecord() {
  const result = calc(true);
  if (!result) return;

  const date = $('workDate')?.value;
  if (!date) {
    alert('Sila pilih tarikh kerja.');
    return;
  }

  const note = $('note')?.value.trim() || '';

  records.push({
    id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 8),
    date,
    hours: result.hours,
    regular: result.regular,
    ot: result.ot,
    regularPay: result.regularPay,
    otPay: result.otPay,
    total: result.total,
    currency: CURRENCY,
    note
  });

  persist();

  if ($('note')) $('note').value = '';
  alert('Rekod berjaya disimpan.');
}

function resetForm() {
  if ($('startTime')) $('startTime').value = '08:00';
  if ($('endTime')) $('endTime').value = '17:00';
  if ($('breakHours')) $('breakHours').value = '0';
  if ($('regularHours')) $('regularHours').value = '8';
  if ($('otMultiplier')) $('otMultiplier').value = '1.5';
  if ($('hourlyRate')) $('hourlyRate').value = '';
  if ($('note')) $('note').value = '';
  calc(false);
}

/* ---------- Export CSV ---------- */

function exportCSV() {
  const rows = [
    [
      'Date', 'Hours', 'Regular hours', 'Overtime hours',
      'Regular pay', 'Overtime pay', 'Total pay', 'Currency', 'Note'
    ],
    ...records.map(record => [
      record.date || '',
      record.hours || 0,
      record.regular || 0,
      record.ot || 0,
      record.regularPay || 0,
      record.otPay || 0,
      record.total || 0,
      record.currency || CURRENCY,
      record.note || ''
    ])
  ];

  const csv = rows.map(row => row.map(value =>
    '"' + String(value ?? '').replace(/"/g, '""') + '"'
  ).join(',')).join('\r\n');

  const blob = new Blob(['\ufeff' + csv], {
    type: 'text/csv;charset=utf-8'
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'shiftpay-records.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Start app ---------- */

function init() {
  if ($('workDate') && !$('workDate').value) {
    $('workDate').value = localDateString();
  }

  $('calculate')?.addEventListener('click', () => calc(true));
  $('save')?.addEventListener('click', saveRecord);
  $('reset')?.addEventListener('click', resetForm);
  $('export')?.addEventListener('click', exportCSV);

  [
    'startTime', 'endTime', 'hourlyRate',
    'breakHours', 'regularHours', 'otMultiplier'
  ].forEach(id => {
    $(id)?.addEventListener('input', () => calc(false));
    $(id)?.addEventListener('change', () => calc(false));
  });

  $('workDate')?.addEventListener('change', () => calc(false));

  window.addEventListener('shiftpay-premium-state', () => calc(false));

  checkAnnualCleanup();
  calc(false);
  render();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
