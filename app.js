
/* ShiftPay calculator. Existing local records are kept in shiftpay_records. */
'use strict';
const $ = id => document.getElementById(id);

const currencies = [
  'USD','EUR','GBP','MYR','IDR','SGD','AUD','CAD','NZD','INR','PHP','THB',
  'JPY','CNY','KRW','AED','SAR','CHF','BRL','MXN','ZAR','NGN','BDT','PKR','VND'
];

const translations = {
  en: {
    eyebrow:'GLOBAL WORK & PAY TOOL', headline:'Know your hours. Know your earnings.',
    subhead:'Calculate regular pay and overtime, then keep your work records in one place.',
    calculator:'Salary calculator', date:'WORK DATE', rate:'HOURLY RATE', start:'START TIME', end:'END TIME',
    break:'UNPAID BREAK (HOURS)', regular:'REGULAR HOURS / DAY', ot:'OVERTIME MULTIPLIER',
    note:'NOTE (OPTIONAL)', calculate:'Calculate pay', save:'Save record', reset:'Reset',
    disclaimer:'Estimate only. Enter your unpaid break manually. Premium automatically applies 1.5x Monday–Saturday and 2.0x Sunday OT.',
    estimated:'ESTIMATED DAILY PAY', worked:'Hours worked', regularPay:'Regular pay', otHours:'Overtime hours',
    otPay:'Overtime pay', monthly:"This month's records", days:'Work days', monthHours:'Total hours',
    monthPay:'Total pay', export:'Export CSV', history:'Work history', thDate:'Date', thHours:'Hours',
    thOt:'OT', thPay:'Pay', thNote:'Notes', thAction:'Action', footnote:'ShiftPay is an estimation tool and is not payroll or legal advice.'
  },
  ms: {
    eyebrow:'ALAT KERJA & GAJI GLOBAL', headline:'Kenali waktu kerja. Ketahui pendapatan.',
    subhead:'Kira gaji biasa dan OT, kemudian simpan rekod kerja anda.', calculator:'Kalkulator gaji',
    date:'TARIKH KERJA', rate:'KADAR SEJAM', start:'WAKTU MASUK', end:'WAKTU KELUAR',
    break:'REHAT TANPA GAJI (JAM)', regular:'JAM BIASA / HARI', ot:'PENGGANDA OT', note:'CATATAN (PILIHAN)',
    calculate:'Kira gaji', save:'Simpan rekod', reset:'Set semula',
    disclaimer:'Anggaran sahaja. Masukkan sendiri tempoh rehat tanpa gaji. Premium menetapkan OT 1.5x Isnin–Sabtu dan 2.0x Ahad secara automatik.',
    estimated:'ANGGARAN GAJI HARIAN', worked:'Jumlah jam kerja', regularPay:'Gaji biasa', otHours:'Jam OT',
    otPay:'Bayaran OT', monthly:'Rekod bulan ini', days:'Hari bekerja', monthHours:'Jumlah jam',
    monthPay:'Jumlah gaji', export:'Eksport CSV', history:'Sejarah kerja', thDate:'Tarikh', thHours:'Jam',
    thOt:'OT', thPay:'Gaji', thNote:'Catatan', thAction:'Tindakan',
    footnote:'ShiftPay ialah alat anggaran dan bukan nasihat penggajian atau undang-undang.'
  }
};

let current = {hours:0,regular:0,ot:0,regularPay:0,otPay:0,total:0};
let records = [];

try {
  const saved = JSON.parse(localStorage.getItem('shiftpay_records') || '[]');
  records = Array.isArray(saved) ? saved : [];
} catch (_) { records = []; }

function localDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth()+1).padStart(2,'0');
  const d = String(date.getDate()).padStart(2,'0');
  return `${y}-${m}-${d}`;
}

function currency() {
  return $('currency').value || 'MYR';
}

function money(n, code = currency()) {
  try {
    return new Intl.NumberFormat(undefined,{
      style:'currency',
      currency:code,
      maximumFractionDigits:2
    }).format(Number(n)||0);
  } catch (_) {
    return `${code} ${(Number(n)||0).toFixed(2)}`;
  }
}

function timeMinutes(value) {
  if (!value) return NaN;
  const [h,m] = value.split(':').map(Number);
  return h*60+m;
}

function calc() {
  const start = timeMinutes($('startTime').value);
  const end = timeMinutes($('endTime').value);
  const rate = Number($('hourlyRate').value);
  const breakHours = Number($('breakHours').value);
  const regularLimit = Number($('regularHours').value);
  let multiplier = Number($('otMultiplier').value);

  if ([start,end,rate,breakHours,regularLimit,multiplier].some(v=>!Number.isFinite(v)) ||
      rate<0 || breakHours<0 || regularLimit<0 || multiplier<1) {
    alert('Please check the values.');
    return null;
  }

  let minutes = end-start;
  if (minutes<0) minutes += 1440;
  minutes -= breakHours*60;

  if (minutes<0) {
    alert('Unpaid break cannot exceed the shift duration.');
    return null;
  }

  if (window.shiftPayPremiumActive && $('workDate').value) {
    const day = new Date(`${$('workDate').value}T12:00:00`).getDay();
    multiplier = day===0 ? 2 : 1.5;
    $('otMultiplier').value = String(multiplier);
    $('otMultiplier').readOnly = true;
    $('otMultiplier').title = 'Premium Advanced OT sets this automatically from the work date.';
  } else {
    $('otMultiplier').readOnly = false;
    $('otMultiplier').title = '';
  }

  const hours = minutes/60;
  const regular = Math.min(hours,regularLimit);
  const ot = Math.max(0,hours-regularLimit);
  const regularPay = regular*rate;
  const otPay = ot*rate*multiplier;

  current = {
    hours,
    regular,
    ot,
    regularPay,
    otPay,
    total:regularPay+otPay,
    hourlyRate:rate,
    otMultiplier:multiplier,
    breakHours,
    regularHours:regularLimit,
    startTime:$('startTime').value,
    endTime:$('endTime').value
  };

  try { localStorage.setItem('shiftpay_last_hourly_rate',String(rate)); } catch (_) {}
  try { localStorage.setItem('shiftpay_last_regular_hours',String(regularLimit)); } catch (_) {}
  try { localStorage.setItem('shiftpay_last_ot_multiplier',String(multiplier)); } catch (_) {}
  try { localStorage.setItem('shiftpay_last_currency',currency()); } catch (_) {}

  $('totalPay').textContent = money(current.total);
  $('hoursWorked').textContent = `${hours.toFixed(2)} h`;
  $('regularPay').textContent = money(regularPay);
  $('overtimeHours').textContent = `${ot.toFixed(2)} h`;
  $('overtimePay').textContent = money(otPay);

  return current;
}

