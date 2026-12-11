
/* ShiftPay Attendance Calendar — read-only history view */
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
      'leave', 'cuti', 'unpaid leave', 'mc', 'mc unpaid', 'medical leave', 'sick leave',
      'rest', 'rest day', 'hari rehat', 'absent', 'tidak hadir', 'holiday', 'public holiday', 'cuti umum'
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
      const record = records.filter(r => r && r.date === date)
        .sort((a,b) => Number(new Date(a.savedAt || 0)) - Number(new Date(b.savedAt || 0))).at(-1);
      const rawStatus = record?.status || item?.status || '';
      const dayType = String(rawStatus).trim().toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' ');
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'sp-day';
      if (date === selectedDate) el.classList.add('selected');
      if (date === today()) el.classList.add('today');
      let statusLabel = '';
      if (['work','present','attendance','hadir','working'].includes(dayType)) {
        el.classList.add('status-work'); statusLabel = 'Work';
      } else if (dayType === 'paid leave') {
        el.classList.add('status-leave'); statusLabel = 'Paid Leave';
      } else if (['leave','cuti','unpaid leave'].includes(dayType)) {
        el.classList.add('status-absent'); statusLabel = 'Unpaid Leave';
      } else if (dayType === 'mc paid') {
        el.classList.add('status-mc-paid'); statusLabel = 'MC (Paid)';
      } else if (['mc','mc unpaid','medical leave','sick leave'].includes(dayType)) {
        el.classList.add('status-mc'); statusLabel = 'MC (Unpaid)';
      } else if (['absent','tidak hadir','no show'].includes(dayType)) {
        el.classList.add('status-absent'); statusLabel = 'Absent';
      } else if (['off','day off','off day','rest','rest day','hari rehat'].includes(dayType)) {
        el.classList.add('status-rest'); statusLabel = 'Rest Day';
      } else if (['holiday','public holiday','cuti umum','public holiday (paid)'].includes(dayType)) {
        el.classList.add('status-holiday'); statusLabel = 'Public Holiday';
      }
      if (statusLabel) el.title = `${date} · ${statusLabel}`;
      el.textContent = String(day);
      el.addEventListener('click', () => {
        selectedDate = date;
        renderCalendar();
        renderEditor();
      });

      grid.appendChild(el);
    }
  }

  function renderEditor() {
    if (!$('spAttendanceEditor')) return;
    const data = getData(selectedDate);
    $('spSelectedDate').textContent = new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
    $('spStatus').value = [
      'Work','Paid Leave','Unpaid Leave','MC Paid','MC Unpaid',
      'Absent','Rest Day','Public Holiday (Paid)'
    ].includes(data.status) ? data.status : 'Work';
    $('spStart').value = data.start || '08:00';
    $('spEnd').value = data.end || '17:00';
    $('spBreakHours').value = String(Math.max(0, Number(data.breakMinutes) || 0) / 60);
    $('spNote').value = data.note || '';
    updateAttendancePreview();
  }

  function updateAttendancePreview() {
    if (!$('spPreviewHours')) return;
    const data = {
      start: $('spStart').value || '08:00',
      end: $('spEnd').value || '17:00',
      breakMinutes: Math.max(0, Number($('spBreakHours').value) || 0) * 60,
      status: $('spStatus').value,
      note: $('spNote').value || ''
    };
    const result = calculateDay(selectedDate, data);
    $('spPreviewHours').textContent = Number(result.hours || 0).toFixed(2) + ' h';
    $('spPreviewPay').textContent = result.totalPay === null
      ? 'Set hourly rate in Calculator'
      : money(result.totalPay, result.currency);
  }

  function saveSelectedAttendance() {
    const data = {
      start: $('spStart').value,
      end: $('spEnd').value,
      breakMinutes: Math.round(Math.max(0, Number($('spBreakHours').value) || 0) * 60),
      status: $('spStatus').value,
      note: $('spNote').value.trim()
    };
    if (!statusIsOff(data.status) && (!data.start || !data.end)) {
      $('spAttendanceMessage').textContent = 'Enter both clock-in and clock-out times.';
      return;
    }
    if (!statusIsOff(data.status) && data.breakMinutes > duration(data.start, data.end)) {
      $('spAttendanceMessage').textContent = 'Unpaid break cannot exceed the total shift duration.';
      return;
    }
    try {
      saveAttendanceData(selectedDate, data);
      const result = syncSalary(selectedDate, data);
      $('spAttendanceMessage').textContent = 'Attendance and salary record saved.';
      renderCalendar();
      renderEditor();
      if (result.totalPay === null) {
        $('spAttendanceMessage').textContent = 'Attendance saved. Set your hourly rate in Calculator to calculate pay.';
      }
    } catch (error) {
      $('spAttendanceMessage').textContent = 'Unable to save attendance. Check device storage and try again.';
      console.error('ShiftPay attendance save:', error);
    }
  }

  function clearSelectedAttendance() {
    try {
      delete attendance[selectedDate];
      records = records.filter(record => !(record && record.date === selectedDate && record.attendanceManaged === true));
      write(AKEY, attendance);
      write(RKEY, records);
      window.dispatchEvent(new Event('shiftpay-records-updated'));
      $('spAttendanceMessage').textContent = 'Attendance entry cleared.';
      renderCalendar();
      renderEditor();
    } catch (error) {
      $('spAttendanceMessage').textContent = 'Unable to clear this day.';
      console.error('ShiftPay attendance clear:', error);
    }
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
        #spAttendancePanel .sp-editor-grid>div{min-width:0}
        #spAttendancePanel .sp-editor-grid textarea{width:100%;background:var(--input,#0b1722);color:inherit;border:1px solid var(--border,rgba(255,255,255,.18));border-radius:9px;padding:10px;box-sizing:border-box;resize:vertical}
        #spAttendancePanel .sp-editor-grid .full{grid-column:1/-1}
        #spAttendancePanel .sp-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
        #spAttendancePanel .sp-btn{border:0;border-radius:9px;padding:10px 14px;background:#9be15d;color:#102018;font-weight:700}
        #spAttendancePanel .sp-btn.alt{background:#263b4d;color:white}
        #spAttendancePanel .sp-calendar{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin-top:12px}
        #spAttendancePanel .sp-weekday{text-align:center;font-size:11px;opacity:.7;padding:5px 0}
        #spAttendancePanel .sp-day{min-height:42px;border:1px solid var(--border,rgba(255,255,255,.1));border-radius:8px;background:transparent;color:inherit;position:relative}
        #spAttendancePanel .sp-day.selected{outline:2px solid #9be15d}
        #spAttendancePanel .sp-day.today{font-weight:800}
        #spAttendancePanel .sp-day[class*="status-"]:after{content:"";position:absolute;width:7px;height:7px;border-radius:50%;bottom:4px;left:calc(50% - 3.5px);box-shadow:0 0 0 2px rgba(0,0,0,.22)}
        #spAttendancePanel .sp-day.status-work:after{background:#70d98a}
        #spAttendancePanel .sp-day.status-leave:after{background:#69aaff}
        #spAttendancePanel .sp-day.status-mc:after{background:#ff7777}
        #spAttendancePanel .sp-day.status-mc-paid:after{background:#b58cff}
        #spAttendancePanel .sp-day.status-mc-paid{background:rgba(181,140,255,.10)}
        #spAttendancePanel .sp-day.status-absent:after{background:#ff9d4d}
        #spAttendancePanel .sp-day.status-rest:after{background:#b58cff}
        #spAttendancePanel .sp-day.status-holiday:after{background:#ffd45e}
        #spAttendancePanel .sp-day.status-work{background:rgba(112,217,138,.09)}
        #spAttendancePanel .sp-day.status-leave{background:rgba(105,170,255,.10)}
        #spAttendancePanel .sp-day.status-mc{background:rgba(255,119,119,.10)}
        #spAttendancePanel .sp-day.status-absent{background:rgba(255,157,77,.10)}
        #spAttendancePanel .sp-day.status-rest{background:rgba(181,140,255,.10)}
        #spAttendancePanel .sp-day.status-holiday{background:rgba(255,212,94,.10)}
        #spAttendancePanel .sp-day.blank{visibility:hidden}
        #spAttendancePanel .sp-muted{font-size:12px;opacity:.72;margin:0 0 12px}
        #spAttendancePanel textarea{font:inherit;max-width:100%}
        #spAttendancePanel .sp-legend{display:flex;gap:14px;flex-wrap:wrap;margin-top:12px;font-size:11px;opacity:.85}
        #spAttendancePanel .sp-legend span{display:inline-flex;align-items:center;gap:6px}
        #spAttendancePanel .sp-legend i{width:8px;height:8px;border-radius:50%;display:inline-block}
        #spAttendancePanel .sp-legend .work{background:#70d98a}#spAttendancePanel .sp-legend .leave{background:#69aaff}#spAttendancePanel .sp-legend .mc{background:#ff7777}
        #spAttendancePanel .sp-legend .mcp{background:#b58cff}#spAttendancePanel .sp-legend .absent{background:#ff9d4d}#spAttendancePanel .sp-legend .rest{background:#b58cff}#spAttendancePanel .sp-legend .holiday{background:#ffd45e}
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
        <div class="sp-legend"><span><i class="work"></i>Work / Hadir</span><span><i class="leave"></i>Paid leave</span><span><i class="absent"></i>Unpaid leave / absent</span><span><i class="mc"></i>MC unpaid</span><span><i class="mcp"></i>MC paid</span><span><i class="rest"></i>Rest day</span><span><i class="holiday"></i>Public holiday</span></div>
      </div>

      <div class="sp-card" id="spAttendanceEditor">
        <h2>Daily Attendance Entry</h2>
        <p class="sp-muted">Selected date: <strong id="spSelectedDate"></strong>. Save work hours, leave or rest-day status to your shared salary records.</p>
        <div class="sp-grid sp-editor-grid">
          <div><label for="spStatus">Attendance status</label><select id="spStatus"><option value="Work">Work / Hadir</option><option value="Paid Leave">Paid Leave</option><option value="Unpaid Leave">Unpaid Leave</option><option value="MC Paid">MC (Paid)</option><option value="MC Unpaid">MC (Unpaid)</option><option value="Absent">Absent</option><option value="Rest Day">Rest Day</option><option value="Public Holiday (Paid)">Public Holiday (Paid)</option></select></div>
          <div><label for="spBreakHours">Unpaid break (hours)</label><input id="spBreakHours" type="number" min="0" max="24" step="0.25" value="1"></div>
          <div><label for="spStart">Clock in</label><input id="spStart" type="time" value="08:00"></div>
          <div><label for="spEnd">Clock out</label><input id="spEnd" type="time" value="17:00"></div>
          <div class="full"><label for="spNote">Work note (optional)</label><textarea id="spNote" rows="2" maxlength="500" placeholder="Add a note for this day"></textarea></div>
        </div>
        <div class="sp-stats" style="margin-top:12px">
          <div class="sp-stat"><span>Paid hours</span><strong id="spPreviewHours">0.00 h</strong></div>
          <div class="sp-stat"><span>Estimated pay</span><strong id="spPreviewPay">—</strong></div>
        </div>
        <div class="sp-actions"><button class="sp-btn" id="spSaveAttendance" type="button">Save Attendance</button><button class="sp-btn alt" id="spClearAttendance" type="button">Clear Day</button></div>
        <p class="sp-muted" id="spAttendanceMessage" role="status" aria-live="polite"></p>
      </div>

    `;

    host.prepend(panel);
    hideOldCalendar();


    $('spPrevMonth').addEventListener('click', () => {
      shownMonth.setMonth(shownMonth.getMonth() - 1);
      renderCalendar();
      renderEditor();
    });

    $('spNextMonth').addEventListener('click', () => {
      shownMonth.setMonth(shownMonth.getMonth() + 1);
      renderCalendar();
      renderEditor();
    });


    $('spSaveAttendance').addEventListener('click', saveSelectedAttendance);
    $('spClearAttendance').addEventListener('click', clearSelectedAttendance);
    ['spStatus','spStart','spEnd','spBreakHours'].forEach(id => {
      $(id).addEventListener('input', updateAttendancePreview);
      $(id).addEventListener('change', updateAttendancePreview);
    });
    renderCalendar();
    renderEditor();

    removeRecentRecords();
    const recentObserver = new MutationObserver(removeRecentRecords);
    recentObserver.observe(document.body, { childList: true, subtree: true });
  }

  window.addEventListener('shiftpay-records-updated', () => {
    records = read(RKEY, []);
    if (!Array.isArray(records)) records = [];
    renderCalendar();
    renderEditor();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install);
  } else {
    install();
  }
})();
