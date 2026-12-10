/* ShiftPay retention: keep records through one year + 10 calendar days. */
'use strict';
(() => {
  const RECORDS_KEY='shiftpay_records', ATTENDANCE_KEY='shiftpay_attendance';
  const NOTICE_KEY='shiftpay_retention_notice_v1', WARNING_DAYS=[30,7,1], DAY=86400000;
  const parseDate=value=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))) return null;
    const d=new Date(value+'T00:00:00'); return Number.isNaN(d.getTime())?null:d;
  };
  // Inclusive: 01/01/2026 is retained through 10/01/2027; deletion starts 11/01/2027.
  const expiryDate=value=>{
    const d=parseDate(value); if(!d)return null;
    d.setFullYear(d.getFullYear()+1); d.setDate(d.getDate()+9); return d;
  };
  const fmt=d=>[String(d.getDate()).padStart(2,'0'),String(d.getMonth()+1).padStart(2,'0'),d.getFullYear()].join('/');
  const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch(_){return fallback;}};
  const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch(_){return false;}};
  const today=new Date(); today.setHours(0,0,0,0);
  const records=read(RECORDS_KEY,[]), attendance=read(ATTENDANCE_KEY,{});
  const list=Array.isArray(records)?records:[];
  const days=attendance&&typeof attendance==='object'&&!Array.isArray(attendance)?attendance:{};
  const expired=new Set(), warnings=[];
  list.forEach(r=>{
    const date=r&&r.date, expiry=expiryDate(date); if(!expiry)return;
    const left=Math.round((expiry.getTime()+DAY-today.getTime())/DAY);
    if(left<=0)expired.add(date); else if(WARNING_DAYS.includes(left))warnings.push({date,expiry,left});
  });
  Object.keys(days).forEach(date=>{
    const expiry=expiryDate(date); if(!expiry)return;
    const left=Math.round((expiry.getTime()+DAY-today.getTime())/DAY);
    if(left<=0)expired.add(date);
    else if(WARNING_DAYS.includes(left)&&!warnings.some(w=>w.date===date))warnings.push({date,expiry,left});
  });
  let removed=0;
  if(expired.size){
    const kept=list.filter(r=>{if(r&&expired.has(r.date)){removed++;return false;}return true;});
    const keptDays={...days};
    expired.forEach(date=>{if(Object.prototype.hasOwnProperty.call(keptDays,date)){delete keptDays[date];removed++;}});
    write(RECORDS_KEY,kept); write(ATTENDANCE_KEY,keptDays);
    window.dispatchEvent(new Event('shiftpay-records-updated'));
  }
  const warning=warnings.sort((a,b)=>a.left-b.left)[0]||null;
  const notice=removed
    ?{type:'removed',count:removed,key:'removed-'+today.toISOString().slice(0,10)}
    :warning?{type:'warning',date:warning.date,expiry:fmt(warning.expiry),days:warning.left,key:'warning-'+warning.date+'-'+warning.left}:null;
  if(!notice||read(NOTICE_KEY,{}).key===notice.key)return;
  const show=()=>{
    if(document.getElementById('sp-retention-notice'))return;
    const box=document.createElement('aside'); box.id='sp-retention-notice';
    box.setAttribute('role','status');box.setAttribute('aria-live','polite');
    box.style.cssText='position:fixed;z-index:99999;left:14px;right:14px;bottom:calc(78px + env(safe-area-inset-bottom));max-width:560px;margin:auto;padding:16px 18px;border:1px solid #8aaa62;border-radius:16px;background:#101b12;color:#f0ffe8;box-shadow:0 14px 45px #0009;font:13px/1.55 Inter,system-ui,sans-serif';
    const heading=document.createElement('strong');heading.style.cssText='display:block;font-size:14px;margin-bottom:5px;color:#c9ff91';
    const message=document.createElement('p');message.style.cssText='margin:0';
    if(notice.type==='removed'){
      heading.textContent='ShiftPay: Rekod tamat tempoh';
      message.textContent=notice.count+' item rekod kerja/kehadiran telah dipadam selepas tempoh simpanan tamat. Rekod disimpan selama 1 tahun 10 hari dari tarikh rekod.';
    }else{
      heading.textContent='Peringatan: Rekod akan dipadam';
      message.textContent='Rekod bertarikh '+fmt(parseDate(notice.date))+' akan dipadam dalam '+notice.days+' hari, selepas '+notice.expiry+'. Sila eksport atau simpan salinan sebelum tarikh tersebut. Rekod disimpan selama 1 tahun 10 hari.';
    }
    const close=document.createElement('button');close.type='button';close.textContent='Faham';
    close.style.cssText='margin-top:11px;border:0;border-radius:9px;padding:9px 15px;background:#b7ff78;color:#10200a;font-weight:800';
    close.addEventListener('click',()=>{write(NOTICE_KEY,{key:notice.key,shownAt:new Date().toISOString()});box.remove();});
    box.append(heading,message,close);document.body.appendChild(box);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',show,{once:true});else show();
})();