/* ShiftPay Attendance + Monthly Timesheet */
'use strict';
(() => {
  const AKEY = 'shiftpay_attendance';
  const RKEY = 'shiftpay_records';
  const $ = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');

  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  };

  const read = (key, fallback) => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value ?? fallback;
    } catch {
      return fallback;
    }
  };

  const write = (key, value) =>
    localStorage.setItem(key, JSON.stringify(value));

  let attendance = read(AKEY, {});
  let records = read(RKEY, []);
  if (!attendance || typeof attendance !== 'object' || Array.isArray(attendance)) attendance = {};
  if (!Array.isArray(records)) records = [];

  let selectedDate = today();
  let shownMonth = new Date(`${today()}T12:00:00`);
  let editingDate = null;

  const getDate = date => {
    if (attendance[date]) return attendance[date];
    return {
      start: '08:00',
      end: '17:00',
      breakMinutes: 60,
      status: 'Work',
      note: ''
    };
  };

  const saveAttendance = (date, data) => {
    attendance[date] = data;
    write(AKEY, attendance);
  };

  const timeMinutes = value => {
    if (!value || !value.includes(':')) return 0;
    const [h, m] = value.split(':').map(Number);
    return h * 60 + m;
  };

  const duration = (start, end) => {
    let mins = timeMinutes(end) - timeMinutes(start);
    if (mins < 0) mins += 1440;
    return mins;
  };

  const money = (amount, currency) => {
    if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) return '—';
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: currency || 'MYR'
      }).format(Number(amount));
    } catch {
      return `${currency || ''} ${Number(amount).toFixed(2)}`;
    }
  };

  const sameDateRecord = date =>
    records.find(r => r && r.date === date && !r.attendanceManaged);

  const lastValue = (key, fallback = '') =>
    localStorage.getItem(key) || fallback;

  function calculateDay(date, data) {
    const totalMinutes = duration(data.start, data.end);
    const breakMinutes = Math.max(0, Number(data.breakMinutes) || 0);
    const paidMinutes = Math.max(0, totalMinutes - breakMinutes);
    const hours = paidMinutes / 60;

    const source = sameDateRecord(date);
    const rateValue = source?.hourlyRate ?? lastValue('shiftpay_last_hourly_rate', '');
    const rate = rateValue === '' ? null : Number(rateValue);

    const regularValue = source?.regularHours ?? lastValue('shiftpay_last_regular_hours', '8');
    const regularHours = Math.max(0, Number(regularValue) || 8);

    const isSunday = new Date(`${date}T12:00:00`).getDay() === 0;
    const multiplierValue = source?.otMultiplier ??
      lastValue('shiftpay_last_ot_multiplier', '');
    const multiplier = multiplierValue === ''
      ? (isSunday ? 2 : 1.5)
      : Number(multiplierValue);

    const currency = source?.currency || lastValue('shiftpay_last_currency', 'MYR');
    const overtimeHours = isSunday ? hours : Math.max(0, hours - regularHours);
    const normalHours = Math.max(0, hours - overtimeHours);

    if (rate === null || !Number.isFinite(rate) || rate <= 0) {
      return {
        hours, overtimeHours, normalHours, rate: null,
        regularPay: null, overtimePay: null, totalPay: null,
        currency, multiplier, regularHours
      };
    }

    const regularPay = normalHours * rate;
    const overtimePay = overtimeHours * rate * multiplier;

    return {
      hours, overtimeHours, normalHours, rate,
      regularPay, overtimePay,
      totalPay: regularPay + overtimePay,
      currency, multiplier, regularHours
    };
  }

  function syncSalary(date, data) {
    const result = calculateDay(date, data);
    const index = records.findIndex(r =>
      r && r.date === date && r.attendanceManaged === true
    );

    // If there is no hourly rate, keep attendance hours but do not invent salary.
    const record = {
      id: `attendance-${date}`,
      date,
      hours: Number(result.hours.toFixed(2)),
      hoursWorked: Number(result.hours.toFixed(2)),
      overtimeHours: Number(result.overtimeHours.toFixed(2)),
      hourlyRate: result.rate,
      regularHours: result.regularHours,
      otMultiplier: result.multiplier,
      regularPay: result.regularPay,
      overtimePay: result.overtimePay,
      pay: result.totalPay,
      totalPay: result.totalPay,
      currency: result.currency,
      note: data.note || '',
      attendanceManaged: true
    };

    if (index >= 0) records[index] = record;
    else records.push(record);

    write(RKEY, records);
    window.dispatchEvent(new Event('shiftpay-records-updated'));
    return result;
  }

  function monthKey(date) {
    return date.slice(0, 7);
  }

  function monthLabel(date) {
    return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric'
    });
  }

  function renderCalendar() {
    const year = shownMonth.getFullYear();
    const month = shownMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();

    const title = $('spMonthTitle');
    const grid = $('spCalendarGrid');
    if (!title || !grid) return;

    title.textContent = shownMonth.toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric'
    });

    grid.innerHTML = '';
    ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(day => {
      const el = document.createElement('div');
      el.className = 'sp-weekday';
      el.textContent = day;
      grid.appendChild(el);
    });

    for (let i = 0; i < firstDay; i++) {
      const blank = document.createElement('div');
      blank.className = 'sp-day blank';
      grid.appendChild(blank);
    }

    for (let day = 1; day <= days; day++) {
      const date = `${year}-${pad(month+1)}-${pad(day)}`;
      const item = attendance[date];
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'sp-day';
      if (date === selectedDate) el.classList.add('selected');
      if (date === today()) el.classList.add('today');
      if (item) el.classList.add('has-record');
      el.innerHTML = `<span>${day}</span>${item ? '<i></i>' : ''}`;
      el.addEventListener('click', () => {
        selectedDate = date;
        editingDate = date;
        renderCalendar();
        loadEditor(date);
      });
      grid.appendChild(el);
    }
  }

  function loadEditor(date) {
    const data = getDate(date);
    $('spSelectedDate').textContent = new Date(`${date}T12:00:00`)
      .toLocaleDateString(undefined, {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      });

    $('spStart').value = data.start || '08:00';
    $('spEnd').value = data.end || '17:00';
    $('spBreak').value = data.breakMinutes ?? 60;
    $('spStatus').value = data.status || 'Work';
    $('spNote').value = data.note || '';

    updatePreview();
  }

  function updatePreview() {
    const date = editingDate || selectedDate;
    const data = {
      start: $('spStart').value,
      end: $('spEnd').value,
      breakMinutes: Number($('spBreak').value) || 0,
      status: $('spStatus').value,
      note: $('spNote').value.trim()
    };

    const result = calculateDay(date, data);
    $('spPaidHours').textContent = `${result.hours.toFixed(2)} h`;
    $('spOTHours').textContent = `${result.overtimeHours.toFixed(2)} h`;
    $('spDailyPay').textContent = result.totalPay === null
      ? 'Set hourly rate in Calculator'
      : money(result.totalPay, result.currency);
  }

  function saveEditor() {
    const date = editingDate || selectedDate;
    const data = {
      start: $('spStart').value,
      end: $('spEnd').value,
      breakMinutes: Math.max(0, Number($('spBreak').value) || 0),
      status: $('spStatus').value,
      note: $('spNote').value.trim()
    };

    if (data.status === 'Work' && (!data.start || !data.end)) {
      alert('Please enter clock-in and clock-out time.');
      return;
    }

    saveAttendance(date, data);
    syncSalary(date, data);
    renderCalendar();
    renderTimesheet();
    updatePreview();
    alert('Attendance saved successfully.');
  }

  function clearEditor() {
    const date = editingDate || selectedDate;
    if (!confirm(`Delete Attendance for ${date}?`)) return;

    delete attendance[date];
    write(AKEY, attendance);

    records = records.filter(r =>
      !(r && r.date === date && r.attendanceManaged === true)
    );
    write(RKEY, records);
    window.dispatchEvent(new Event('shiftpay-records-updated'));

    loadEditor(date);
    renderCalendar();
    renderTimesheet();
  }

  function renderTimesheet() {
    const monthInput = $('spTimesheetMonth');
    const body = $('spTimesheetBody');
    if (!monthInput || !body) return;

    const month = monthInput.value || monthKey(today());
    body.innerHTML = '';

    const dates = Object.keys(attendance)
      .filter(date => monthKey(date) === month)
      .sort();

    const totals = {};
    let days = 0;
    let totalHours = 0;
    let totalOT = 0;

    dates.forEach(date => {
      const data = attendance[date];
      const result = calculateDay(date, data);

      if (data.status !== 'Off' && data.status !== 'Leave') days++;
      totalHours += result.hours;
      totalOT += result.overtimeHours;

      const currency = result.currency || 'MYR';
      if (!totals[currency]) {
        totals[currency] = { regular: 0, overtime: 0, total: 0, hasRate: true };
      }

      if (result.totalPay === null) {
        totals[currency].hasRate = false;
      } else {
        totals[currency].regular += result.regularPay;
        totals[currency].overtime += result.overtimePay;
        totals[currency].total += result.totalPay;
      }

      const tr = document.createElement('tr');
      const cells = [
        date,
        data.status || 'Work',
        data.start || '—',
        data.end || '—',
        `${result.hours.toFixed(2)} h`,
        `${result.overtimeHours.toFixed(2)} h`,
        result.rate === null ? '—' : money(result.rate, currency),
        result.regularPay === null ? '—' : money(result.regularPay, currency),
        result.overtimePay === null ? '—' : money(result.overtimePay, currency),
        result.totalPay === null ? '—' : money(result.totalPay, currency),
        data.note || ''
      ];

      cells.forEach(value => {
        const td = document.createElement('td');
        td.textContent = value;
        tr.appendChild(td);
      });

      const action = document.createElement('td');
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = 'Edit';
      edit.className = 'sp-small-btn';
      edit.addEventListener('click', () => {
        selectedDate = date;
        editingDate = date;
        renderCalendar();
        loadEditor(date);
        $('spAttendanceEditor').scrollIntoView({ behavior: 'smooth' });
      });
      action.appendChild(edit);
      tr.appendChild(action);
      body.appendChild(tr);
    });

    $('spTotalDays').textContent = days;
    $('spTotalHours').textContent = `${totalHours.toFixed(2)} h`;
    $('spTotalOT').textContent = `${totalOT.toFixed(2)} h`;

    const salaryBox = $('spMonthSalary');
    salaryBox.innerHTML = '';

    Object.entries(totals).forEach(([currency, total]) => {
      const line = document.createElement('div');
      line.className = 'sp-salary-line';
      line.textContent = total.hasRate
        ? `${currency}: Regular ${money(total.regular, currency)} | OT ${money(total.overtime, currency)} | Total ${money(total.total, currency)}`
        : `${currency}: Salary unavailable — enter hourly rate in Calculator.`;
      salaryBox.appendChild(line);
    });

    if (!dates.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 12;
      td.textContent = 'No attendance records for this month.';
      tr.appendChild(td);
      body.appendChild(tr);
    }
  }

  function downloadTimesheet() {
    const month = $('spTimesheetMonth').value || monthKey(today());
    const dates = Object.keys(attendance)
      .filter(date => monthKey(date) === month)
      .sort();

    const rows = dates.map(date => {
      const data = attendance[date];
      const r = calculateDay(date, data);
      return [
        date, data.status || 'Work', data.start || '', data.end || '',
        r.hours.toFixed(2), r.overtimeHours.toFixed(2),
        r.rate ?? '', r.regularPay ?? '', r.overtimePay ?? '',
        r.totalPay ?? '', r.currency, data.note || ''
      ];
    });

    const headers = [
      'Date','Status','Clock In','Clock Out','Paid Hours','OT Hours',
      'Hourly Rate','Regular Pay','OT Pay','Daily Total','Currency','Note'
    ];

    const csv = [headers, ...rows]
      .map(row => row.map(value =>
        `"${String(value ?? '').replace(/"/g, '""')}"`
      ).join(','))
      .join('\r\n');

    const blob = new Blob(['\ufeff' + csv], {
      type: 'text/csv;charset=utf-8;'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ShiftPay-Timesheet-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function install() {
    const host = document.querySelector('.lower[data-page="history"]');
    if (!host || $('spAttendancePanel')) return;

    const panel = document.createElement('section');
    panel.id = 'spAttendancePanel';
    panel.innerHTML = `
      <style>
        #spAttendancePanel{color:inherit;margin:18px 0;font-size:14px}
        #spAttendancePanel .sp-card{background:var(--card,#101d29);border:1px solid var(--border,rgba(255,255,255,.1));border-radius:16px;padding:16px;margin:14px 0}
        #spAttendancePanel button,#spAttendancePanel input,#spAttendancePanel select{font:inherit}
        #spAttendancePanel button{cursor:pointer}
        #spAttendancePanel input,#spAttendancePanel select{background:var(--input,#0b1722);color:inherit;border:1px solid var(--border,rgba(255,255,255,.18));border-radius:9px;padding:10px;max-width:100%;width:100%;box-sizing:border-box}
        #spAttendancePanel label{display:block;margin:10px 0 5px;font-size:12px;opacity:.8}
        #spAttendancePanel .sp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
        #spAttendancePanel .sp-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
        #spAttendancePanel .sp-btn{border:0;border-radius:9px;padding:10px 14px;background:#9be15d;color:#102018;font-weight:700}
        #spAttendancePanel .sp-btn.alt{background:#263b4d;color:white}
        #spAttendancePanel .sp-calendar{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin-top:12px}
        #spAttendancePanel .sp-weekday{text-align:center;font-size:11px;opacity:.7;padding:5px 0}
        #spAttendancePanel .sp-day{min-height:42px;border:1px solid var(--border,rgba(255,255,255,.1));border-radius:8px;background:transparent;color:inherit;position:relative}
        #spAttendancePanel .sp-day.selected{outline:2px solid #9be15d}
        #spAttendancePanel .sp-day.today{font-weight:800}
        #spAttendancePanel .sp-day.has-record:after{content:'';position:absolute;width:5px;height:5px;border-radius:50%;background:#9be15d;bottom:4px;left:calc(50% - 2px)}
        #spAttendancePanel .sp-day.blank{visibility:hidden}
        #spAttendancePanel .sp-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
        #spAttendancePanel .sp-stat{background:rgba(155,225,93,.08);border-radius:10px;padding:10px;min-width:0}
        #spAttendancePanel .sp-stat strong{display:block;font-size:16px;margin-top:5px;overflow-wrap:anywhere}
        #spAttendancePanel .sp-table-wrap{overflow-x:auto}
        #spAttendancePanel table{border-collapse:collapse;width:100%;min-width:1100px;font-size:12px}
        #spAttendancePanel th,#spAttendancePanel td{padding:9px;border-bottom:1px solid var(--border,rgba(255,255,255,.12));text-align:left;white-space:nowrap}
        #spAttendancePanel th{opacity:.75}
        #spAttendancePanel .sp-small-btn{background:#263b4d;color:white;border:0;border-radius:6px;padding:6px 9px}
        #spAttendancePanel .sp-salary-line{padding:8px 0;border-bottom:1px solid var(--border,rgba(255,255,255,.12));overflow-wrap:anywhere}
        @media(max-width:520px){#spAttendancePanel .sp-grid{grid-template-columns:1fr}#spAttendancePanel .sp-stats{grid-template-columns:1fr 1fr}}
      </style>

      <div class="sp-card">
        <h2>Attendance Calendar</h2>
        <div class="sp-actions">
          <button class="sp-btn alt" id="spPrevMonth">‹ Previous</button>
          <strong id="spMonthTitle" style="align-self:center"></strong>
          <button class="sp-btn alt" id="spNextMonth">Next ›</button>
        </div>
        <div class="sp-calendar" id="spCalendarGrid"></div>
      </div>

      <div class="sp-card" id="spAttendanceEditor">
        <h2>Daily Attendance</h2>
        <p id="spSelectedDate"></p>
        <div class="sp-grid">
          <div>
            <label for="spStart">CLOCK IN</label>
            <input id="spStart" type="time" value="08:00">
          </div>
          <div>
            <label for="spEnd">CLOCK OUT</label>
            <input id="spEnd" type="time" value="17:00">
          </div>
          <div>
            <label for="spBreak">UNPAID BREAK (MINUTES)</label>
            <input id="spBreak" type="number" min="0" step="1" value="60">
          </div>
          <div>
            <label for="spStatus">STATUS</label>
            <select id="spStatus">
              <option value="Work">Work</option>
              <option value="Off">Day Off</option>
              <option value="Leave">Leave</option>
              <option value="Holiday">Public Holiday</option>
            </select>
          </div>
          <div style="grid-column:1/-1">
            <label for="spNote">NOTE</label>
            <input id="spNote" type="text" placeholder="Optional note">
          </div>
        </div>

        <div class="sp-stats" style="margin-top:14px">
          <div class="sp-stat">Paid hours<strong id="spPaidHours">0 h</strong></div>
          <div class="sp-stat">Overtime<strong id="spOTHours">0 h</strong></div>
          <div class="sp-stat">Estimated pay<strong id="spDailyPay">—</strong></div>
        </div>
        <div class="sp-actions">
          <button class="sp-btn" id="spSave">Save Attendance</button>
          <button class="sp-btn alt" id="spClear">Delete Day</button>
        </div>
      </div>

      <div class="sp-card">
        <h2>Monthly Timesheet</h2>
        <label for="spTimesheetMonth">SELECT MONTH</label>
        <input id="spTimesheetMonth" type="month">
        <div class="sp-stats" style="margin:14px 0">
          <div class="sp-stat">Working days<strong id="spTotalDays">0</strong></div>
          <div class="sp-stat">Paid hours<strong id="spTotalHours">0 h</strong></div>
          <div class="sp-stat">OT hours<strong id="spTotalOT">0 h</strong></div>
        </div>
        <div id="spMonthSalary" style="margin:12px 0"></div>
        <div class="sp-table-wrap">
          <table>
            <thead><tr>
              <th>Date</th><th>Status</th><th>Clock In</th><th>Clock Out</th>
              <th>Paid Hours</th><th>OT Hours</th><th>Hourly Rate</th>
              <th>Regular Pay</th><th>OT Pay</th><th>Daily Total</th>
              <th>Note</th><th>Action</th>
            </tr></thead>
            <tbody id="spTimesheetBody"></tbody>
          </table>
        </div>
        <div class="sp-actions">
          <button class="sp-btn" id="spDownload">Download Timesheet CSV</button>
        </div>
      </div>
    `;

    host.prepend(panel);

    $('spTimesheetMonth').value = monthKey(today());

    $('spPrevMonth').addEventListener('click', () => {
      shownMonth.setMonth(shownMonth.getMonth() - 1);
      renderCalendar();
    });

    $('spNextMonth').addEventListener('click', () => {
      shownMonth.setMonth(shownMonth.getMonth() + 1);
      renderCalendar();
    });

    $('spSave').addEventListener('click', saveEditor);
    $('spClear').addEventListener('click', clearEditor);
    $('spDownload').addEventListener('click', downloadTimesheet);
    $('spTimesheetMonth').addEventListener('change', renderTimesheet);

    ['spStart','spEnd','spBreak','spStatus','spNote'].forEach(id => {
      $(id).addEventListener('input', updatePreview);
      $(id).addEventListener('change', updatePreview);
    });

    renderCalendar();
    loadEditor(selectedDate);
    renderTimesheet();
  }

  // Refresh the timesheet when Calculator saves or edits a salary record.
  window.addEventListener('shiftpay-records-updated', () => {
    records = read(RKEY, []);
    if (!Array.isArray(records)) records = [];
    renderTimesheet();
    updatePreview();
  });

  // Wait until the Attendance page exists in the document.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install);
  } else {
    install();
  }
})();
