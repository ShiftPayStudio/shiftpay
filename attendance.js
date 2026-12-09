
/* ShiftPay Attendance Calendar & Monthly PDF Report */
'use strict';

(() => {
  const KEY = 'shiftpay_attendance';
  const RECORD_KEY = 'shiftpay_records';

  const $ = id => document.getElementById(id);
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };

  let selectedDate = today();
  let viewDate = new Date();
  let attendance = {};

  try {
    attendance = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (!attendance || typeof attendance !== 'object') attendance = {};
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

  function save() {
    localStorage.setItem(KEY, JSON.stringify(attendance));
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&':'&amp;', '<':'&lt;', '>':'&gt;',
      '"':'&quot;', "'":'&#39;'
    }[c]));
  }

  function statusFor(date) {
    if (attendance[date]?.status) return attendance[date].status;
    return records().some(r => r.date === date) ? 'Hadir' : '';
  }

  function buildCalendar() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const first = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();

    const monthName = new Intl.DateTimeFormat('ms-MY', {
      month:'long', year:'numeric'
    }).format(viewDate);

    let html = `
      <div class="sp-cal-head">
        <button type="button" id="spPrev">‹</button>
        <b>${escapeHTML(monthName)}</b>
        <button type="button" id="spNext">›</button>
      </div>
      <div class="sp-cal-grid">
        ${['Aha','Isn','Sel','Rab','Kha','Jum','Sab'].map(x=>`<div class="sp-day-name">${x}</div>`).join('')}
    `;

    for (let i=0; i<first; i++) html += '<div class="sp-day empty"></div>';

    for (let day=1; day<=days; day++) {
      const date = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      const status = statusFor(date);
      const cls = status === 'Hadir' ? 'present' :
        status === 'Cuti' ? 'leave' :
        status === 'Tidak Hadir' ? 'absent' :
        status === 'Hari Rehat' ? 'rest' : '';

      html += `<button type="button" class="sp-day ${cls} ${date===selectedDate?'chosen':''}" data-date="${date}">
        <span>${day}</span>${status?'<small>●</small>':''}
      </button>`;
    }

    html += '</div>';
    $('spCalendar').innerHTML = html;

    $('spPrev').onclick = () => {
      viewDate = new Date(year, month-1, 1);
      buildCalendar();
    };
    $('spNext').onclick = () => {
      viewDate = new Date(year, month+1, 1);
      buildCalendar();
    };

    $('spCalendar').querySelectorAll('[data-date]').forEach(button => {
      button.onclick = () => {
        selectedDate = button.dataset.date;
        showSelected();
        buildCalendar();
      };
    });
  }

  function showSelected() {
    $('spSelectedDate').textContent = selectedDate;
    $('spStatus').value = attendance[selectedDate]?.status ||
      (records().some(r=>r.date===selectedDate) ? 'Hadir' : '');
    $('spNote').value = attendance[selectedDate]?.note || '';
  }

  function saveSelected() {
    const status = $('spStatus').value;
    const note = $('spNote').value.trim();

    if (!status) {
      delete attendance[selectedDate];
    } else {
      attendance[selectedDate] = { status, note };
    }

    save();
    buildCalendar();
    showSelected();
    alert('Kehadiran berjaya disimpan.');
  }

  function monthlyPDF() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const monthKey = `${year}-${String(month+1).padStart(2,'0')}`;
    const work = records().filter(r => String(r.date || '').startsWith(monthKey));

    const days = new Date(year, month+1, 0).getDate();
    let rows = '';

    for (let day=1; day<=days; day++) {
      const date = `${monthKey}-${String(day).padStart(2,'0')}`;
      const status = statusFor(date) || '-';
      const dayRecords = work.filter(r => r.date === date);

      if (!status && !dayRecords.length) continue;

      dayRecords.forEach(r => {
        rows += `<tr>
          <td>${date}</td>
          <td>${escapeHTML(status)}</td>
          <td>${Number(r.hours||0).toFixed(2)}</td>
          <td>${Number(r.ot||0).toFixed(2)}</td>
          <td>${Number(r.total||0).toFixed(2)} ${escapeHTML(r.currency||'MYR')}</td>
          <td>${escapeHTML(r.note||attendance[date]?.note||'')}</td>
        </tr>`;
      });

      if (!dayRecords.length) {
        rows += `<tr><td>${date}</td><td>${escapeHTML(status)}</td><td>0</td><td>0</td><td>0.00</td><td>${escapeHTML(attendance[date]?.note||'')}</td></tr>`;
      }
    }

    const title = new Intl.DateTimeFormat('ms-MY', {
      month:'long', year:'numeric'
    }).format(viewDate);

    const report = `<!doctype html><html><head><meta charset="utf-8">
      <title>ShiftPay Report ${title}</title>
      <style>
        body{font-family:Arial,sans-serif;padding:20px;color:#17243a}
        h1{color:#12345a}table{width:100%;border-collapse:collapse}
        th,td{border:1px solid #bbb;padding:8px;text-align:left;font-size:12px}
        th{background:#eaf1fa}
        @media print{button{display:none}}
      </style></head><body>
      <h1>ShiftPay Monthly Report</h1><h3>${title}</h3>
      <table><thead><tr><th>Date</th><th>Status</th><th>Hours</th><th>OT</th><th>Pay</th><th>Note</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="6">No records</td></tr>'}</tbody></table>
      <p>Generated by ShiftPay. Estimated pay only.</p>
      <button onclick="window.print()">Save / Print PDF</button>
      </body></html>`;

    const blob = new Blob([report], {type:'text/html;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ShiftPay-${monthKey}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    alert('Laporan dibuka sebagai fail HTML. Buka fail itu dan pilih Print > Save as PDF.');
  }

  function install() {
    const lower = document.querySelector('.lower[data-page="history"]');
    if (!lower || $('spAttendancePanel')) return;

    const panel = document.createElement('article');
    panel.className = 'panel';
    panel.id = 'spAttendancePanel';
    panel.innerHTML = `
      <h2>▦ Attendance Calendar</h2>
      <div id="spCalendar"></div>
      <div class="sp-editor">
        <b>Tarikh dipilih: <span id="spSelectedDate"></span></b>
        <label for="spStatus">Status kehadiran</label>
        <select id="spStatus">
          <option value="">Belum ditetapkan</option>
          <option value="Hadir">Hadir</option>
          <option value="Cuti">Cuti</option>
          <option value="Tidak Hadir">Tidak Hadir</option>
          <option value="Hari Rehat">Hari Rehat</option>
        </select>
        <label for="spNote">Catatan</label>
        <textarea id="spNote" rows="2" placeholder="Catatan kehadiran..."></textarea>
        <button type="button" class="primary" id="spSave">Simpan Kehadiran</button>
      </div>
      <div class="sp-pdf">
        <b>Download Rekod Bulanan</b>
        <p>Eksport kehadiran, jam kerja, OT, gaji dan catatan.</p>
        <button type="button" class="gold" id="spPDF">Download Rekod PDF</button>
      </div>
    `;

    lower.insertBefore(panel, lower.firstChild);

    const style = document.createElement('style');
    style.textContent = `
      #spAttendancePanel{grid-column:1/-1}
      .sp-cal-head{display:flex;justify-content:space-between;align-items:center;margin:12px 0}
      .sp-cal-head button{background:#102746;color:white;border:1px solid #345578;border-radius:8px;padding:7px 16px;font-size:20px}
      .sp-cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
      .sp-day-name{text-align:center;color:#9bb1cf;font-size:10px;padding:7px 0}
      .sp-day{min-height:42px;border:1px solid #23456e;background:#071831;color:white;border-radius:9px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
      .sp-day.empty{visibility:hidden}
      .sp-day small{font-size:8px}
      .sp-day.present{background:#075a48;border-color:#20b88c}
      .sp-day.leave{background:#54421c;border-color:#b98b35}
      .sp-day.absent{background:#642d3a;border-color:#d45b70}
      .sp-day.rest{background:#253c60;border-color:#5479a9}
      .sp-day.chosen{outline:2px solid #fff}
      .sp-editor{display:grid;gap:9px;margin-top:18px}
      .sp-editor label{font-size:11px;color:#a9bed8}
      .sp-editor select,.sp-editor textarea{width:100%;padding:11px;border-radius:9px;border:1px solid #345578;background:#071831;color:white}
      .sp-editor button{margin-top:5px}
      .sp-pdf{margin-top:20px;padding:14px;border:1px solid #80652c;border-radius:13px;background:#182b45}
      .sp-pdf p{font-size:11px;color:#b9cce4}
    `;
    document.head.appendChild(style);

    $('spSave').onclick = saveSelected;
    $('spPDF').onclick = monthlyPDF;
    buildCalendar();
    showSelected();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install);
  } else {
    install();
  }
})();
