
/* ShiftPay Attendance Calendar & Monthly Goal */
'use strict';

(() => {
  const KEY = 'shiftpay_attendance';
  const RECORD_KEY = 'shiftpay_records';
  const GOAL_KEY = 'shiftpay_monthly_goal_v1';

  const $ = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');

  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  };

  const money = n => 'RM' + (Number(n) || 0).toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  let selectedDate = today();
  let viewDate = new Date();
  let attendance = {};

  try {
    attendance = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (!attendance || typeof attendance !== 'object' || Array.isArray(attendance)) {
      attendance = {};
    }
  } catch (_) {
    attendance = {};
  }

  function records() {
    try {
      const data = JSON.parse(localStorage.getItem(RECORD_KEY) || '[]');
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return [];
    }
  }

  function saveAttendance() {
    try {
      localStorage.setItem(KEY, JSON.stringify(attendance));
      return true;
    } catch (_) {
      alert('Tidak dapat menyimpan. Ruang storan telefon mungkin penuh.');
      return false;
    }
  }

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }

  function salaryRecord(date) {
    return records().find(r => r.date === date);
  }

  function statusFor(date) {
    if (attendance[date]?.status) return attendance[date].status;
    return salaryRecord(date) ? 'Hadir' : '';
  }

  function isHoliday(date) {
    return !!attendance[date]?.holiday;
  }

  /* HIDE UNWANTED HISTORY SECTIONS */
  function cleanOldSections() {
    const style = document.createElement('style');
    style.id = 'shiftpay-redesign-style';

    style.textContent = `
      #analytics,
      #historySection {
        display: none !important;
      }

      #monthlyCard {
        margin-top: 12px !important;
        padding: 11px 13px !important;
      }

      #monthlyCard .section-head {
        margin-bottom: 8px !important;
      }

      #monthlyCard .section-head h2 {
        font-size: 13px !important;
      }

      #monthlyCard .section-head p {
        font-size: 10px !important;
      }

      #monthlyCard .stats {
        display: grid !important;
        grid-template-columns: repeat(3, minmax(0,1fr)) !important;
        gap: 7px !important;
      }

      #monthlyCard .result {
        padding: 8px !important;
      }

      #monthlyCard .result strong {
        font-size: 13px !important;
        margin-top: 4px !important;
      }

      #monthlyCard .result small {
        font-size: 9px !important;
      }

      #monthlyCard .actions {
        margin-top: 8px !important;
      }

      #monthlyCard .actions button {
        padding: 8px 12px !important;
        font-size: 10px !important;
      }

      .sp-goal {
        background: linear-gradient(145deg,#102f58,#091a34) !important;
      }

      .sp-goal-head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 8px;
      }

      .sp-goal-head h2 {
        margin: 0 0 5px !important;
      }

      .sp-goal-head p {
        color: #9bb1cf;
        font-size: 11px;
        margin: 0;
      }

      .sp-goal-tag {
        color: #83d9ff;
        border: 1px solid #28577f;
        border-radius: 20px;
        padding: 6px 9px;
        font-size: 9px;
        white-space: nowrap;
      }

      .sp-goal-input {
        display: flex;
        align-items: end;
        gap: 8px;
        margin-top: 17px;
      }

      .sp-goal-input label {
        display: block;
        color: #a9bed8;
        font-size: 10px;
        font-weight: 700;
        margin-bottom: 6px;
      }

      .sp-goal-input input {
        width: 100%;
        min-width: 0;
        background: #071831;
        color: white;
        border: 1px solid #345578;
        border-radius: 10px;
        padding: 11px;
      }

      .sp-goal-input button {
        white-space: nowrap;
        padding: 11px 14px;
      }

      .sp-goal-progress {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 18px;
      }

      .sp-goal-progress strong {
        font-size: 23px;
        color: #65e0b7;
      }

      .sp-goal-progress span {
        font-size: 12px;
        color: #9ed6ff;
        font-weight: 800;
      }

      .sp-goal-track {
        height: 11px;
        background: #17365b;
        border-radius: 20px;
        overflow: hidden;
        margin: 10px 0;
      }

      .sp-goal-track span {
        display: block;
        height: 100%;
        width: 0;
        border-radius: 20px;
        background: linear-gradient(90deg,#1688ff,#25d7a0);
        transition: width .3s;
      }

      .sp-goal-foot {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        color: #9bb1cf;
        font-size: 10px;
      }

      #spAttendancePanel {
        grid-column: 1 / -1;
      }

      .sp-cal-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin: 12px 0;
      }

      .sp-cal-head b {
        text-transform: capitalize;
        font-size: 15px;
      }

      .sp-cal-head button {
        background: #102746;
        color: white;
        border: 1px solid #345578;
        border-radius: 9px;
        padding: 5px 17px;
        font-size: 22px;
      }

      .sp-cal-grid {
        display: grid;
        grid-template-columns: repeat(7,minmax(0,1fr));
        gap: 6px;
      }

      .sp-day-name {
        text-align: center;
        color: #9bb1cf;
        font-size: 10px;
        padding: 7px 0;
      }

      .sp-day {
        min-height: 47px;
        border: 1px solid #23456e;
        background: #071831;
        color: white;
        border-radius: 10px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        font-weight: 700;
      }

      .sp-day.empty {
        visibility: hidden;
      }

      .sp-day small {
        font-size: 8px;
      }

      .sp-day.present {
        background: #075a48;
        border-color: #20b88c;
      }

      .sp-day.leave {
        background: #54421c;
        border-color: #b98b35;
      }

      .sp-day.absent {
        background: #642d3a;
        border-color: #d45b70;
      }

      .sp-day.rest {
        background: #253c60;
        border-color: #5479a9;
      }

      .sp-day.holiday {
        background: #5a481b;
        border-color: #e3c04d;
        color: #ffe38a;
      }

      .sp-day.is-today {
        outline: 2px solid #1688ff;
        outline-offset: 1px;
      }

      .sp-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 9px 14px;
        margin-top: 15px;
        color: #c5d5e9;
        font-size: 10px;
      }

      .sp-report-mini {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        margin-top: 15px;
        padding: 9px 11px;
        border: 1px solid #28486c;
        border-radius: 12px;
        background: #081a33;
      }

      .sp-report-mini small {
        display: block;
        color: #9bb1cf;
        font-size: 9px;
        margin-top: 4px;
      }

      .sp-report-mini button {
        padding: 8px 12px;
        font-size: 10px;
      }

      .sp-back {
        margin-bottom: 12px;
        padding: 9px 13px;
      }

      #spEditDateTitle {
        font-size: 16px;
        margin: 3px 0 16px;
      }

      .sp-edit-fields {
        display: grid;
        grid-template-columns: repeat(2,minmax(0,1fr));
        gap: 12px;
      }

      .sp-edit-fields .full {
        grid-column: 1 / -1;
      }

      .sp-edit-fields select,
      .sp-edit-fields textarea,
      .sp-edit-fields input:not([type=checkbox]) {
        width: 100%;
        padding: 12px;
        border-radius: 10px;
        border: 1px solid #345578;
        background: #071831;
        color: white;
      }

      .sp-hours {
        grid-column: 1 / -1;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 9px;
      }

      .sp-hours > div {
        padding: 12px;
        border: 1px solid #23456e;
        border-radius: 11px;
        background: #081a33;
      }

      .sp-hours small {
        display: block;
        color: #9bb1cf;
        font-size: 9px;
        margin-bottom: 6px;
      }

      .sp-hours b {
        font-size: 18px;
        color: #75e2bd;
      }

      .sp-holiday {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        gap: 8px;
        color: #f3d77b;
        font-size: 11px;
      }

      .sp-holiday input {
        width: 17px;
        height: 17px;
        accent-color: #e4bc45;
      }

      @media(max-width:480px) {
        .sp-day {
          min-height: 42px;
          border-radius: 8px;
        }

        .sp-edit-fields {
          grid-template-columns: 1fr;
        }

        .sp-edit-fields .full,
        .sp-hours {
          grid-column: auto;
        }

        .sp-report-mini {
          align-items: flex-start;
        }

        .sp-goal-input {
          flex-wrap: wrap;
        }

        .sp-goal-input > div {
          flex: 1 1 100%;
        }

        .sp-goal-input button {
          width: 100%;
        }
      }
    `;

    document.head.appendChild(style);

    const analytics = $('analytics');
    if (analytics) analytics.style.display = 'none';

    const oldHistory = $('historySection');
    if (oldHistory) oldHistory.style.display = 'none';

    const oldCalendar = document.querySelector(
      '.lower[data-page="history"] > article:first-child'
    );

    if (oldCalendar) oldCalendar.style.display = 'none';
  }

  /* MONTHLY GOAL */
  function installGoal() {
    const lower = document.querySelector('.lower[data-page="history"]');
    if (!lower || $('spGoalPanel')) return;

    const panel = document.createElement('article');
    panel.className = 'panel sp-goal';
    panel.id = 'spGoalPanel';

    panel.innerHTML = `
      <div class="sp-goal-head">
        <div>
          <h2>◎ Monthly Goal</h2>
          <p>Set your monthly income target.</p>
        </div>
        <span class="sp-goal-tag">MONTHLY TARGET</span>
      </div>

      <div class="sp-goal-input">
        <div style="flex:1">
          <label for="spGoalAmount">TARGET INCOME (MYR)</label>
          <input id="spGoalAmount" type="number" min="0"
            step="0.01" placeholder="Example: 5000">
        </div>
        <button type="button" class="primary" id="spGoalSave">
          Save Goal
        </button>
      </div>

      <div class="sp-goal-progress">
        <strong id="spGoalEarned">RM0.00</strong>
        <span id="spGoalPercent">0%</span>
      </div>

      <div class="sp-goal-track">
        <span id="spGoalBar"></span>
      </div>

      <div class="sp-goal-foot">
        <span>Income earned this month</span>
        <b id="spGoalTarget">Target: RM0.00</b>
      </div>
    `;

    const recent = lower.querySelector('#dashboardRecent')?.closest('article');

    if (recent) {
      lower.insertBefore(panel, recent);
    } else {
      lower.insertBefore(panel, lower.firstChild);
    }

    $('spGoalSave').onclick = saveGoal;
    updateGoal();
  }

  function updateGoal() {
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${pad(now.getMonth()+1)}`;

    const earned = records()
      .filter(r => String(r.date || '').startsWith(monthKey))
      .reduce((sum, r) => sum + Number(r.total || 0), 0);

    let target = 0;

    try {
      target = Number(localStorage.getItem(GOAL_KEY) || 0);
    } catch (_) {}

    const percent = target > 0 ? earned / target * 100 : 0;
    const barPercent = Math.min(100, percent);

    if ($('spGoalAmount') &&
        document.activeElement !== $('spGoalAmount')) {
      $('spGoalAmount').value = target || '';
    }

    if ($('spGoalEarned')) {
      $('spGoalEarned').textContent = money(earned);
    }

    if ($('spGoalPercent')) {
      $('spGoalPercent').textContent =
        (target > 0 ? Math.round(percent) : 0) + '%';
    }

    if ($('spGoalBar')) {
      $('spGoalBar').style.width = barPercent + '%';
    }

    if ($('spGoalTarget')) {
      $('spGoalTarget').textContent = 'Target: ' + money(target);
    }
  }

  function saveGoal() {
    const target = Number($('spGoalAmount').value);

    if (!Number.isFinite(target) || target <= 0) {
      alert('Masukkan sasaran bulanan yang sah.');
      return;
    }

    localStorage.setItem(GOAL_KEY, String(target));
    updateGoal();
    alert('Monthly Goal berjaya disimpan.');
  }

  /* HOURS AND OVERTIME */
  function calculateTimes() {
    const start = $('spStart').value;
    const end = $('spEnd').value;
    const breakHours = Math.max(0, Number($('spBreak').value || 0));

    if (!start || !end) {
      $('spPaidHours').textContent = '0.00 jam';
      $('spOTHours').textContent = '0.00 jam';
      return { hours: 0, ot: 0 };
    }

    const toMinutes = value => {
      const [h, m] = value.split(':').map(Number);
      return h * 60 + m;
    };

    let minutes = toMinutes(end) - toMinutes(start);

    if (minutes < 0) minutes += 1440;

    minutes = Math.max(0, minutes - breakHours * 60);

    const hours = minutes / 60;
    const ot = Math.max(0, hours - 8);

    $('spPaidHours').textContent = hours.toFixed(2) + ' jam';
    $('spOTHours').textContent = ot.toFixed(2) + ' jam';

    return { hours, ot };
  }

  /* CALENDAR AND EDIT PAGE */
  function showCalendar() {
    $('spCalendarView').hidden = false;
    $('spEditView').hidden = true;
    $('spCalendarPanelTitle').textContent = '🗓️ Kalendar Kehadiran';
  }

  function showEditor(date) {
    selectedDate = date;

    const saved = attendance[date] || {};
    const salary = salaryRecord(date);

    $('spEditDateTitle').textContent =
      new Date(date + 'T00:00:00').toLocaleDateString('ms-MY', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });

    $('spStart').value = saved.start || salary?.startTime || '';
    $('spEnd').value = saved.end || salary?.endTime || '';
    $('spBreak').value = saved.breakHours ?? 0;

    $('spStatus').value =
      saved.status || (salary ? 'Hadir' : 'Hadir');

    $('spHoliday').checked = !!saved.holiday;
    $('spNote').value = saved.note || salary?.note || '';

    calculateTimes();

    $('spCalendarView').hidden = true;
    $('spEditView').hidden = false;
    $('spCalendarPanelTitle').textContent = '✎ Edit Kehadiran';

    $('spAttendancePanel').scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }

  function buildCalendar() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const first = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();

    const monthName = new Intl.DateTimeFormat('ms-MY', {
      month: 'long',
      year: 'numeric'
    }).format(viewDate);

    let html = `
      <div class="sp-cal-head">
        <button type="button" id="spPrev">‹</button>
        <b>${esc(monthName)}</b>
        <button type="button" id="spNext">›</button>
      </div>
      <div class="sp-cal-grid">
    `;

    ['A','I','S','R','K','J','S'].forEach(day => {
      html += `<div class="sp-day-name">${day}</div>`;
    });

    for (let i = 0; i < first; i++) {
      html += '<div class="sp-day empty"></div>';
    }

    for (let day = 1; day <= days; day++) {
      const date = `${year}-${pad(month+1)}-${pad(day)}`;
      const status = statusFor(date);

      const cls = isHoliday(date) ? 'holiday' :
        status === 'Hadir' ? 'present' :
        status === 'Cuti' ? 'leave' :
        status === 'Tidak Hadir' ? 'absent' :
        status === 'Hari Rehat' ? 'rest' : '';

      const marked = status || isHoliday(date);

      html += `
        <button type="button"
          class="sp-day ${cls} ${date === today() ? 'is-today' : ''}"
          data-date="${date}">
          <span>${day}</span>
          ${marked ? '<small>●</small>' : ''}
        </button>
      `;
    }

    html += '</div>';

    $('spCalendar').innerHTML = html;

    $('spPrev').onclick = () => {
      viewDate = new Date(year, month - 1, 1);
      buildCalendar();
    };

    $('spNext').onclick = () => {
      viewDate = new Date(year, month + 1, 1);
      buildCalendar();
    };

    $('spCalendar').querySelectorAll('[data-date]').forEach(button => {
      button.onclick = () => showEditor(button.dataset.date);
    });
  }

  function saveSelected() {
    const times = calculateTimes();

    attendance[selectedDate] = {
      start: $('spStart').value,
      end: $('spEnd').value,
      breakHours: Number($('spBreak').value || 0),
      hours: times.hours,
      ot: times.ot,
      status: $('spStatus').value,
      holiday: $('spHoliday').checked,
      note: $('spNote').value.trim(),
      updatedAt: new Date().toISOString()
    };

    if (!saveAttendance()) return;

    buildCalendar();
    showCalendar();
    updateGoal();

    alert('Rekod kehadiran berjaya disimpan.');
  }

  function clearSelected() {
    if (!confirm('Kosongkan rekod kehadiran untuk tarikh ini?')) {
      return;
    }

    delete attendance[selectedDate];

    if (!saveAttendance()) return;

    buildCalendar();
    showCalendar();
    updateGoal();
  }

  /* MONTHLY REPORT */
  function monthlyReport() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const monthKey = `${year}-${pad(month+1)}`;
    const days = new Date(year, month + 1, 0).getDate();

    let rows = '';

    for (let day = 1; day <= days; day++) {
      const date = `${monthKey}-${pad(day)}`;
      const a = attendance[date];
      const salary = records().filter(r => r.date === date);

      if (!a && !salary.length) continue;

      const status = a?.holiday ? 'Cuti umum' :
        (a?.status || 'Hadir');

      const hours = a?.hours ??
        salary.reduce((s, r) => s + Number(r.hours || 0), 0);

      const ot = a?.ot ??
        salary.reduce((s, r) => s + Number(r.ot || 0), 0);

      const note = a?.note ||
        salary.map(r => r.note || '').filter(Boolean).join('; ');

      rows += `
        <tr>
          <td>${date}</td>
          <td>${esc(status)}</td>
          <td>${esc(a?.start || '')}</td>
          <td>${esc(a?.end || '')}</td>
          <td>${Number(hours || 0).toFixed(2)}</td>
          <td>${Number(ot || 0).toFixed(2)}</td>
          <td>${esc(note)}</td>
        </tr>
      `;
    }

    const title = new Intl.DateTimeFormat('ms-MY', {
      month: 'long',
      year: 'numeric'
    }).format(viewDate);

    const report = `
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>ShiftPay ${esc(title)}</title>
        <style>
          body{font-family:Arial;padding:20px;color:#17243a}
          h1{color:#12345a}
          table{width:100%;border-collapse:collapse}
          th,td{border:1px solid #bbb;padding:7px;text-align:left;font-size:11px}
          th{background:#eaf1fa}
          button{padding:10px 16px}
          @media print{button{display:none}}
        </style>
      </head>
      <body>
        <h1>ShiftPay Attendance Report</h1>
        <h3>${esc(title)}</h3>
        <table>
          <thead>
            <tr>
              <th>Date</th><th>Status</th><th>Clock In</th>
              <th>Clock Out</th><th>Paid Hours</th><th>OT</th><th>Note</th>
            </tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="7">No records</td></tr>'}
          </tbody>
        </table>
        <p>Generated by ShiftPay. Estimated values only.</p>
        <button onclick="window.print()">Print / Save as PDF</button>
      </body>
      </html>
    `;

    const blob = new Blob([report], {
      type: 'text/html;charset=utf-8'
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `ShiftPay-${monthKey}.html`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 3000);

    alert('Fail laporan HTML dimuat turun. Buka fail itu dan pilih Print > Save as PDF.');
  }

  /* INSTALL */
  function install() {
    const lower = document.querySelector('.lower[data-page="history"]');

    if (!lower || $('spAttendancePanel')) return;

    cleanOldSections();
    installGoal();

    const panel = document.createElement('article');
    panel.className = 'panel';
    panel.id = 'spAttendancePanel';

    panel.innerHTML = `
      <h2 id="spCalendarPanelTitle">🗓️ Kalendar Kehadiran</h2>

      <div id="spCalendarView">
        <div id="spCalendar"></div>

        <div class="sp-legend">
          <span>🟢 Hadir</span>
          <span>🟡 Cuti</span>
          <span>🔴 Tidak hadir</span>
          <span>🔵 Rehat</span>
          <span>🟨 Cuti umum</span>
        </div>

        <div class="sp-report-mini">
          <div>
            <b>Rekod Bulanan</b>
            <small>Eksport kehadiran dan catatan.</small>
          </div>
          <button type="button" class="gold" id="spPDF">
            Download
          </button>
        </div>
      </div>

      <div id="spEditView" hidden>
        <button type="button" class="secondary sp-back" id="spBack">
          ← Kembali ke Kalendar
        </button>

        <h3 id="spEditDateTitle"></h3>

        <div class="sp-edit-fields">
          <div class="field">
            <label for="spStart">WAKTU MASUK</label>
            <input type="time" id="spStart">
          </div>

          <div class="field">
            <label for="spEnd">WAKTU KELUAR</label>
            <input type="time" id="spEnd">
          </div>

          <div class="field">
            <label for="spBreak">REHAT TIDAK DIBAYAR (JAM)</label>
            <input type="number" min="0" step="0.25"
              id="spBreak" value="0">
          </div>

          <div class="sp-hours">
            <div>
              <small>JUMLAH JAM DIBAYAR</small>
              <b id="spPaidHours">0.00 jam</b>
            </div>
            <div>
              <small>JUMLAH OT HARI INI</small>
              <b id="spOTHours">0.00 jam</b>
            </div>
          </div>

          <div class="field full">
            <label for="spStatus">STATUS KEHADIRAN</label>
            <select id="spStatus">
              <option value="Hadir">Hadir bekerja</option>
              <option value="Cuti">Cuti</option>
              <option value="Tidak Hadir">Tidak hadir</option>
              <option value="Hari Rehat">Hari rehat</option>
            </select>
          </div>

          <label class="sp-holiday">
            <input type="checkbox" id="spHoliday">
            Tandakan sebagai cuti umum
          </label>

          <div class="field full">
            <label for="spNote">CATATAN</label>
            <textarea id="spNote" rows="3"
              placeholder="Contoh: INJECTION PUMPS (K. HANIF)"></textarea>
          </div>
        </div>

        <div class="actions">
          <button type="button" class="primary" id="spSave">
            ✚ SIMPAN REKOD
          </button>
          <button type="button" class="secondary" id="spClear">
            ↺ KOSONGKAN
          </button>
        </div>
      </div>
    `;

    lower.appendChild(panel);

    $('spBack').onclick = showCalendar;
    $('spSave').onclick = saveSelected;
    $('spClear').onclick = clearSelected;
    $('spPDF').onclick = monthlyReport;

    ['spStart', 'spEnd', 'spBreak'].forEach(id => {
      $(id).addEventListener('input', calculateTimes);
    });

    buildCalendar();
    showCalendar();
    updateGoal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install);
  } else {
    install();
  }
})();
