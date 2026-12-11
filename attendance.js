
/* ShiftPay Attendance + Timesheet — compatible with app.js */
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
  let editingDate = selectedDate;

  const monthKey = date => date.slice(0, 7);

  function money(value, code) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: code || 'MYR'
      }).format(Number(value));
    } catch {
      return `${code || 'MYR'} ${Number(value).toFixed(2)}`;
    }
  }

  function timeMinutes(value) {
    if (!value || !String(value).includes(':')) return 0;
    const [h,m] = String(value).split(':').map(Number);
    return h * 60 + m;
  }

  function duration(start, end) {
    let mins = timeMinutes(end) - timeMinutes(start);
    if (mins < 0) mins += 1440;
    return Math.max(0, mins);
  }

  function getData(date) {
    const old = attendance[date] || {};

    // Support both the new and older Attendance field names.
    return {
      start: old.start || old.startTime || old.clockIn || '08:00',
      end: old.end || old.endTime || old.clockOut || '17:00',
      breakMinutes: old.breakMinutes !== undefined
        ? Number(old.breakMinutes)
        : old.breakHours !== undefined
          ? Number(old.breakHours) * 60
          : old.break !== undefined
            ? Number(old.break)
            : 60,
      status: old.status || 'Work',
      note: old.note || ''
    };
  }

  function statusIsOff(status) {
    const value = String(status || '')
      .trim()
      .toLowerCase()
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ');

    return [
      'off', 'day off', 'off day',
      'leave', 'cuti', 'mc', 'medical leave', 'rest', 'rest day',
      'hari rehat', 'absent', 'tidak hadir', 'holiday', 'public holiday', 'cuti umum'
    ].includes(value);
  }

  function getCalculatorRecord(date) {
    return records.find(r =>
      r && r.date === date && !r.attendanceManaged
    );
  }

  function getManagedRecord(date) {
    return records.find(r =>
      r && r.date === date && r.attendanceManaged === true
    );
  }

  function lastValue(key, fallback = '') {
    return localStorage.getItem(key) || fallback;
  }

  function calculateDay(date, data) {
    const isOff = statusIsOff(data.status);

    // An off/leave day must never accrue working or overtime hours.
    const totalMinutes = isOff ? 0 : duration(data.start, data.end);
    const breakMinutes = Math.max(0, Number(data.breakMinutes) || 0);
    const paidMinutes = Math.max(0, totalMinutes - breakMinutes);
    const hours = paidMinutes / 60;

    // Prefer a saved Calculator record, then an Attendance-managed record.
    const calculatorRecord = getCalculatorRecord(date);
    const managedRecord = getManagedRecord(date);
    const savedRecord = calculatorRecord || managedRecord;

    const rateValue =
      calculatorRecord?.hourlyRate ??
      managedRecord?.hourlyRate ??
      lastValue('shiftpay_last_hourly_rate', '');

    let rate = rateValue === '' || rateValue === null
      ? null
      : Number(rateValue);

    const regularValue =
      calculatorRecord?.regularHours ??
      managedRecord?.regularHours ??
      lastValue('shiftpay_last_regular_hours', '8');

    const regularHours = Math.max(0, Number(regularValue) || 8);
    const isSunday = new Date(`${date}T12:00:00`).getDay() === 0;

    const multiplierValue =
      calculatorRecord?.otMultiplier ??
      managedRecord?.otMultiplier ??
      lastValue('shiftpay_last_ot_multiplier', '');

    const multiplier = multiplierValue === ''
      ? (isSunday ? 2 : 1.5)
      : Number(multiplierValue);

    const currency =
      calculatorRecord?.currency ||
      managedRecord?.currency ||
      lastValue('shiftpay_last_currency', 'MYR');

    const overtimeHours = isOff
      ? 0
      : isSunday
        ? hours
        : Math.max(0, hours - regularHours);

    const normalHours = Math.max(0, hours - overtimeHours);

    // Recover a missing historical hourly rate from the saved pay and hours.
    if (rate === null || !Number.isFinite(rate) || rate <= 0) {
      const savedTotal = Number(savedRecord?.total ?? savedRecord?.totalPay);
      const savedRegular = Math.max(0, Number(savedRecord?.regular ?? normalHours) || 0);
      const savedOT = Math.max(0, Number(savedRecord?.ot ?? overtimeHours) || 0);
      const savedMultiplier = Math.max(1, Number(savedRecord?.otMultiplier ?? multiplier) || multiplier);
      const rateBasis = savedRegular + (savedOT * savedMultiplier);

      if (Number.isFinite(savedTotal) && savedTotal >= 0 && rateBasis > 0) {
        rate = savedTotal / rateBasis;
      }
    }

    if (isOff) {
      return {
        hours: 0,
        overtimeHours: 0,
        normalHours: 0,
        rate: Number.isFinite(rate) && rate > 0 ? rate : null,
        regularPay: 0,
        overtimePay: 0,
        totalPay: 0,
        currency,
        multiplier,
        regularHours
      };
    }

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

  function saveAttendanceData(date, data) {
    attendance[date] = { start:data.start || '08:00', end:data.end || '17:00', breakMinutes:Math.max(0,Number(data.breakMinutes)||0), status:data.status || 'Work', note:String(data.note||'').trim(), updatedAt:new Date().toISOString() };
    write(AKEY, attendance);
  }

  function syncSalary(date, data) {
    const result = calculateDay(date, data);
    const index = records.findIndex(r =>
      r && r.date === date && r.attendanceManaged === true
    );

    // Use the same field names as app.js.
    const managedRecord = {
      id: `attendance-${date}`,
      date,
      hours: Number(result.hours.toFixed(2)),
      regular: Number(result.normalHours.toFixed(2)),
      ot: Number(result.overtimeHours.toFixed(2)),
      regularPay: result.regularPay,
      otPay: result.overtimePay,
      total: result.totalPay,
      hourlyRate: result.rate,
      regularHours: result.regularHours,
      otMultiplier: result.multiplier,
      currency: result.currency,
      startTime: data.start,
      endTime: data.end,
      breakMinutes: data.breakMinutes,
      breakHours: data.breakMinutes / 60,
      note: data.note || '',
      status: data.status || 'Work',
      attendanceManaged: true,
      savedAt: new Date().toISOString()
    };

    if (index >= 0) records[index] = managedRecord;
    else records.push(managedRecord);

    write(RKEY, records);
    window.dispatchEvent(new Event('shiftpay-records-updated'));

    return result;
  }

  function renderCalendar() {
    records = read(RKEY, []);
    if (!Array.isArray(records)) records = [];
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

    grid.replaceChildren();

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
      const dayType = String(item?.status || '').trim();
      if (dayType === 'Work') el.classList.add('status-work');
      if (dayType === 'Leave' || dayType === 'Cuti') el.classList.add('status-leave');
      if (dayType === 'MC') el.classList.add('status-mc');

      el.textContent = String(day);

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
    const data = getData(date);

    $('spSelectedDate').textContent =
      new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });

    $('spStart').value = data.start;
    $('spEnd').value = data.end;
    $('spBreak').value = String(Number((data.breakMinutes / 60).toFixed(2)));
    $('spStatus').value = statusIsOff(data.status)
      ? 'Off'
      : data.status === 'Leave' || data.status === 'Cuti'
        ? 'Leave'
        : data.status === 'Holiday'
          ? 'Holiday'
          : 'Work';

    $('spNote').value = data.note;
    updatePreview();
  }

  function updatePreview() {
    if (!$('spStart')) return;

    const date = editingDate || selectedDate;
    const data = {
      start: $('spStart').value,
      end: $('spEnd').value,
      breakMinutes: Math.max(0, Number($('spBreak').value) || 0) * 60,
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
      breakMinutes: Math.max(0, Number($('spBreak').value) || 0) * 60,
      status: $('spStatus').value,
      note: $('spNote').value.trim()
    };

    if (!statusIsOff(data.status) && (!data.start || !data.end)) {
      alert('Please enter clock-in and clock-out time.');
      return;
    }

    saveAttendanceData(date, data);
    syncSalary(date, data);

    renderCalendar();
    updatePreview();
    renderTimesheet();

    alert('Attendance saved successfully.');
  }

  function clearEditor() {
    const date = editingDate || selectedDate;
    if (!confirm(`Delete Attendance for ${date}?`)) return;

    delete attendance[date];
    write(AKEY, attendance);

    // Only delete the Attendance-generated record.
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

    records = read(RKEY, []);
    if (!Array.isArray(records)) records = [];

    const month = monthInput.value || monthKey(today());
    body.replaceChildren();

    const dates = Object.keys(attendance)
      .filter(date => monthKey(date) === month)
      .sort();

    const totals = {};
    let days = 0;
    let totalHours = 0;
    let totalOT = 0;

    dates.forEach(date => {
      const data = getData(date);
      const result = calculateDay(date, data);

      if (!statusIsOff(data.status)) days++;

      totalHours += result.hours;
      totalOT += result.overtimeHours;

      const code = result.currency || 'MYR';

      if (!totals[code]) {
        totals[code] = {
          regular: 0,
          overtime: 0,
          total: 0,
          missingRate: false
        };
      }

      if (result.totalPay === null) {
        totals[code].missingRate = true;
      } else {
        totals[code].regular += result.regularPay;
        totals[code].overtime += result.overtimePay;
        totals[code].total += result.totalPay;
      }

      const tr = document.createElement('tr');

      const values = [
        date,
        data.status || 'Work',
        statusIsOff(data.status) ? '—' : data.start,
        statusIsOff(data.status) ? '—' : data.end,
        `${result.hours.toFixed(2)} h`,
        `${result.overtimeHours.toFixed(2)} h`,
        result.rate === null ? '—' : money(result.rate, code),
        result.regularPay === null ? '—' : money(result.regularPay, code),
        result.overtimePay === null ? '—' : money(result.overtimePay, code),
        result.totalPay === null ? '—' : money(result.totalPay, code),
        data.note || ''
      ];

      values.forEach(value => {
        const td = document.createElement('td');
        td.textContent = value;
        tr.appendChild(td);
      });

      const actionCell = document.createElement('td');
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = 'Edit';
      edit.className = 'sp-small-btn';

      edit.addEventListener('click', () => {
        selectedDate = date;
        editingDate = date;
        renderCalendar();
        loadEditor(date);
        $('spAttendanceEditor').scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      });

      actionCell.appendChild(edit);
      tr.appendChild(actionCell);
      body.appendChild(tr);
    });

    $('spTotalDays').textContent = days;
    $('spTotalHours').textContent = `${totalHours.toFixed(2)} h`;
    $('spTotalOT').textContent = `${totalOT.toFixed(2)} h`;

    const salaryBox = $('spMonthSalary');
    salaryBox.replaceChildren();

    Object.entries(totals).forEach(([code, total]) => {
      const line = document.createElement('div');
      line.className = 'sp-salary-line';

      line.textContent = total.missingRate
        ? `${code}: Some daily salaries unavailable. Enter hourly rate in Calculator.`
        : `${code}: Regular ${money(total.regular, code)} | OT ${money(total.overtime, code)} | Total ${money(total.total, code)}`;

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
    const month = $('spTimesheetMonth')?.value || monthKey(today());

    const dates = Object.keys(attendance)
      .filter(date => monthKey(date) === month)
      .sort();

    const headers = [
      'Date','Status','Clock In','Clock Out','Paid Hours',
      'OT Hours','Hourly Rate','Regular Pay','OT Pay',
      'Daily Total','Currency','Note'
    ];

    const rows = dates.map(date => {
      const data = getData(date);
      const result = calculateDay(date, data);

      return [
        date,
        data.status,
        statusIsOff(data.status) ? '' : data.start,
        statusIsOff(data.status) ? '' : data.end,
        result.hours.toFixed(2),
        result.overtimeHours.toFixed(2),
        result.rate ?? '',
        result.regularPay ?? '',
        result.overtimePay ?? '',
        result.totalPay ?? '',
        result.currency,
        data.note
      ];
    });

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

    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function removeRecentRecords() {
    document.querySelectorAll('h1,h2,h3,h4').forEach(heading => {
      if (heading.closest('#spAttendancePanel')) return;
      const title = heading.textContent.trim().toLowerCase();
      if (title !== 'recent records' && title !== 'rekod terkini') return;

      // Never remove a shared wrapper that also contains the Attendance app.
      const attendancePanel = document.getElementById('spAttendancePanel');
      const candidates = [
        heading.closest('[data-section="recent-records"]'),
        heading.closest('#recentRecords'),
        heading.closest('.recent-records'),
        heading.closest('.dashboard-recent'),
        heading.closest('article'),
        heading.closest('.panel'),
        heading.closest('.card'),
        heading.parentElement
      ].filter(Boolean);

      const target = candidates.find(node =>
        node !== attendancePanel &&
        !(attendancePanel && node.contains(attendancePanel)) &&
        !node.querySelector('#historySection')
      );

      // If the heading shares a large wrapper with Attendance, remove only
      // the heading itself rather than risking the calendar/editor.
      if (target) target.remove();
      else heading.remove();
    });
  }

  function hideOldCalendar() {
    // Prevent the old Attendance calendar from appearing twice.
    document.querySelectorAll(
      '.lower[data-page="history"] h1, .lower[data-page="history"] h2, .lower[data-page="history"] h3'
    ).forEach(heading => {
      if (heading.closest('#spAttendancePanel')) return;

      if (heading.textContent.trim().toLowerCase().includes('attendance calendar')) {
        const oldPanel = heading.closest('article, section, .card');
        if (oldPanel) oldPanel.style.display = 'none';
      }
    });
  }

  function install() {
    const host = document.querySelector('#analytics[data-page="history"], .lower[data-page="history"]');
    if (!host || $('spAttendancePanel')) return;

    const panel = document.createElement('section');
    panel.id = 'spAttendancePanel';

    panel.innerHTML = `
      <style>
        #spAttendancePanel{color:inherit;margin:18px 0;font-size:14px;width:100%;max-width:100%;min-width:0;grid-column:1/-1}
        #analytics:has(#spAttendancePanel){grid-template-columns:minmax(0,1fr)!important}
        #spAttendancePanel *{box-sizing:border-box;min-width:0}
        #spAttendancePanel .sp-card{background:var(--card,#101d29);border:1px solid var(--border,rgba(255,255,255,.1));border-radius:16px;padding:16px;margin:14px 0;width:100%;min-width:0}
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
        #spAttendancePanel .sp-day.status-work:after,#spAttendancePanel .sp-day.status-leave:after,#spAttendancePanel .sp-day.status-mc:after{content:"";position:absolute;width:6px;height:6px;border-radius:50%;bottom:4px;left:calc(50% - 3px)}
        #spAttendancePanel .sp-day.status-work:after{background:#70d98a}
        #spAttendancePanel .sp-day.status-leave:after{background:#69aaff}
        #spAttendancePanel .sp-day.status-mc:after{background:#ff7777}
        #spAttendancePanel .sp-day.blank{visibility:hidden}
        #spAttendancePanel .sp-muted{font-size:12px;opacity:.72;margin:0 0 12px}
        #spAttendancePanel textarea{font:inherit;max-width:100%}
        #spAttendancePanel .sp-legend{display:flex;gap:14px;flex-wrap:wrap;margin-top:12px;font-size:11px;opacity:.85}
        #spAttendancePanel .sp-legend span{display:inline-flex;align-items:center;gap:6px}
        #spAttendancePanel .sp-legend i{width:8px;height:8px;border-radius:50%;display:inline-block}
        #spAttendancePanel .sp-legend .work{background:#70d98a}#spAttendancePanel .sp-legend .leave{background:#69aaff}#spAttendancePanel .sp-legend .mc{background:#ff7777}
        #spAttendancePanel .sp-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
        #spAttendancePanel .sp-stat{background:rgba(155,225,93,.08);border-radius:10px;padding:10px;min-width:0}
        #spAttendancePanel .sp-stat strong{display:block;font-size:16px;margin-top:5px;overflow-wrap:anywhere}
        #spAttendancePanel .sp-table-wrap{width:100%;max-width:100%;overflow-x:auto}
        #spAttendancePanel table{border-collapse:collapse;width:100%;min-width:1100px;font-size:12px}
        #spAttendancePanel th,#spAttendancePanel td{padding:9px;border-bottom:1px solid var(--border,rgba(255,255,255,.12));text-align:left;white-space:nowrap}
        #spAttendancePanel th{opacity:.75}
        #spAttendancePanel .sp-small-btn{background:#263b4d;color:white;border:0;border-radius:6px;padding:6px 9px}
        #spAttendancePanel .sp-salary-line{padding:8px 0;border-bottom:1px solid var(--border,rgba(255,255,255,.12));overflow-wrap:anywhere}
        @media(max-width:700px){
          #spAttendancePanel{margin:10px 0;font-size:13px}
          #spAttendancePanel .sp-card{padding:12px;border-radius:13px;margin:10px 0}
          #spAttendancePanel .sp-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
          #spAttendancePanel .sp-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
          #spAttendancePanel .sp-actions{gap:7px}
          #spAttendancePanel .sp-actions .sp-btn{flex:1 1 auto}
          #spAttendancePanel .sp-calendar{gap:3px}
          #spAttendancePanel .sp-day{min-height:38px;padding:5px 1px;font-size:12px}
          #spAttendancePanel .sp-weekday{font-size:10px}
          #spAttendancePanel .sp-table-wrap{overflow:visible}
          #spAttendancePanel table{display:block;min-width:0;width:100%}
          #spAttendancePanel thead{display:none}
          #spAttendancePanel tbody{display:grid;gap:9px;width:100%}
          #spAttendancePanel tbody tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 9px;padding:8px;border:1px solid var(--border,rgba(255,255,255,.14));border-radius:10px;background:rgba(155,225,93,.035)}
          #spAttendancePanel tbody td{display:flex;flex-direction:column;gap:3px;padding:7px 4px;white-space:normal;overflow-wrap:anywhere;border:0;font-size:11px}
          #spAttendancePanel tbody td:before{font-size:9px;letter-spacing:.35px;text-transform:uppercase;opacity:.62;font-weight:700}
          #spAttendancePanel tbody td:nth-child(1):before{content:"Date"}
          #spAttendancePanel tbody td:nth-child(2):before{content:"Status"}
          #spAttendancePanel tbody td:nth-child(3):before{content:"Clock in"}
          #spAttendancePanel tbody td:nth-child(4):before{content:"Clock out"}
          #spAttendancePanel tbody td:nth-child(5):before{content:"Paid hours"}
          #spAttendancePanel tbody td:nth-child(6):before{content:"OT hours"}
          #spAttendancePanel tbody td:nth-child(7):before{content:"Hourly rate"}
          #spAttendancePanel tbody td:nth-child(8):before{content:"Regular pay"}
          #spAttendancePanel tbody td:nth-child(9):before{content:"OT pay"}
          #spAttendancePanel tbody td:nth-child(10):before{content:"Daily total"}
          #spAttendancePanel tbody td:nth-child(11):before{content:"Note"}
          #spAttendancePanel tbody td:nth-child(12){grid-column:1/-1}
          #spAttendancePanel tbody td:nth-child(12):before{content:""}
          #spAttendancePanel tbody td[colspan]{grid-column:1/-1}
        }
        @media(max-width:380px){
          #spAttendancePanel .sp-grid{grid-template-columns:1fr}
          #spAttendancePanel .sp-stats{grid-template-columns:1fr 1fr}
          #spAttendancePanel .sp-card{padding:10px}
          #spAttendancePanel .sp-day{min-height:34px}
        }
      </style>

      <div class="sp-card">
        <h2>Attendance Calendar</h2>
        <div class="sp-actions">
          <button class="sp-btn alt" id="spPrevMonth">‹ Previous</button>
          <strong id="spMonthTitle" style="align-self:center"></strong>
          <button class="sp-btn alt" id="spNextMonth">Next ›</button>
        </div>
        <div class="sp-calendar" id="spCalendarGrid"></div>
        <div class="sp-legend"><span><i class="work"></i>Work</span><span><i class="leave"></i>Leave</span><span><i class="mc"></i>MC</span></div>
      </div>
      <section class="sp-card" id="spAttendanceEditor">
        <h2>Daily Attendance</h2><p id="spSelectedDate" class="sp-muted"></p>
        <div class="sp-grid">
          <div><label for="spStart">Clock In</label><input id="spStart" type="time" value="08:00"></div>
          <div><label for="spEnd">Clock Out</label><input id="spEnd" type="time" value="17:00"></div>
          <div><label for="spBreak">Unpaid Break (hours)</label><input id="spBreak" type="number" min="0" max="24" step="0.25" value="1"></div>
          <div><label for="spStatus">Attendance Status</label><select id="spStatus"><option value="Work">Present / Work</option><option value="Leave">Annual Leave</option><option value="MC">Medical Leave (MC)</option><option value="Off">Rest Day</option><option value="Holiday">Public Holiday</option><option value="Absent">Absent</option></select></div>
          <div style="grid-column:1/-1"><label for="spNote">Note</label><textarea id="spNote" rows="2" maxlength="500" placeholder="Optional note for this day" style="width:100%;box-sizing:border-box;background:var(--input,#0b1722);color:inherit;border:1px solid var(--border,rgba(255,255,255,.18));border-radius:9px;padding:10px"></textarea></div>
        </div>
        <div class="sp-stats" style="margin-top:14px"><div class="sp-stat"><small>Paid Hours</small><strong id="spPaidHours">0.00 h</strong></div><div class="sp-stat"><small>OT Hours</small><strong id="spOTHours">0.00 h</strong></div><div class="sp-stat"><small>Estimated Pay</small><strong id="spDailyPay">—</strong></div></div>
        <div class="sp-actions"><button class="sp-btn" id="spSaveAttendance" type="button">Save Attendance</button><button class="sp-btn alt" id="spClearAttendance" type="button">Delete Day Record</button></div>
      </section>
      <section class="sp-card">
        <div class="sp-actions" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Monthly Timesheet</h2><input id="spTimesheetMonth" type="month" style="max-width:170px"></div>
        <div class="sp-stats" style="margin:14px 0"><div class="sp-stat"><small>Days Present</small><strong id="spTotalDays">0</strong></div><div class="sp-stat"><small>Total Hours</small><strong id="spTotalHours">0.00 h</strong></div><div class="sp-stat"><small>OT Hours</small><strong id="spTotalOT">0.00 h</strong></div></div>
        <div id="spMonthSalary" class="sp-salary-line"></div>
        <div class="sp-table-wrap" style="margin-top:12px"><table><thead><tr><th>Date</th><th>Status</th><th>In</th><th>Out</th><th>Paid h</th><th>OT h</th><th>Rate</th><th>Regular Pay</th><th>OT Pay</th><th>Total</th><th>Note</th><th>Action</th></tr></thead><tbody id="spTimesheetBody"></tbody></table></div>
        <div class="sp-actions"><button class="sp-btn alt" id="spDownloadTimesheet" type="button">Export Monthly CSV</button></div>
      </section>
    `;

    host.prepend(panel);
    hideOldCalendar();


    $('spPrevMonth').addEventListener('click', () => {
      shownMonth.setMonth(shownMonth.getMonth() - 1);
      renderCalendar();
    });

    $('spNextMonth').addEventListener('click', () => {
      shownMonth.setMonth(shownMonth.getMonth() + 1);
      renderCalendar();
    });

    $('spSaveAttendance').addEventListener('click', saveEditor);
    $('spClearAttendance').addEventListener('click', clearEditor);
    $('spDownloadTimesheet').addEventListener('click', downloadTimesheet);
    $('spTimesheetMonth').value = monthKey(today());
    $('spTimesheetMonth').addEventListener('change', renderTimesheet);
    ['spStart','spEnd','spBreak','spStatus','spNote'].forEach(id => {
      $(id).addEventListener('input', updatePreview);
      $(id).addEventListener('change', updatePreview);
    });

    renderCalendar();
    loadEditor(selectedDate);
    renderTimesheet();
    removeRecentRecords();
    const recentObserver = new MutationObserver(removeRecentRecords);
    recentObserver.observe(document.body, { childList: true, subtree: true });
  }

  window.addEventListener('shiftpay-records-updated', () => {
    records = read(RKEY, []);
    if (!Array.isArray(records)) records = [];
    renderCalendar();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install);
  } else {
    install();
  }
})();
