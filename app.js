const $=id=>document.getElementById(id);
const currencies=['USD','EUR','GBP','MYR','IDR','SGD','AUD','CAD','NZD','INR','PHP','THB','JPY','CNY','KRW','AED','SAR','CHF','BRL','MXN','ZAR','NGN','BDT','PKR','VND'];
const translations={
en:{eyebrow:'GLOBAL WORK & PAY TOOL',headline:'Know your hours. Know your earnings.',subhead:'Calculate regular pay and overtime, then keep your work records in one place.',calculator:'Salary calculator',date:'WORK DATE',rate:'HOURLY RATE',start:'START TIME',end:'END TIME',break:'UNPAID BREAK (MIN)',regular:'REGULAR HOURS / DAY',ot:'OVERTIME MULTIPLIER',note:'NOTE (OPTIONAL)',calculate:'Calculate pay',save:'Save record',reset:'Reset',disclaimer:'Estimate only. Set the regular hours and overtime multiplier according to your contract and local rules.',estimated:'ESTIMATED DAILY PAY',worked:'Hours worked',regularPay:'Regular pay',otHours:'Overtime hours',otPay:'Overtime pay',monthly:"This month's records",days:'Work days',monthHours:'Total hours',monthPay:'Total pay',export:'Export CSV',history:'Work history',thDate:'Date',thHours:'Hours',thOt:'OT',thPay:'Pay',thAction:'Action',footnote:'ShiftPay is an estimation tool and is not payroll or legal advice.'},
ms:{eyebrow:'ALAT KERJA & GAJI GLOBAL',headline:'Kenali waktu kerja. Ketahui pendapatan.',subhead:'Kira gaji biasa dan OT, kemudian simpan rekod kerja anda.',calculator:'Kalkulator gaji',date:'TARIKH KERJA',rate:'KADAR SEJAM',start:'WAKTU MASUK',end:'WAKTU KELUAR',break:'REHAT TANPA GAJI (MIN)',regular:'JAM BIASA / HARI',ot:'PENGGANDA OT',note:'CATATAN (PILIHAN)',calculate:'Kira gaji',save:'Simpan rekod',reset:'Set semula',disclaimer:'Anggaran sahaja. Tetapkan jam biasa dan pengganda OT mengikut kontrak serta peraturan tempatan.',estimated:'ANGGARAN GAJI HARIAN',worked:'Jumlah jam kerja',regularPay:'Gaji biasa',otHours:'Jam OT',otPay:'Bayaran OT',monthly:'Rekod bulan ini',days:'Hari bekerja',monthHours:'Jumlah jam',monthPay:'Jumlah gaji',export:'Eksport CSV',history:'Sejarah kerja',thDate:'Tarikh',thHours:'Jam',thOt:'OT',thPay:'Gaji',thAction:'Tindakan',footnote:'ShiftPay ialah alat anggaran dan bukan nasihat penggajian atau undang-undang.'}
};
let current={hours:9,regular:8,ot:1,regularPay:104,otPay:19.5,total:123.5};
let records=JSON.parse(localStorage.getItem('shiftpay_records')||'[]');

function currency(){return $('currency').value||'MYR'}
function money(n){
try{return new Intl.NumberFormat(undefined,{style:'currency',currency:currency(),maximumFractionDigits:2}).format(n)}
catch{return currency()+' '+Number(n).toFixed(2)}
}
function timeMinutes(s){
if(!s)return NaN;
let [h,m]=s.split(':').map(Number);
return h*60+m;
}
function calc(){
let start=timeMinutes($('startTime').value),end=timeMinutes($('endTime').value);
let rate=Number($('hourlyRate').value),br=Number($('breakMins').value),reg=Number($('regularHours').value),mult=Number($('otMultiplier').value);
if([start,end,rate,br,reg,mult].some(v=>!Number.isFinite(v))||rate<0||br<0||reg<0||mult<1){alert('Please check the values.');return null}
let minutes=end-start;
if(minutes<0)minutes+=1440;
minutes-=br;
if(minutes<0){alert('Break cannot exceed the shift duration.');return null}
let hours=minutes/60,regular=Math.min(hours,reg),ot=Math.max(0,hours-reg),rp=regular*rate,op=ot*rate*mult;
current={hours,regular,ot,regularPay:rp,otPay:op,total:rp+op};
$('totalPay').textContent=money(current.total);
$('hoursWorked').textContent=hours.toFixed(2)+' h';
$('regularPay').textContent=money(rp);
$('overtimeHours').textContent=ot.toFixed(2)+' h';
$('overtimePay').textContent=money(op);
return current;
}
function render(){
let body=$('historyBody');
body.innerHTML='';
if(!records.length){
body.innerHTML='<tr><td class="empty" colspan="6">No records yet</td></tr>';
}
records.slice().sort((a,b)=>b.date.localeCompare(a.date)).forEach(r=>{
let tr=document.createElement('tr');
[r.date,Number(r.hours).toFixed(2),Number(r.ot).toFixed(2),money(r.total),r.note||'-'].forEach(v=>{
let td=document.createElement('td');
td.textContent=v;
tr.appendChild(td);
});
let td=document.createElement('td');
let btn=document.createElement('button');
btn.className='danger';
btn.textContent='×';
btn.setAttribute('aria-label','Delete record');
btn.onclick=()=>{
records=records.filter(x=>x.id!==r.id);
persist();
};
td.appendChild(btn);
tr.appendChild(td);
body.appendChild(tr);
});
let month=new Date().toISOString().slice(0,7);
let rs=records.filter(r=>r.date.startsWith(month));
$('monthDays').textContent=rs.length;
$('monthHours').textContent=rs.reduce((s,r)=>s+Number(r.hours),0).toFixed(2);
$('monthPay').textContent=money(rs.reduce((s,r)=>s+Number(r.total),0));
}
function persist(){
localStorage.setItem('shiftpay_records',JSON.stringify(records));
render();
}
function applyLanguage(){
let t=translations[$('language').value]||translations.en;
document.querySelectorAll('[data-i18n]').forEach(el=>{
let k=el.dataset.i18n;
if(t[k])el.textContent=t[k];
});
document.documentElement.lang=$('language').value;
}
function setupCurrencies(){
currencies.forEach(c=>{
let o=document.createElement('option');
o.value=c;
o.textContent=c;
$('currency').appendChild(o);
});
$('currency').value='MYR';
}
$('calculate').onclick=calc;
$('save').onclick=()=>{
let c=calc();
if(!c)return;
let date=$('workDate').value;
if(!date){alert('Please choose a date.');return}
records.push({
id:Date.now(),
date,
hours:c.hours,
ot:c.ot,
total:c.total,
currency:currency(),
note:$('note').value.trim()
});
persist();
alert('Record saved successfully!');
};
$('reset').onclick=()=>{
$('startTime').value='08:00';
$('endTime').value='17:00';
$('breakMins').value='0';
$('note').value='';
calc();
};
$('currency').onchange=()=>{
calc();
render();
};
$('language').onchange=applyLanguage;
$('export').onclick=()=>{
let rows=[['Date','Hours','Overtime hours','Pay','Currency','Note'],
...records.map(r=>[r.date,r.hours,r.ot,r.total,r.currency,r.note||''])];
let csv=rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n');
let a=document.createElement('a');
a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
a.download='shiftpay-records.csv';
a.click();
URL.revokeObjectURL(a.href);
};
setupCurrencies();
$('workDate').value=new Date().toISOString().slice(0,10);
$('currency').value='MYR';
calc();
render();
applyLanguage();
