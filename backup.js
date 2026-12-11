/* ShiftPay local backup/restore — user-controlled export; no silent overwrite. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const allowed = key => /^shiftpay_(attendance|records|monthly_goal_v1|last_[a-z0-9_]+|[a-z0-9_]+)$/.test(key) && !/(token|secret|password|session)/i.test(key);
  const status = (message, bad=false) => {
    const el=$('backupStatus');
    if(el){el.textContent=message;el.style.color=bad?'#dc6868':'var(--muted)';}
  };
  function snapshot(){
    const data={};
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key&&allowed(key)){
        const raw=localStorage.getItem(key);
        try{data[key]=JSON.parse(raw);}catch{data[key]=raw;}
      }
    }
    return {format:'ShiftPayBackup',version:1,createdAt:new Date().toISOString(),data};
  }
  function saveBlob(blob,name){
    if(window.ShiftPayAndroid&&typeof window.ShiftPayAndroid.saveFile==='function'){
      const reader=new FileReader();
      reader.onload=()=>{try{
        const base64=String(reader.result).split(',')[1]||'';
        const ok=window.ShiftPayAndroid.saveFile(name,'application/json',base64);
        status(ok?'Backup saved to Downloads/ShiftPay.':'Android could not save the backup.',!ok);
      }catch(e){status('Backup failed: '+e.message,true);}};
      reader.onerror=()=>status('Could not prepare backup file.',true);
      reader.readAsDataURL(blob);
      return;
    }
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download=name;
    a.style.display='none';document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
    status('Backup download started. Keep the JSON file somewhere safe.');
  }
  $('backupExport')?.addEventListener('click',()=>{
    try{
      const data=snapshot();
      const count=Object.keys(data.data).length;
      if(!count){status('No ShiftPay records or settings found on this device.',true);return;}
      const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
      saveBlob(blob,'ShiftPay-Backup-'+new Date().toISOString().slice(0,10)+'.json');
    }catch(e){status('Could not create backup: '+e.message,true);}
  });
  $('backupImportFile')?.addEventListener('change',async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{
      const backup=JSON.parse(await file.text());
      if(backup?.format!=='ShiftPayBackup'||backup?.version!==1||!backup.data||typeof backup.data!=='object'||Array.isArray(backup.data))throw new Error('This is not a supported ShiftPay backup.');
      const entries=Object.entries(backup.data);
      if(!entries.length||entries.some(([key])=>!allowed(key)))throw new Error('Backup contains unsupported data keys.');
      for(const [key,value] of entries){
        const serialized=JSON.stringify(value);
        if(typeof serialized!=='string'||serialized.length>8_000_000)throw new Error('Backup file contains invalid or oversized data.');
      }
      if(!confirm('Restore '+entries.length+' saved data items? Existing matching ShiftPay data on this device will be replaced.'))return;
      for(const [key,value] of entries)localStorage.setItem(key,JSON.stringify(value));
      status('Backup restored. Reload ShiftPay to refresh attendance and salary records.');
      setTimeout(()=>location.reload(),900);
    }catch(e){status('Restore failed: '+e.message,true);}
    finally{event.target.value='';}
  });
})();
