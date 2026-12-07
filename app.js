
/* ShiftPay calculator — manual OT multiplier, MYR default, notes + history. */
'use strict';

const $ = id => document.getElementById(id);
const STORAGE_KEY = 'shiftpay_records';
const CURRENCY = 'MYR';

let current = null;
let records = [];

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

function render() {
  const body = $('historyBody');
  if (!body) return;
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
      record.note && String(record.note).trim() ? String(record.note) : '-'
    ];

    values.forEach((value, index) => {
      const td = document.createElement('td');
      td.textContent = value;
      if (index === 3) td.className = 'note-cell';
      tr.appendChild(td);
    });

    const actionCell = document.createElement('td');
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
    actionCell.appendChild(deleteButton);
    tr.appendChild(actionCell);
    body.appendChild(tr);
  });

  const month = localDateString().slice(0, 7);
  const monthly = records.filter(record =>
    record.date && record.date.startsWith(month)
  );

  if ($('monthDays')) $('monthDays').textContent = String(monthly.length);
  if ($('monthHours')) {
    $('monthHours').textContent = monthly
      .reduce((sum, record) => sum + Number(record.hours || 0), 0)
      .toFixed(2);
  }
  if ($('monthPay')) {
    $('monthPay').textContent = money(
      monthly.reduce((sum, record) => sum + Number(record.total || 0), 0)
    );
  }
}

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

function exportCSV() {
  const rows = [
    ['Date', 'Hours', 'Regular hours', 'Overtime hours', 'Regular pay', 'Overtime pay', 'Total pay', 'Currency', 'Note'],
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

  calc(false);
  render();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
