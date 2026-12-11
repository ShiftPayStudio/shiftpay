/* ShiftPay Profile: photo, company/position, localized guide */
'use strict';
(() => {
  const KEY = 'shiftpay_profile_v1';
  const PHOTO_KEY = 'shiftpay_profile_photo_v1';
  const $ = id => document.getElementById(id);
  const fields = ['profileName','profileEmail','profileCountry','profileCompany','profilePosition'];
  const currencies = ['USD','EUR','GBP','MYR','IDR','SGD','AUD','CAD','NZD','INR','PHP','THB','JPY','CNY','KRW','AED','SAR','CHF','BRL','MXN','ZAR','NGN','BDT','PKR','VND'];
  const languages = ['en','ms','id','es','fr','zh','hi','ar'];
  const guides = {
    en:{title:'ShiftPay User Guide',intro:'A quick guide to using the main features.',steps:[
      'Home: view your saved earnings for today, this week and this month. Use Smart Clock to record clock-in and clock-out if available.',
      'Calculator: choose the work date and day type, enter start/end time, unpaid break, hourly rate and overtime multiplier. Tap Calculate Pay, check the breakdown, then Save Record.',
      'Attendance: open the calendar to review recorded work days, leave and medical leave. Calendar colours follow the saved day type.',
      'Work History: review, edit or delete saved records. Tap Export PDF to create a printable timesheet; on Android choose Save as PDF in the print menu.',
      'My Profile: add your personal details and company/position. Choose your language and currency. Your profile photo and details are stored on this device.',
      'Important: calculations are estimates. Confirm break rules, normal hours and overtime rates with your employment terms. Back up important records because browser data can be cleared.'
    ]},
    ms:{title:'Panduan Pengguna ShiftPay',intro:'Panduan ringkas menggunakan fungsi utama ShiftPay.',steps:[
      'Home: lihat jumlah pendapatan yang telah disimpan untuk hari ini, minggu ini dan bulan ini. Gunakan Smart Clock untuk merekod waktu masuk dan keluar jika tersedia.',
      'Calculator: pilih tarikh kerja dan jenis hari, masukkan waktu mula/tamat, rehat tanpa gaji, kadar sejam dan gandaan OT. Tekan Calculate Pay, semak pecahan gaji, kemudian Save Record.',
      'Attendance: buka kalendar untuk semak hari bekerja, cuti dan MC. Warna kalendar mengikut jenis hari yang disimpan.',
      'Work History: semak, edit atau padam rekod. Tekan Export PDF untuk menghasilkan timesheet; pada Android pilih Save as PDF dalam menu cetakan.',
      'My Profile: isi maklumat diri serta nama syarikat/jawatan. Pilih bahasa dan mata wang. Gambar dan maklumat profil disimpan dalam telefon ini.',
      'Penting: pengiraan ialah anggaran. Sahkan peraturan rehat, jam biasa dan kadar OT dengan kontrak kerja. Simpan salinan rekod penting kerana data pelayar boleh terpadam.'
    ]},
    id:{title:'Panduan Pengguna ShiftPay',intro:'Panduan singkat untuk menggunakan fitur utama.',steps:[
      'Home: lihat pendapatan tersimpan hari ini, minggu ini, dan bulan ini. Gunakan Smart Clock untuk mencatat waktu masuk dan keluar jika tersedia.',
      'Calculator: pilih tanggal dan jenis hari kerja, masukkan jam mulai/selesai, istirahat tanpa bayaran, tarif per jam, dan pengali lembur. Tekan Calculate Pay, periksa rincian, lalu Save Record.',
      'Attendance: buka kalender untuk melihat hari kerja, cuti, dan izin sakit. Warna kalender mengikuti jenis hari yang disimpan.',
      'Work History: tinjau, edit, atau hapus catatan. Tekan Export PDF untuk membuat timesheet; di Android pilih Save as PDF pada menu cetak.',
      'My Profile: isi data pribadi serta nama perusahaan/jabatan. Pilih bahasa dan mata uang. Foto dan data profil disimpan di perangkat ini.',
      'Penting: hasil perhitungan adalah perkiraan. Pastikan aturan istirahat, jam normal, dan tarif lembur sesuai perjanjian kerja. Simpan cadangan catatan penting.'
    ]},
    es:{title:'Guía de usuario de ShiftPay',intro:'Guía rápida de las funciones principales.',steps:[
      'Inicio: consulta los ingresos guardados de hoy, esta semana y este mes. Usa Smart Clock para registrar entrada y salida si está disponible.',
      'Calculadora: elige la fecha y el tipo de día; introduce horas de inicio y fin, descanso no pagado, tarifa por hora y multiplicador de horas extra. Pulsa Calculate Pay, revisa el desglose y guarda con Save Record.',
      'Asistencia: abre el calendario para revisar días trabajados, vacaciones y bajas médicas. Los colores reflejan el tipo de día guardado.',
      'Historial laboral: revisa, edita o elimina registros. Pulsa Export PDF para crear una hoja de horas; en Android elige Save as PDF en el menú de impresión.',
      'Mi perfil: añade tus datos y empresa/cargo. Elige idioma y moneda. La foto y los datos del perfil se guardan en este dispositivo.',
      'Importante: los cálculos son estimaciones. Confirma las reglas de descanso y horas extra de tu contrato.'
    ]},
    fr:{title:'Guide utilisateur ShiftPay',intro:'Guide rapide des principales fonctions.',steps:[
      'Accueil : consulte les revenus enregistrés pour aujourd’hui, cette semaine et ce mois-ci. Utilise Smart Clock pour enregistrer les heures d’arrivée et de départ si disponible.',
      'Calculateur : choisis la date et le type de journée, saisis les heures de début et de fin, la pause non payée, le taux horaire et le multiplicateur des heures supplémentaires. Appuie sur Calculate Pay, vérifie le détail puis Save Record.',
      'Présence : ouvre le calendrier pour consulter les jours travaillés, congés et arrêts maladie. Les couleurs correspondent au type de journée enregistré.',
      'Historique : consulte, modifie ou supprime les entrées. Appuie sur Export PDF pour créer une feuille de temps ; sur Android, choisis Save as PDF dans le menu d’impression.',
      'Mon profil : ajoute tes informations et ton entreprise/poste. Choisis la langue et la devise. La photo et le profil restent sur cet appareil.',
      'Important : les calculs sont des estimations. Vérifie les règles de pause et d’heures supplémentaires de ton contrat.'
    ]},
    zh:{title:'ShiftPay 使用指南',intro:'主要功能的快速使用说明。',steps:[
      '主页 Home：查看今天、本周和本月已保存的收入。如有 Smart Clock，可记录上班和下班时间。',
      '计算器 Calculator：选择工作日期和日期类型，输入开始/结束时间、无薪休息时间、时薪和加班倍数。点击 Calculate Pay 查看明细，再点击 Save Record 保存。',
      '考勤 Attendance：打开日历查看工作日、休假和病假。日历颜色对应已保存的日期类型。',
      '工作记录 Work History：查看、编辑或删除记录。点击 Export PDF 生成工时表；在 Android 打印菜单中选择 Save as PDF。',
      '个人资料 My Profile：填写个人资料、公司和职位，选择语言及货币。照片和资料保存在本设备。',
      '注意：计算结果仅供估算，请按照雇佣合同确认休息时间和加班规则。'
    ]},
    hi:{title:'ShiftPay उपयोगकर्ता मार्गदर्शिका',intro:'मुख्य सुविधाओं का संक्षिप्त परिचय।',steps:[
      'Home: आज, इस सप्ताह और इस महीने की सेव की गई कमाई देखें। उपलब्ध होने पर Smart Clock से आने और जाने का समय दर्ज करें।',
      'Calculator: कार्य तिथि और दिन का प्रकार चुनें; शुरू/समाप्ति समय, बिना वेतन का ब्रेक, प्रति घंटे की दर और ओवरटाइम गुणक भरें। Calculate Pay दबाएँ, विवरण जाँचें और Save Record करें।',
      'Attendance: कैलेंडर में कार्य दिवस, छुट्टी और बीमारी की छुट्टी देखें। रंग सेव किए गए दिन के प्रकार को दिखाते हैं।',
      'Work History: रिकॉर्ड देखें, संपादित करें या हटाएँ। Export PDF से टाइमशीट बनाएँ; Android प्रिंट मेनू में Save as PDF चुनें।',
      'My Profile: व्यक्तिगत जानकारी, कंपनी और पद भरें। भाषा और मुद्रा चुनें। फोटो और प्रोफ़ाइल इसी डिवाइस पर सेव होते हैं।',
      'ध्यान दें: गणना अनुमान है। अपने रोजगार अनुबंध में ब्रेक और ओवरटाइम नियम जाँचें।'
    ]},
    ar:{title:'دليل مستخدم ShiftPay',intro:'دليل سريع لاستخدام الوظائف الرئيسية.',steps:[
      'الرئيسية Home: اعرض الأرباح المحفوظة لليوم وهذا الأسبوع وهذا الشهر. استخدم Smart Clock لتسجيل وقت الحضور والانصراف إذا كان متاحاً.',
      'الحاسبة Calculator: اختر تاريخ العمل ونوع اليوم، ثم أدخل وقت البداية والنهاية والاستراحة غير المدفوعة والأجر بالساعة ومضاعف العمل الإضافي. اضغط Calculate Pay لمراجعة التفاصيل ثم Save Record للحفظ.',
      'الحضور Attendance: افتح التقويم لمراجعة أيام العمل والإجازات والإجازات المرضية. تعكس الألوان نوع اليوم المحفوظ.',
      'سجل العمل Work History: راجع السجلات أو عدّلها أو احذفها. اضغط Export PDF لإنشاء كشف ساعات؛ في Android اختر Save as PDF من قائمة الطباعة.',
      'ملفي الشخصي My Profile: أضف بياناتك واسم الشركة والمسمى الوظيفي، واختر اللغة والعملة. تُحفظ الصورة والبيانات على هذا الجهاز.',
      'مهم: النتائج تقديرية. تحقق من قواعد الاستراحة والعمل الإضافي في عقد العمل.'
    ]}
  };
  function readProfile() {
    try { const d=JSON.parse(localStorage.getItem(KEY)||'{}'); return d&&typeof d==='object'?d:{}; }
    catch (_) { return {}; }
  }
  function showPhoto(data) {
    const preview=$('profilePhotoPreview');
    const avatar=$('openProfile');
    if (preview) { preview.src=data||''; preview.style.display=data?'block':'none'; }
    if (avatar) {
      avatar.innerHTML=data?'<img alt="" src="'+data+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">':'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.2"></circle><path d="M5.5 19.2c.8-3.2 3.1-4.8 6.5-4.8s5.7 1.6 6.5 4.8"></path></svg>';
      avatar.setAttribute('aria-label',data?'Open My Profile':'Open My Profile');
    }
  }
  function fill(data) {
    fields.forEach(id=>{ if($(id)) $(id).value=data[id]||''; });
    const lang=languages.includes(localStorage.getItem('shiftpay_language'))?localStorage.getItem('shiftpay_language'):'en';
    const cur=currencies.includes(localStorage.getItem('shiftpay_last_currency'))?localStorage.getItem('shiftpay_last_currency'):'MYR';
    if($('profileLanguage')) $('profileLanguage').value=lang;
    if($('profileCurrency')) $('profileCurrency').value=cur;
    let photo=''; try { photo=localStorage.getItem(PHOTO_KEY)||''; } catch(_){}
    showPhoto(photo);
    renderGuide(lang);
  }
  function renderGuide(lang) {
    const g=guides[lang]||guides.en;
    if($('profileGuideTitle')) $('profileGuideTitle').textContent=g.title;
    if($('profileGuideIntro')) $('profileGuideIntro').textContent=g.intro;
    const list=$('profileGuideSteps');
    if(list) {
      list.replaceChildren();
      g.steps.forEach(step=>{ const li=document.createElement('li'); li.textContent=step; list.appendChild(li); });
    }
    const apkText={
      en:['Get ShiftPay for Android','The Android APK is not published yet. The download will be enabled after a signed release is ready.'],
      ms:['Dapatkan ShiftPay untuk Android','Fail APK Android belum diterbitkan. Muat turun akan diaktifkan selepas keluaran bertandatangan siap.'],
      id:['Dapatkan ShiftPay untuk Android','File APK Android belum diterbitkan. Unduhan akan diaktifkan setelah rilis bertanda tangan siap.'],
      es:['Obtener ShiftPay para Android','El APK de Android aún no está publicado. La descarga se activará cuando esté listo.'],
      fr:['Obtenir ShiftPay pour Android','Le fichier APK Android n’est pas encore publié. Le téléchargement sera activé lorsqu’il sera prêt.'],
      zh:['获取 Android 版 ShiftPay','Android APK 尚未发布。安装包准备好后将启用下载。'],
      hi:['Android के लिए ShiftPay प्राप्त करें','Android APK अभी प्रकाशित नहीं है। तैयार होने पर डाउनलोड सक्षम होगा।'],
      ar:['احصل على ShiftPay لنظام Android','ملف APK غير منشور بعد. سيتم تفعيل التنزيل عند جاهزيته.']
    }[lang]||['Get ShiftPay for Android','The Android APK is not published yet.'];
    if($('apkTitle')) $('apkTitle').textContent=apkText[0];
    if($('apkDescription')) $('apkDescription').textContent=apkText[1];
    if($('downloadApk')) $('downloadApk').textContent=({ms:'APK Android belum tersedia',id:'APK Android belum tersedia',es:'APK de Android no disponible',fr:'APK Android indisponible',zh:'Android APK 暂未提供',hi:'Android APK अभी उपलब्ध नहीं है',ar:'تنزيل ShiftPay APK',en:'Android APK not available yet'})[lang]||'Download ShiftPay APK';
  }
  function save() {
    const data={};
    fields.forEach(id=>{data[id]=$(id)?.value.trim()||'';});
    try {
      localStorage.setItem(KEY,JSON.stringify(data));
      const lang=$('profileLanguage')?.value||'en';
      const cur=$('profileCurrency')?.value||'MYR';
      if($('language')) { $('language').value=lang; $('language').dispatchEvent(new Event('change')); }
      else localStorage.setItem('shiftpay_language',lang);
      if($('currency')) { $('currency').value=cur; $('currency').dispatchEvent(new Event('change')); }
      else localStorage.setItem('shiftpay_last_currency',cur);
      renderGuide(lang);
      if($('profileMessage')) $('profileMessage').textContent='Profile saved on this device.';
    } catch (_) {
      if($('profileMessage')) $('profileMessage').textContent='Unable to save. Device storage may be full.';
    }
  }
  function loadPhoto(file) {
    if(!file) return;
    if(!file.type.startsWith('image/')) { alert('Please choose an image file.'); return; }
    const reader=new FileReader();
    reader.onload=()=>{
      const img=new Image();
      img.onload=()=>{
        const max=480, scale=Math.min(1,max/Math.max(img.width,img.height));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(img.width*scale));
        canvas.height=Math.max(1,Math.round(img.height*scale));
        const ctx=canvas.getContext('2d');
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const data=canvas.toDataURL('image/jpeg',0.78);
        try { localStorage.setItem(PHOTO_KEY,data); showPhoto(data); }
        catch(_) { alert('Photo is too large for this device storage. Please choose another photo.'); }
      };
      img.onerror=()=>alert('Unable to read this image.');
      img.src=reader.result;
    };
    reader.onerror=()=>alert('Unable to open the selected photo.');
    reader.readAsDataURL(file);
  }
  function init() {
    if($('profileCurrency')&&!$('profileCurrency').options.length) {
      currencies.forEach(code=>{const o=document.createElement('option');o.value=code;o.textContent=code;$('profileCurrency').appendChild(o);});
    }
    fill(readProfile());
    $('openProfile')?.addEventListener('click',()=>{fill(readProfile());window.shiftPayShowPage?.('profile');});
    $('profileBack')?.addEventListener('click',()=>window.shiftPayShowPage?.('home'));
    $('profileSave')?.addEventListener('click',save);
    $('profilePhoto')?.addEventListener('change',e=>loadPhoto(e.target.files?.[0]));
    $('profilePhotoRemove')?.addEventListener('click',()=>{
      try { localStorage.removeItem(PHOTO_KEY); } catch(_){}
      if($('profilePhoto')) $('profilePhoto').value='';
      showPhoto('');
    });
    $('profileLanguage')?.addEventListener('change',e=>renderGuide(e.target.value));
    $('profileReset')?.addEventListener('click',()=>{
      if(!confirm('Clear your profile details and photo only? Work History and Attendance records will stay unchanged.')) return;
      try { localStorage.removeItem(KEY); localStorage.removeItem(PHOTO_KEY); } catch(_){}
      fill({});
      if($('profileMessage')) $('profileMessage').textContent='Profile details and photo cleared. Work records are unchanged.';
    });
    const style=document.createElement('style');
    style.textContent='.avatar{border:0;color:#071832;font-size:19px;cursor:pointer;flex:0 0 40px;overflow:hidden;padding:0}.avatar:focus-visible{outline:2px solid var(--green);outline-offset:3px}';
    document.head.appendChild(style);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
  else init();
})();
