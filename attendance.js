```javascript
/* ShiftPay Attendance Calendar + shared salary records */
'use strict';
(() => {
  const AKEY='shiftpay_attendance', RKEY='shiftpay_records', GKEY='shiftpay_monthly_goal_v1';
  const $=id=>document.getElementById(id), pad=n=>String(n).padStart(2,'0');
  const today=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
  const money=n=>'RM'+(Number(n)||0).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
  let selectedDate=today(), viewDate=new Date(), attendance={}, breakManual=false;
  try { const x=JSON.parse(localStorage.getItem(AKEY)||'{}'); attendance=x&&typeof x==='object'&&!Array.isArray(x)?x:{}; } catch(_){}
  function salaryRecords(){try{const x=JSON.parse(localStorage.getItem(RKEY)||'[]');return Array.isArray(x)?x:[];}catch(_){return [];}}
  function writeRecords(list){
    try{
      localStorage.setItem(RKEY,JSON.stringify(list));
      if(typeof records!=='undefined'){records=list;if(typeof render==='function')render();}
    }catch(_){alert('Rekod gaji tidak dapat diselaraskan. Semak ruang storan telefon.');}
  }
  function saveAttendance(){try{localStorage.setItem(AKEY,JSON.stringify(attendance));return true;}catch(_){alert('Tidak dapat menyimpan. Ruang storan telefon mungkin penuh.');return false;}}
  function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function salaryRecord(date){return salaryRecords().find(r=>r.date===date);}
  function statusFor(date){return attendance[date]?.status||(salaryRecord(date)?'Hadir':'');}

  function styles(){
    if($('spAttendanceStyle'))return;
    const s=document.createElement('style');s.id='spAttendanceStyle';s.textContent=`
      #analytics,#historySection{display:none!important}
      #monthlyCard{margin-top:12px!important;padding:11px 13px!important}
      #monthlyCard .section-head{margin-bottom:8px!important}
      #monthlyCard .section-head h2{font-size:13px!important}
      #monthlyCard .section-head p{font-size:10px!important}
      #monthlyCard .stats{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:7px!important}
      #monthlyCard .result{padding:8px!important}#monthlyCard .result strong{font-size:13px!important;margin-top:4px!important}
      #monthlyCard .result small{font-size:9px!important}#monthlyCard .actions{margin-top:8px!important}
      #monthlyCard .actions button{padding:8px 12px!important;font-size:10px!important}
      .sp-goal{background:linear-gradient(145deg,#102f58,#091a34)!important}
      .sp-goal-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
      .sp-goal-head h2{margin:0 0 5px!important}.sp-goal-head p{color:#9bb1cf;font-size:11px;margin:0}
      .sp-goal-tag{color:#83d9ff;border:1px solid #28577f;border-radius:20px;padding:6px 9px;font-size:9px;white-space:nowrap}
      .sp-goal-input{display:flex;align-items:end;gap:8px;margin-top:17px}
      .sp-goal-input label{display:block;color:#a9bed8;font-size:10px;font-weight:700;margin-bottom:6px}
      .sp-goal-input input{width:100%;min-width:0;background:#071831;color:white;border:1px solid #345578;border-radius:10px;padding:11px}
      .sp-goal-input button{white-space:nowrap;padding:11px 14px}
      .sp-goal-progress{display:flex;justify-content:space-between;align-items:center;margin-top:18px}
      .sp-goal-progress strong{font-size:23px;color:#65e0b7}.sp-goal-progress span{font-size:12px;color:#9ed6ff;font-weight:800}
      .sp-goal-track{height:11px;background:#17365b;border-radius:20px;overflow:hidden;margin:10px 0}
      .sp-goal-track span{display:block;height:100%;width:0;border-radius:20px;background:linear-gradient(90deg,#1688ff,#25d7a0);transition:width .3s}
      .sp-goal-foot{display:flex;justify-content:space-between;gap:8px;color:#9bb1cf;font-size:10px}
      #spAttendancePanel{grid-column:1/-1}.sp-cal-head{display:flex;justify-content:space-between;align-items:center;margin:12px 0}
      .sp-cal-head b{text-transform:capitalize;font-size:15px}.sp-cal-head button{background:#102746;color:white;border:1px solid #345578;border-radius:9px;padding:5px 17px;font-size:22px}
      .sp-cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
      .sp-day-name{text-align:center;color:#9bb1cf;font-size:10px;padding:7px 0}
      .sp-day{min-height:47px;border:1px solid #23456e;background:#071831;color:white;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-weight:700}
      .sp-day.empty{visibility:hidden}.sp-day small{font-size:8px}.sp-day.present{background:#075a48;border-color:#20b88c}
      .sp-day.leave{background:#54421c;border-color:#b98b35}.sp-day.absent{background:#642d3a;border-color:#d45b70}
      .sp-day.rest{background:#253c60;border-color:#5479a9}.sp-day.holiday{background:#5a481b;border-color:#e3c04d;color:#ffe38a}
      .sp-day.is-today{outline:2px solid #1688ff;outline-offset:1px}
      .sp-legend{display:flex;flex-wrap:wrap;gap:9px 14px;margin-top:15px;color:#c5d5e9;font-size:10px}
      .sp-report-mini{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:15px;padding:9px 11px;border:1px solid #28486c;border-radius:12px;background:#081a33}
      .sp-report-mini small{display:block;color:#9bb1cf;font-size:9px;margin-top:4px}.sp-report-mini button{padding:8px 12px;font-size:10px}
      .sp-back{margin-bottom:12px;padding:9px 13px}#spEditDateTitle{font-size:16px;margin:3px 0 16px}
      .sp-edit-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.sp-edit-fields .full{grid-column:1/-1}
      .sp-edit-fields select,.sp-edit-fields textarea,.sp-edit-fields input:not([type=checkbox]){width:100%;padding:12px;border-radius:10px;border:1px solid #345578;background:#071831;color:white}
      .sp-hours{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:9px}
      .sp-hours>div{padding:12px;border:1px solid #23456e;border-radius:11px;background:#081a33}
      .sp-hours small{display:block;color:#9bb1cf;font-size:9px;margin-bottom:6px}.sp-hours b{font-size:18px;color:#75e2bd}
      .sp-holiday{grid-column:1/-1;display:flex;align-items:center;gap:8px;color:#f3d77b;font-size:11px}
      .sp-holiday input{width:17px;height:17px;accent-color:#e4bc45}
      .sp-break-line{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border:1px solid #345578;border-radius:10px;background:#081a33}
      .sp-break-line strong{color:#75e2bd;font-size:13px}
      .sp-break-line button,.sp-break-auto{border:1px solid #345578;background:#102746;color:#dceaff;border-radius:8px;padding:7px 10px;font-size:10px;font-weight:700}
      .sp-break-auto{margin-top:7px}.sp-break-help{display:block;color:#9bb1cf;font-size:9px;margin-top:6px}
      @media(max-width:480px){.sp-day{min-height:42px;border-radius:8px}.sp-edit-fields{grid-template-columns:1fr}
      .sp-edit-fields .full,.sp-hours{grid-column:auto}.sp-report-mini{align-items:flex-start}
      .sp-goal-input{flex-wrap:wrap}.sp-goal-input>div{flex:1 1 100%}.sp-goal-input button{width:100%}}`;
    document.head.appendChild(s);
  }

  function updateGoal(){
    const month=today().slice(0,7),earned=salaryRecords().filter(r=>String(r.date||'').startsWith(month)).reduce((n,r)=>n+Number(r.total||0),0);
    let target=0;try{target=Number(localStorage.getItem(GKEY)||0);}catch(_){}
    const pct=target>0?earned/target*100:0;
    if($('spGoalAmount')&&document.activeElement!==$('spGoalAmount'))$('spGoalAmount').value=target||'';
    if($('spGoalEarned'))$('spGoalEarned').textContent=money(earned);
    if($('spGoalPercent'))$('spGoalPercent').textContent=(target>0?Math.round(pct):0)+'%';
    if($('spGoalBar'))$('spGoalBar').style.width=Math.min(100,pct)+'%';
    if($('spGoalTarget'))$('spGoalTarget').textContent='Target: '+money(target);
  }
  function saveGoal(){
    const n=Number($('spGoalAmount')?.value);
    if(!Number.isFinite(n)||n<=0){alert('Masukkan sasaran bulanan yang sah.');return;}
    localStorage.setItem(GKEY,String(n));updateGoal();alert('Monthly Goal berjaya disimpan.');
  }
  function installGoal(lower){
    if($('spGoalPanel'))return;
    const p=document.createElement('article');p.className='panel sp-goal';p.id='spGoalPanel';
    p.innerHTML=`<div class="sp-goal-head"><div><h2>◎ Monthly Goal</h2><p>Set your monthly income target.</p></div><span class="sp-goal-tag">MONTHLY TARGET</span></div>
      <div class="sp-goal-input"><div style="flex:1"><label for="spGoalAmount">TARGET INCOME (MYR)</label><input id="spGoalAmount" type="number" min="0" step="0.01" placeholder="Example: 5000"></div><button type="button" class="primary" id="spGoalSave">Save Goal</button></div>
      <div class="sp-goal-progress"><strong id="spGoalEarned">RM0.00</strong><span id="spGoalPercent">0%</span></div><div class="sp-goal-track"><span id="spGoalBar"></span></div>
      <div class="sp-goal-foot"><span>Income earned this month</span><b id="spGoalTarget">Target: RM0.00</b></div>`;
    const recent=lower.querySelector('#dashboardRecent')?.closest('article');
    if(recent)lower.insertBefore(p,recent);else lower.insertBefore(p,lower.firstChild);
    $('spGoalSave').onclick=saveGoal;updateGoal();
  }

  function autoBreakHours(){
    const start=$('spStart')?.value||'',end=$('spEnd')?.value||'';if(!start||!end)return 0;
    const mins=v=>{const [h,m]=v.split(':').map(Number);return h*60+m;};
    const a=mins(start);let b=mins(end);if(b<=a)b+=1440;
    const lunch=Math.max(0,Math.min(b,780)-Math.max(a,720));
    const extra=b>1200?60:0;
    return (lunch+extra)/60;
  }
  function refreshBreakUI(){
    const input=$('spBreak');if(!input)return;
    if(!breakManual)input.value=autoBreakHours().toFixed(2);
    const v=Math.max(0,Number(input.value||0));
    if($('spBreakLabel'))$('spBreakLabel').textContent=(breakManual?'Manual · ':'Auto · ')+v.toFixed(2)+' jam';
    input.hidden=!breakManual;if($('spBreakAuto'))$('spBreakAuto').hidden=!breakManual;
  }
  function setBreakManual(){if(!breakManual){$('spBreak').value=autoBreakHours().toFixed(2);breakManual=true;}refreshBreakUI();calculateTimes();}
  function setBreakAuto(){breakManual=false;refreshBreakUI();calculateTimes();}
  function calculateTimes(){
    const start=$('spStart')?.value||'',end=$('spEnd')?.value||'';
    if(!breakManual)refreshBreakUI();
    const breakHours=Math.max(0,Number($('spBreak')?.value||0));
    if(!start||!end){$('spPaidHours').textContent='0.00 jam';$('spOTHours').textContent='0.00 jam';return{hours:0,ot:0,breakHours};}
    const mins=v=>{const [h,m]=v.split(':').map(Number);return h*60+m;};
    let duration=mins(end)-mins(start);if(duration<0)duration+=1440;
    duration=Math.max(0,duration-breakHours*60);
    const hours=duration/60,isSunday=new Date(selectedDate+'T12:00:00').getDay()===0;
    const ot=isSunday?hours:Math.max(0,hours-8);
    $('spPaidHours').textContent=hours.toFixed(2)+' jam';$('spOTHours').textContent=ot.toFixed(2)+' jam';
    return{hours,ot,breakHours,isSunday};
  }
  function syncSalary(date,times,note,start,end,status){
    const list=salaryRecords(),idx=list.findIndex(r=>r.date===date);
    if(status!=='Hadir'||!start||!end){if(idx>=0){list.splice(idx,1);writeRecords(list);}return;}
    const existing=idx>=0?list[idx]:{},rate=13;
    const regular=times.isSunday?0:Math.min(times.hours,8),ot=times.isSunday?times.hours:Math.max(0,times.hours-8);
    const multiplier=times.isSunday?2:1.5,regularPay=regular*rate,otPay=ot*rate*multiplier;
    const record={...existing,id:existing.id||('attendance-'+date),date,startTime:start,endTime:end,breakHours:times.breakHours,
      hours:times.hours,regular,ot,regularPay,otPay,total:regularPay+otPay,currency:'MYR',hourlyRate:rate,otMultiplier:multiplier,
      note:note||(existing.note||''),attendanceManaged:true};
    if(idx>=0)list[idx]=record;else list.push(record);writeRecords(list);
  }

  function showCalendar(){$('spCalendarView').hidden=false;$('spEditView').hidden=true;$('spCalendarPanelTitle').textContent='🗓️ Kalendar Kehadiran';}
  function showEditor(date){
    selectedDate=date;const saved=attendance[date]||{},salary=salaryRecord(date);
    $('spEditDateTitle').textContent=new Date(date+'T00:00:00').toLocaleDateString('ms-MY',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    $('spStart').value=saved.start||salary?.startTime||'';$('spEnd').value=saved.end||salary?.endTime||'';
    breakManual=!!saved.breakManual;$('spBreak').value=breakManual?(saved.breakHours??0):'0';refreshBreakUI();
    $('spStatus').value=saved.status||(salary?'Hadir':'Hadir');$('spHoliday').checked=!!saved.holiday;$('spNote').value=saved.note||salary?.note||'';
    calculateTimes();$('spCalendarView').hidden=true;$('spEditView').hidden=false;$('spCalendarPanelTitle').textContent='✎ Edit Kehadiran';
    $('spAttendancePanel').scrollIntoView({behavior:'smooth',block:'start'});
  }
  function buildCalendar(){
    const y=viewDate.getFullYear(),m=viewDate.getMonth(),first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate();
    const label=new Intl.DateTimeFormat('ms-MY',{month:'long',year:'numeric'}).format(viewDate);
    let html=`<div class="sp-cal-head"><button type="button" id="spPrev">‹</button><b>${esc(label)}</b><button type="button" id="spNext">›</button></div><div class="sp-cal-grid">`;
    ['A','I','S','R','K','J','S'].forEach(x=>html+=`<div class="sp-day-name">${x}</div>`);
    for(let i=0;i<first;i++)html+='<div class="sp-day empty"></div>';
    for(let d=1;d<=days;d++){
      const date=`${y}-${pad(m+1)}-${pad(d)}`,status=statusFor(date),holiday=!!attendance[date]?.holiday;
      const cls=holiday?'holiday':status==='Hadir'?'present':status==='Cuti'?'leave':status==='Tidak Hadir'?'absent':status==='Hari Rehat'?'rest':'';
      html+=`<button type="button" class="sp-day ${cls} ${date===today()?'is-today':''}" data-date="${date}"><span>${d}</span>${status||holiday?'<small>●</small>':''}</button>`;
    }
    html+='</div>';$('spCalendar').innerHTML=html;
    $('spPrev').onclick=()=>{viewDate=new Date(y,m-1,1);buildCalendar();};
    $('spNext').onclick=()=>{viewDate=new Date(y,m+1,1);buildCalendar();};
    $('spCalendar').querySelectorAll('[data-date]').forEach(b=>b.onclick=()=>showEditor(b.dataset.date));
  }
  function saveSelected(){
    const t=calculateTimes(),status=$('spStatus').value,note=$('spNote').value.trim(),start=$('spStart').value,end=$('spEnd').value;
    attendance[selectedDate]={start,end,breakHours:t.breakHours,breakManual,hours:t.hours,ot:t.ot,status,holiday:$('spHoliday').checked,note,updatedAt:new Date().toISOString()};
    if(!saveAttendance())return;syncSalary(selectedDate,t,note,start,end,status);
    buildCalendar();showCalendar();updateGoal();alert('Rekod kehadiran dan gaji berjaya disimpan.');
  }
  function clearSelected(){
    if(!confirm('Kosongkan rekod kehadiran untuk tarikh ini?'))return;
    delete attendance[selectedDate];if(!saveAttendance())return;
    const list=salaryRecords(),next=list.filter(r=>!(r.date===selectedDate&&r.attendanceManaged));
    if(next.length!==list.length)writeRecords(next);buildCalendar();showCalendar();updateGoal();
  }
  function monthlyReport(){
    const y=viewDate.getFullYear(),m=viewDate.getMonth(),mk=`${y}-${pad(m+1)}`,days=new Date(y,m+1,0).getDate(),recordsNow=salaryRecords();let rows='';
    for(let d=1;d<=days;d++){
      const date=`${mk}-${pad(d)}`,a=attendance[date],rs=recordsNow.filter(r=>r.date===date);if(!a&&!rs.length)continue;
      const status=a?.holiday?'Cuti umum':(a?.status||'Hadir'),hours=a?.hours??rs.reduce((s,r)=>s+Number(r.hours||0),0),ot=a?.ot??rs.reduce((s,r)=>s+Number(r.ot||0),0),note=a?.note||rs.map(r=>r.note||'').filter(Boolean).join('; ');
      rows+=`<tr><td>${date}</td><td>${esc(status)}</td><td>${esc(a?.start||'')}</td><td>${esc(a?.end||'')}</td><td>${Number(hours||0).toFixed(2)}</td><td>${Number(ot||0).toFixed(2)}</td><td>${esc(note)}</td></tr>`;
    }
    const title=new Intl.DateTimeFormat('ms-MY',{month:'long',year:'numeric'}).format(viewDate);
    const doc=`<!doctype html><html><head><meta charset="utf-8"><title>ShiftPay ${esc(title)}</title><style>body{font-family:Arial;padding:20px;color:#17243a}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:7px;text-align:left;font-size:11px}th{background:#eaf1fa}@media print{button{display:none}}</style></head><body><h1>ShiftPay Attendance Report</h1><h3>${esc(title)}</h3><table><thead><tr><th>Date</th><th>Status</th><th>Clock In</th><th>Clock Out</th><th>Paid Hours</th><th>OT</th><th>Note</th></tr></thead><tbody>${rows||'<tr><td colspan="7">No records</td></tr>'}</tbody></table><p>Generated by ShiftPay. Estimated values only.</p><button onclick="window.print()">Print / Save as PDF</button></body></html>`;
    const url=URL.createObjectURL(new Blob([doc],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=`ShiftPay-${mk}.html`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
    alert('Fail laporan HTML dimuat turun. Buka fail itu dan pilih Print > Save as PDF.');
  }

  function install(){
    const lower=document.querySelector('.lower[data-page="history"]');if(!lower||$('spAttendancePanel'))return;
    styles();if($('analytics'))$('analytics').style.display='none';if($('historySection'))$('historySection').style.display='none';
    const old=document.querySelector('.lower[data-page="history"] > article:first-child');if(old)old.style.display='none';
    installGoal(lower);
    const panel=document.createElement('article');panel.className='panel';panel.id='spAttendancePanel';
    panel.innerHTML=`<h2 id="spCalendarPanelTitle">🗓️ Kalendar Kehadiran</h2>
      <div id="spCalendarView"><div id="spCalendar"></div><div class="sp-legend"><span>🟢 Hadir</span><span>🟡 Cuti</span><span>🔴 Tidak hadir</span><span>🔵 Rehat</span><span>🟨 Cuti umum</span></div>
      <div class="sp-report-mini"><div><b>Rekod Bulanan</b><small>Eksport kehadiran dan catatan.</small></div><button type="button" class="gold" id="spPDF">Download</button></div></div>
      <div id="spEditView" hidden><button type="button" class="secondary sp-back" id="spBack">← Kembali ke Kalendar</button><h3 id="spEditDateTitle"></h3>
      <div class="sp-edit-fields"><div class="field"><label for="spStart">WAKTU MASUK</label><input type="time" id="spStart"></div>
      <div class="field"><label for="spEnd">WAKTU KELUAR</label><input type="time" id="spEnd"></div>
      <div class="field full"><label>POTONGAN REHAT</label><div class="sp-break-line"><strong id="spBreakLabel">Auto · 0.00 jam</strong><button type="button" id="spBreakEdit">✏️ Edit</button></div>
      <input type="number" min="0" step="0.25" id="spBreak" value="0" hidden><button type="button" class="sp-break-auto" id="spBreakAuto" hidden>↩ Kembali ke Auto</button>
      <small class="sp-break-help">Auto: rehat bertindih 12:00–13:00, tambah 1 jam jika waktu keluar selepas 20:00.</small></div>
      <div class="sp-hours"><div><small>JUMLAH JAM DIBAYAR</small><b id="spPaidHours">0.00 jam</b></div><div><small>JUMLAH OT HARI INI</small><b id="spOTHours">0.00 jam</b></div></div>
      <div class="field full"><label for="spStatus">STATUS KEHADIRAN</label><select id="spStatus"><option value="Hadir">Hadir bekerja</option><option value="Cuti">Cuti</option><option value="Tidak Hadir">Tidak hadir</option><option value="Hari Rehat">Hari rehat</option></select></div>
      <label class="sp-holiday"><input type="checkbox" id="spHoliday">Tandakan sebagai cuti umum</label>
      <div class="field full"><label for="spNote">CATATAN</label><textarea id="spNote" rows="3" placeholder="Contoh: INJECTION PUMPS (K. HANIF)"></textarea></div></div>
      <div class="actions"><button type="button" class="primary" id="spSave">✚ SIMPAN REKOD</button><button type="button" class="secondary" id="spClear">↺ KOSONGKAN</button></div></div>`;
    lower.appendChild(panel);
    $('spBack').onclick=showCalendar;$('spBreakEdit').onclick=setBreakManual;$('spBreakAuto').onclick=setBreakAuto;
    $('spSave').onclick=saveSelected;$('spClear').onclick=clearSelected;$('spPDF').onclick=monthlyReport;
    ['spStart','spEnd'].forEach(id=>$(id).addEventListener('input',()=>{if(!breakManual)refreshBreakUI();calculateTimes();}));
    $('spBreak').addEventListener('input',calculateTimes);
    buildCalendar();showCalendar();updateGoal();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