function render() {
  const body = $('historyBody');
  body.replaceChildren();

  if (!records.length) {
    const tr=document.createElement('tr');
    const td=document.createElement('td');
    td.className='empty';
    td.colSpan=6;
    td.textContent='No records yet';
    tr.appendChild(td);
    body.appendChild(tr);
  }

  records.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).forEach(r=>{
    const tr=document.createElement('tr');

    const values=[
      r.date||'-',
      Number(r.hours||0).toFixed(2),
      Number(r.ot||0).toFixed(2),
      money(Number(r.total||0),r.currency||currency()),
      r.note&&r.note.trim()?r.note:'-'
    ];

    values.forEach((value,index)=>{
      const td=document.createElement('td');
      td.textContent=value;
      if(index===4)td.className='note-cell';
      tr.appendChild(td);
    });

    const action=document.createElement('td');
    const button=document.createElement('button');
    button.className='danger';
    button.textContent='×';
    button.setAttribute('aria-label','Delete record');
    button.onclick=()=>{
      records=records.filter(x=>x.id!==r.id);
      persist();
    };

    action.appendChild(button);
    tr.appendChild(action);
    body.appendChild(tr);
  });

  const month=localDateString().slice(0,7);
  const monthly=records.filter(r=>r.date&&r.date.startsWith(month));

  $('monthDays').textContent=monthly.length;
  $('monthHours').textContent=monthly.reduce((s,r)=>s+Number(r.hours||0),0).toFixed(2);
  $('monthPay').textContent=money(monthly.reduce((s,r)=>s+Number(r.total||0),0));
}

function persist() {
  localStorage.setItem('shiftpay_records',JSON.stringify(records));
  render();
}

function applyLanguage() {
  const language=$('language').value;
  const t=translations[language]||translations.en;

  document.querySelectorAll('[data-i18n]').forEach(el=>{
    const key=el.dataset.i18n;
    if(t[key])el.textContent=t[key];
  });

  document.documentElement.lang=language;
}

function setupCurrencies() {
  currencies.forEach(code=>{
    const option=document.createElement('option');
    option.value=code;
    option.textContent=code;
    $('currency').appendChild(option);
  });

  $('currency').value='MYR';
}

$('calculate').onclick=calc;

$('save').onclick=()=>{
  const result=calc();
  if(!result)return;

  const date=$('workDate').value;
  if(!date){
    alert('Please choose a date.');
    return;
  }

  records.push({
    id:Date.now(),
    date,
    hours:result.hours,
    regular:result.regular,
    ot:result.ot,
    regularPay:result.regularPay,
    otPay:result.otPay,
    total:result.total,
    hourlyRate:result.hourlyRate,
    otMultiplier:result.otMultiplier,
    regularHours:result.regularHours,
    breakHours:result.breakHours,
    startTime:result.startTime,
    endTime:result.endTime,
    currency:currency(),
    note:$('note').value.trim(),
    savedAt:new Date().toISOString()
  });

  try {
    localStorage.setItem('shiftpay_last_currency',currency());
  } catch (_) {}

  persist();
  $('note').value='';
  alert('Record saved successfully!');
};

$('reset').onclick=()=>{
  $('startTime').value='08:00';
  $('endTime').value='17:00';
  $('breakHours').value='0';
  $('note').value='';
  calc();
};

$('currency').onchange=()=>{
  calc();
  render();
};

$('language').onchange=applyLanguage;
$('workDate').addEventListener('change',calc);
$('breakHours').addEventListener('input',calc);
$('startTime').addEventListener('change',calc);
$('endTime').addEventListener('change',calc);
$('hourlyRate').addEventListener('input',calc);
$('regularHours').addEventListener('input',calc);

$('otMultiplier').addEventListener('input',()=>{
  if(!window.shiftPayPremiumActive)calc();
});

window.addEventListener('shiftpay-premium-state',calc);

$('export').onclick=()=>{
  const rows=[
    ['Date','Clock In','Clock Out','Hours','Regular Hours','Overtime Hours',
     'Hourly Rate','OT Multiplier','Regular Pay','OT Pay','Total Pay','Currency','Note'],
    ...records.map(r=>[
      r.date,
      r.startTime||'',
      r.endTime||'',
      r.hours??'',
      r.regular??'',
      r.ot??'',
      r.hourlyRate??'',
      r.otMultiplier??'',
      r.regularPay??'',
      r.otPay??'',
      r.total??'',
      r.currency||'MYR',
      r.note||''
    ])
  ];

  const csv=rows.map(row=>
    row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')
  ).join('\n');

  const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download='shiftpay-records.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};

setupCurrencies();
$('workDate').value=localDateString();
calc();
render();
applyLanguage();
