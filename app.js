/* ShiftPay Global Calculator, Languages, Currencies & Editable Records */
'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'shiftpay_records';
  const LANG_KEY = 'shiftpay_language';
  const CUR_KEY = 'shiftpay_last_currency';

  const currencies = [
    'USD','EUR','GBP','MYR','IDR','SGD','AUD','CAD','NZD','INR',
    'PHP','THB','JPY','CNY','KRW','AED','SAR','CHF','BRL','MXN',
    'ZAR','NGN','BDT','PKR','VND','HKD','TWD','BND','TRY','RUB',
    'PLN','SEK','NOK','DKK','ISK','CZK','HUF','RON','ILS','KWD',
    'QAR','OMR','BHD','EGP','KES','GHS','LKR','NPR','MMK','KHR',
    'LAK','MOP','MUR','FJD','XOF','XAF'
  ];

  const languages = {
    en: {
      language:'Language', currency:'Currency',
      calculate:'Calculate Pay', save:'Save Record', update:'Update Record',
      reset:'Reset', edit:'Edit', delete:'Delete',
      date:'WORK DATE', rate:'HOURLY RATE', start:'START TIME',
      end:'END TIME', break:'UNPAID BREAK (HOURS)',
      regular:'REGULAR HOURS / DAY', ot:'OVERTIME MULTIPLIER',
      note:'NOTE (OPTIONAL)', rateEdit:'Edit', rateSave:'Save', breakEdit:'Edit', breakSave:'Save', calculator:'Salary Calculator',
      estimated:'Estimated Daily Pay', worked:'Hours Worked',
      regularPay:'Regular Pay', otHours:'Overtime Hours',
      otPay:'Overtime Pay', history:'Work History',
      noRecords:'No saved records yet',
      confirmDelete:'Delete this record permanently?',
      saved:'Record saved successfully!',
      updated:'Record updated successfully!',
      deleted:'Record deleted.',
      check:'Please check the values.',
      chooseDate:'Please choose a work date.',
      cancelEdit:'Editing cancelled.',
      disclaimer:'Estimate only. Use the regular hours and overtime multiplier from your employment terms.',
      dashboard:'Recent Records'
    },
    ms: {
      language:'Bahasa', currency:'Mata Wang',
      calculate:'Kira Gaji', save:'Simpan Rekod', update:'Kemaskini Rekod',
      reset:'Set Semula', edit:'Edit', delete:'Padam',
      date:'TARIKH KERJA', rate:'KADAR SEJAM', start:'WAKTU MASUK',
      end:'WAKTU KELUAR', break:'REHAT TANPA GAJI (JAM)',
      regular:'JAM BIASA / HARI', ot:'PENGGANDA OT',
      note:'CATATAN (PILIHAN)', calculator:'Kalkulator Gaji',
      estimated:'Anggaran Gaji Harian', worked:'Jumlah Jam Kerja',
      regularPay:'Gaji Biasa', otHours:'Jam OT',
      otPay:'Bayaran OT', history:'Sejarah Kerja',
      noRecords:'Belum ada rekod disimpan',
      confirmDelete:'Padam rekod ini secara kekal?',
      saved:'Rekod berjaya disimpan!',
      updated:'Rekod berjaya dikemaskini!',
      deleted:'Rekod telah dipadam.',
      check:'Sila semak nilai yang dimasukkan.',
      chooseDate:'Sila pilih tarikh kerja.',
      cancelEdit:'Edit dibatalkan.',
      disclaimer:'Anggaran sahaja. Gunakan jam biasa dan pengganda OT mengikut syarat pekerjaan anda.',
      dashboard:'Rekod Terkini'
    },
    id: {
      language:'Bahasa', currency:'Mata Uang',
      calculate:'Hitung Gaji', save:'Simpan Catatan', update:'Perbarui Catatan',
      reset:'Atur Ulang', edit:'Edit', delete:'Hapus',
      date:'TANGGAL KERJA', rate:'TARIF PER JAM', start:'JAM MASUK',
      end:'JAM KELUAR', break:'ISTIRAHAT TANPA BAYAR (JAM)',
      regular:'JAM NORMAL / HARI', ot:'PENGALI LEMBUR',
      note:'CATATAN (OPSIONAL)', calculator:'Kalkulator Gaji',
      estimated:'Perkiraan Gaji Harian', worked:'Total Jam Kerja',
      regularPay:'Gaji Normal', otHours:'Jam Lembur',
      otPay:'Bayaran Lembur', history:'Riwayat Kerja',
      noRecords:'Belum ada catatan', confirmDelete:'Hapus catatan ini?',
      saved:'Catatan berhasil disimpan!', updated:'Catatan berhasil diperbarui!',
      deleted:'Catatan dihapus.', check:'Periksa nilai yang dimasukkan.',
      chooseDate:'Pilih tanggal kerja.', cancelEdit:'Edit dibatalkan.',
      disclaimer:'Hanya perkiraan. Gunakan jam normal dan pengali lembur sesuai ketentuan kerja.',
      dashboard:'Catatan Terbaru'
    },
    es: {
      language:'Idioma', currency:'Moneda',
      calculate:'Calcular salario', save:'Guardar registro', update:'Actualizar registro',
      reset:'Restablecer', edit:'Editar', delete:'Eliminar',
      date:'FECHA DE TRABAJO', rate:'TARIFA POR HORA',
      start:'HORA DE ENTRADA', end:'HORA DE SALIDA',
      break:'DESCANSO NO PAGADO (HORAS)',
      regular:'HORAS NORMALES / DÍA', ot:'MULTIPLICADOR DE HORAS EXTRA',
      note:'NOTA (OPCIONAL)', calculator:'Calculadora salarial',
      estimated:'Salario diario estimado', worked:'Horas trabajadas',
      regularPay:'Pago normal', otHours:'Horas extra', otPay:'Pago de horas extra',
      history:'Historial laboral', noRecords:'No hay registros',
      confirmDelete:'¿Eliminar este registro?', saved:'Registro guardado.',
      updated:'Registro actualizado.', deleted:'Registro eliminado.',
      check:'Compruebe los valores.', chooseDate:'Seleccione una fecha.',
      cancelEdit:'Edición cancelada.', disclaimer:'Solo estimación.',
      dashboard:'Registros recientes'
    },
    fr: {
      language:'Langue', currency:'Devise',
      calculate:'Calculer le salaire', save:'Enregistrer', update:'Modifier le registre',
      reset:'Réinitialiser', edit:'Modifier', delete:'Supprimer',
      date:'DATE DE TRAVAIL', rate:'TAUX HORAIRE',
      start:'HEURE DE DÉBUT', end:'HEURE DE FIN',
      break:'PAUSE NON PAYÉE (HEURES)',
      regular:'HEURES NORMALES / JOUR', ot:'MULTIPLICATEUR SUPPLÉMENTAIRE',
      note:'NOTE (FACULTATIVE)', calculator:'Calculateur de salaire',
      estimated:'Salaire journalier estimé', worked:'Heures travaillées',
      regularPay:'Salaire normal', otHours:'Heures supplémentaires',
      otPay:'Paiement supplémentaire', history:'Historique',
      noRecords:'Aucun enregistrement', confirmDelete:'Supprimer ce registre ?',
      saved:'Enregistrement sauvegardé.', updated:'Enregistrement modifié.',
      deleted:'Enregistrement supprimé.', check:'Vérifiez les valeurs.',
      chooseDate:'Choisissez une date.', cancelEdit:'Modification annulée.',
      disclaimer:'Estimation uniquement.', dashboard:'Enregistrements récents'
    },
    zh: {
      language:'语言', currency:'货币',
      calculate:'计算工资', save:'保存记录', update:'更新记录',
      reset:'重置', edit:'编辑', delete:'删除',
      date:'工作日期', rate:'每小时工资', start:'开始时间',
      end:'结束时间', break:'无薪休息（小时）',
      regular:'每日正常工时', ot:'加班倍数', note:'备注（可选）',
      calculator:'工资计算器', estimated:'预计每日工资',
      worked:'工作时数', regularPay:'正常工资',
      otHours:'加班时数', otPay:'加班工资',
      history:'工作记录', noRecords:'暂无记录',
      confirmDelete:'确定删除此记录？', saved:'记录已保存。',
      updated:'记录已更新。', deleted:'记录已删除。',
      check:'请检查输入数值。', chooseDate:'请选择工作日期。',
      cancelEdit:'已取消编辑。', disclaimer:'仅供估算。',
      dashboard:'最近记录'
    },
    hi: {
      language:'भाषा', currency:'मुद्रा',
      calculate:'वेतन गणना', save:'रिकॉर्ड सहेजें', update:'रिकॉर्ड अपडेट करें',
      reset:'रीसेट', edit:'संपादित करें', delete:'हटाएं',
      date:'कार्य तिथि', rate:'प्रति घंटे की दर',
      start:'शुरू समय', end:'समाप्ति समय',
      break:'अवैतनिक ब्रेक (घंटे)', regular:'सामान्य घंटे / दिन',
      ot:'ओवरटाइम गुणक', note:'नोट (वैकल्पिक)',
      calculator:'वेतन कैलकुलेटर', estimated:'अनुमानित दैनिक वेतन',
      worked:'काम के घंटे', regularPay:'सामान्य वेतन',
      otHours:'ओवरटाइम घंटे', otPay:'ओवरटाइम भुगतान',
      history:'कार्य इतिहास', noRecords:'कोई रिकॉर्ड नहीं',
      confirmDelete:'क्या यह रिकॉर्ड हटाना है?', saved:'रिकॉर्ड सहेजा गया।',
      updated:'रिकॉर्ड अपडेट किया गया।', deleted:'रिकॉर्ड हटा दिया गया।',
      check:'कृपया मान जांचें।', chooseDate:'कार्य तिथि चुनें।',
      cancelEdit:'संपादन रद्द।', disclaimer:'केवल अनुमान।',
      dashboard:'हाल के रिकॉर्ड'
    },
    ar: {
      language:'اللغة', currency:'العملة',
      calculate:'احسب الراتب', save:'حفظ السجل', update:'تحديث السجل',
      reset:'إعادة تعيين', edit:'تعديل', delete:'حذف',
      date:'تاريخ العمل', rate:'الأجر بالساعة', start:'وقت البدء',
      end:'وقت الانتهاء', break:'استراحة غير مدفوعة (ساعات)',
      regular:'الساعات العادية / اليوم', ot:'مضاعف العمل الإضافي',
      note:'ملاحظة (اختياري)', calculator:'حاسبة الراتب',
      estimated:'الراتب اليومي التقديري', worked:'ساعات العمل',
      regularPay:'الأجر العادي', otHours:'ساعات إضافية',
      otPay:'أجر إضافي', history:'سجل العمل',
      noRecords:'لا توجد سجلات', confirmDelete:'هل تريد حذف هذا السجل؟',
      saved:'تم حفظ السجل.', updated:'تم تحديث السجل.',
      deleted:'تم حذف السجل.', check:'يرجى مراجعة القيم.',
      chooseDate:'يرجى اختيار تاريخ العمل.', cancelEdit:'تم إلغاء التعديل.',
      disclaimer:'تقدير فقط.', dashboard:'السجلات الأخيرة'
    }
  };

  let records = [];
  let editingId = null;
  let current = null;
  let breakManualOverride = false;

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    records = Array.isArray(saved) ? saved : [];
  } catch (_) {
    records = [];
  }

  const language = () =>
    $('language')?.value || localStorage.getItem(LANG_KEY) || 'en';

  const t = key =>
    (languages[language()] || languages.en)[key] || languages.en[key] || key;

  const currency = () =>
    $('currency')?.value || localStorage.getItem(CUR_KEY) || 'MYR';

  function locale() {
    return ({
      en:'en-US', ms:'ms-MY', id:'id-ID', es:'es-ES',
      fr:'fr-FR', zh:'zh-CN', hi:'hi-IN', ar:'ar-SA'
    })[language()] || 'en-US';
  }

  function money(value, code = currency()) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    try {
      return new Intl.NumberFormat(locale(), {
        style:'currency', currency:code,
        minimumFractionDigits:2, maximumFractionDigits:2
      }).format(n);
    } catch (_) {
      return `${code} ${n.toFixed(2)}`;
    }
  }

  function localDateString(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth()+1).padStart(2,'0');
    const d = String(date.getDate()).padStart(2,'0');
    return `${y}-${m}-${d}`;
  }

  function timeMinutes(value) {
    if (!value) return NaN;
    const [h,m] = value.split(':').map(Number);
    return h*60+m;
  }

  function addGlobalControls() {
    const header = document.querySelector('.top > div:last-child');
    if (!header || $('spGlobalSettings')) return;

    const box = document.createElement('div');
    box.id = 'spGlobalSettings';
    box.innerHTML = `
      <label>
        <span id="spLanguageLabel">Language</span>
        <select id="language" aria-label="Language">
          <option value="en">English</option>
          <option value="ms">Bahasa Melayu</option>
          <option value="id">Bahasa Indonesia</option>
          <option value="es">Español</option>
          <option value="fr">Français</option>
          <option value="zh">中文</option>
          <option value="hi">हिन्दी</option>
          <option value="ar">العربية</option>
        </select>
      </label>
      <label>
        <span id="spCurrencyLabel">Currency</span>
        <select id="currency" aria-label="Currency"></select>
      </label>`;

    const eye = $('financeEye');
    header.insertBefore(box, eye || header.firstChild);

    const style = document.createElement('style');
    style.textContent = `
      #spGlobalSettings{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
      #spGlobalSettings label{display:grid;gap:3px;color:#a9c2aa;font-size:9px;font-weight:700}
      #spGlobalSettings select{max-width:120px;width:100%;background:#101b13;color:#effff4;border:1px solid #405b43;border-radius:8px;padding:7px;font-size:11px}
      .sp-record-actions{display:flex;gap:5px;flex-wrap:wrap}
      .sp-record-actions button{border:1px solid #526c48;border-radius:7px;padding:6px 9px;font-size:10px;font-weight:700;background:#172519;color:#eaffdf}
      .sp-record-actions .sp-delete{border-color:#8b4242;background:#321717;color:#ffdede}
      .sp-record-actions .sp-edit{background:#243b20}
      .sp-editing{outline:2px solid #b7ff78;outline-offset:3px}
      @media(max-width:600px){#spGlobalSettings{width:100%;order:3}#spGlobalSettings label{flex:1}#spGlobalSettings select{max-width:none}}
    `;
    document.head.appendChild(style);

    currencies.forEach(code => {
      const option = document.createElement('option');
      option.value = code;
      option.textContent = code;
      $('currency').appendChild(option);
    });

    $('language').value = languages[localStorage.getItem(LANG_KEY)]
      ? localStorage.getItem(LANG_KEY) : 'en';

    const oldCurrency = localStorage.getItem(CUR_KEY) || 'MYR';
    $('currency').value = currencies.includes(oldCurrency) ? oldCurrency : 'MYR';

    $('language').addEventListener('change', () => {
      try { localStorage.setItem(LANG_KEY, language()); } catch (_) {}
      applyLanguage();
      calc();
      render();
    });

    $('currency').addEventListener('change', () => {
      try { localStorage.setItem(CUR_KEY, currency()); } catch (_) {}
      calc();
      render();
    });
  }

  function applyLanguage() {
    const set = (selector, value) => {
      const el = document.querySelector(selector);
      if (el) el.textContent = value;
    };

    set('#calculatorCard .section-head h2', t('calculator'));
    set('#calculate', t('calculate'));
    set('#save', editingId === null ? t('save') : t('update'));
    set('#reset', t('reset'));
    set('#historySection .section-head h2', t('history'));
    set('#spLanguageLabel', t('language'));
    set('#spCurrencyLabel', t('currency'));

    const labels = {
      workDate:'date', hourlyRate:'rate', startTime:'start',
      endTime:'end', breakHours:'break', regularHours:'regular',
      otMultiplier:'ot', note:'note'
    };

    Object.entries(labels).forEach(([id,key]) => {
      const label = document.querySelector(`label[for="${id}"]`);
      if (label) label.textContent = t(key);
    });

    const resultLabels = {
      totalPay:'estimated', hoursWorked:'worked',
      regularPay:'regularPay', overtimeHours:'otHours',
      overtimePay:'otPay'
    };

    Object.entries(resultLabels).forEach(([id,key]) => {
      const el = $(id);
      const parent = el?.parentElement;
      const small = parent?.querySelector('small');
      if (small) small.textContent = t(key);
    });

    document.documentElement.lang = language();
    document.documentElement.dir = language() === 'ar' ? 'rtl' : 'ltr';
  }

  function autoBreakHours(start, end) {
    // 1 hour for regular shifts; 2 hours for shifts from 9 PM through 8 AM.
    return start >= 21 * 60 && end <= 8 * 60 ? 2 : 1;
  }

  function calc() {
    const dayStatus = $('dayStatus')?.value || 'Work';
    const start = timeMinutes($('startTime')?.value);
    const end = timeMinutes($('endTime')?.value);
    const rate = Number($('hourlyRate')?.value);
    const breakField = $('breakHours');
    if (!breakManualOverride) {
      const automaticBreak = autoBreakHours(start, end);
      if (breakField) breakField.value = String(automaticBreak);
    }
    const breakHoursInput = Number(breakField?.value || 0);
    const breakMinutes = breakHoursInput * 60;
    const regularLimit = Number($('regularHours')?.value);
    let multiplier = Number($('otMultiplier')?.value);

    if ([start,end,rate,breakMinutes,regularLimit,multiplier].some(v =>
      !Number.isFinite(v)) ||
      rate < 0 || breakMinutes < 0 ||
      regularLimit < 0 || multiplier < 1) {
      return null;
    }

    if (window.shiftPayPremiumActive && $('workDate')?.value) {
      const day = new Date(`${$('workDate').value}T12:00:00`).getDay();
      multiplier = day === 0 ? 2 : 1.5;
      $('otMultiplier').value = String(multiplier);
      $('otMultiplier').readOnly = true;
    } else if ($('otMultiplier')) {
      $('otMultiplier').readOnly = false;
    }

    let minutes = 0;
    if (dayStatus === 'Work') {
      minutes = end - start;
      if (minutes < 0) minutes += 1440;
      if (breakMinutes > minutes) return null;
      minutes -= breakMinutes;
    }
    const hours = minutes / 60;
    const regular = Math.min(hours, regularLimit);
    const ot = Math.max(0, hours - regularLimit);
    const paidDayStatus = ['Paid Leave','MC Paid','Public Holiday (Paid)'].includes(dayStatus);
    const regularPay = paidDayStatus ? regularLimit * rate : regular * rate;
    const otPay = ot * rate * multiplier;

    current = {
      status:dayStatus,
      hours, regular, ot, regularPay, otPay,
      total:regularPay+otPay,
      hourlyRate:rate,
      otMultiplier:multiplier,
      breakHours:breakHoursInput,
      breakMinutes,
      regularHours:regularLimit,
      startTime:$('startTime').value,
      endTime:$('endTime').value
    };

    try {
      localStorage.setItem('shiftpay_last_hourly_rate', String(rate));
      localStorage.setItem('shiftpay_last_regular_hours', String(regularLimit));
      localStorage.setItem('shiftpay_last_ot_multiplier', String(multiplier));
      localStorage.setItem(CUR_KEY, currency());
    } catch (_) {}

    $('totalPay').textContent = money(current.total);
    $('hoursWorked').textContent = `${hours.toFixed(2)} h`;
    $('regularPay').textContent = money(regularPay);
    $('overtimeHours').textContent = `${ot.toFixed(2)} h`;
    $('overtimePay').textContent = money(otPay);

    return current;
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(records));
      window.dispatchEvent(new Event('shiftpay-records-updated'));
      render();
    } catch (_) {
      alert('Unable to save. Your device storage may be full.');
    }
  }

  function makeActionButtons(record) {
    const box = document.createElement('div');
    box.className = 'sp-record-actions';

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'sp-edit';
    edit.textContent = t('edit');
    edit.onclick = () => editRecord(record.id);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'sp-delete';
    del.textContent = t('delete');
    del.onclick = () => deleteRecord(record.id);

    box.append(edit,del);
    return box;
  }

  function editRecord(id) {
    const r = records.find(x => String(x.id) === String(id));
    if (!r) return;

    editingId = r.id;

    $('workDate').value = r.date || localDateString();
    if ($('dayStatus')) $('dayStatus').value = ({'Leave':'Unpaid Leave','MC':'MC Unpaid'})[r.status] || r.status || 'Work';
    $('hourlyRate').value = r.hourlyRate ?? '';
    setRateLocked(true);
    $('startTime').value = r.startTime || '';
    $('endTime').value = r.endTime || '';
    $('breakHours').value = r.breakHours !== undefined
      ? Number(r.breakHours)
      : Number(r.breakMinutes || 0) / 60;
    breakManualOverride = true;
    setBreakLocked(true);
    $('regularHours').value = r.regularHours ?? 8;
    $('otMultiplier').value = r.otMultiplier ?? 1.5;
    $('note').value = r.note || '';

    if ($('currency')) {
      $('currency').value = currencies.includes(r.currency) ? r.currency : 'MYR';
    }

    applyLanguage();
    calc();

    $('save').textContent = t('update');
    $('calculatorCard').classList.add('sp-editing');
    window.shiftPayShowPage?.('calculator');
    $('calculatorCard').scrollIntoView({behavior:'smooth',block:'start'});
  }

  function cancelEdit() {
    editingId = null;
    $('save').textContent = t('save');
    $('calculatorCard')?.classList.remove('sp-editing');
  }

  function deleteRecord(id) {
    if (!confirm(t('confirmDelete'))) return;

    records = records.filter(r => String(r.id) !== String(id));

    if (String(editingId) === String(id)) {
      cancelEdit();
    }

    persist();
    alert(t('deleted'));
  }

  function renderDashboardEarnings() {
    const today = localDateString();
    const now = new Date();
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const day = (weekStart.getDay() + 6) % 7;
    weekStart.setDate(weekStart.getDate() - day);
    const weekStartKey = localDateString(weekStart);
    const monthKey = today.slice(0, 7);

    const sumByCurrency = list => {
      const totals = new Map();
      list.forEach(record => {
        const code = String(record.currency || 'MYR').toUpperCase();
        const amount = Number(record.total ?? record.totalPay ?? 0);
        if (!Number.isFinite(amount)) return;
        totals.set(code, (totals.get(code) || 0) + amount);
      });
      if (!totals.size) return money(0, currency());
      return Array.from(totals.entries())
        .sort((a,b) => a[0].localeCompare(b[0]))
        .map(([code,total]) => money(total, code))
        .join(' · ');
    };

    const todayRecords = records.filter(r => r.date === today);
    const weekRecords = records.filter(r =>
      r.date && r.date >= weekStartKey && r.date <= today
    );
    const monthRecords = records.filter(r =>
      typeof r.date === 'string' && r.date.startsWith(monthKey)
    );

    if ($('dashTodayPay')) $('dashTodayPay').textContent = sumByCurrency(todayRecords);
    if ($('dashWeekPay')) $('dashWeekPay').textContent = sumByCurrency(weekRecords);
    if ($('dashMonthPay')) $('dashMonthPay').textContent = sumByCurrency(monthRecords);
  }

  function render() {
    renderDashboardEarnings();
    const sorted = records.slice().sort((a,b) =>
      String(a.date || '').localeCompare(String(b.date || '')) ||
      Number(a.savedAt ? new Date(a.savedAt).getTime() : a.id) -
      Number(b.savedAt ? new Date(b.savedAt).getTime() : b.id)
    );
    const body = $('historyBody');
    if (body) {
      body.replaceChildren();
      if (!sorted.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 7;
        td.textContent = t('noRecords');
        tr.appendChild(td);
        body.appendChild(tr);
      }
      sorted.forEach(r => {
        const tr = document.createElement('tr');
        const status = ({
          'Work':'Work','Paid Leave':'Paid Leave','Unpaid Leave':'Unpaid Leave',
          'MC Paid':'MC (Paid)','MC Unpaid':'MC (Unpaid)','Absent':'Absent',
          'Rest Day':'Rest Day','Public Holiday (Paid)':'Public Holiday (Paid)',
          'Leave':'Unpaid Leave','MC':'MC (Unpaid)'
        })[r.status || 'Work'] || (r.status || 'Work');
        const values = [
          r.date || '-', r.startTime || r.clockIn || '—', r.endTime || r.clockOut || '—',
          `${Number(r.hours || 0).toFixed(2)} h` +
            (Number(r.ot || 0) > 0 ? ` + ${Number(r.ot).toFixed(2)} OT` : ''),
          status
        ];
        values.forEach(value => {
          const td = document.createElement('td');
          td.textContent = value;
          tr.appendChild(td);
        });
        const note = document.createElement('td');
        const noteText = document.createElement('div');
        noteText.textContent = r.note || '—';
        note.appendChild(noteText);
        const actions = makeActionButtons(r);
        actions.style.marginTop = '6px';
        note.appendChild(actions);
        tr.appendChild(note);
        const pay = document.createElement('td');
        pay.textContent = money(r.total, r.currency || 'MYR');
        tr.appendChild(pay);
        body.appendChild(tr);
      });
    }


    const month = localDateString().slice(0,7);
    const monthly = records.filter(r => r.date?.startsWith(month));
    const sameCurrency = monthly.filter(r =>
      (r.currency || 'MYR') === currency()
    );

    if ($('monthDays')) $('monthDays').textContent =
      new Set(monthly.map(r => r.date)).size;

    if ($('monthHours')) $('monthHours').textContent =
      monthly.reduce((s,r) => s + Number(r.hours || 0),0).toFixed(2) + ' h';

    if ($('monthPay')) $('monthPay').textContent =
      money(sameCurrency.reduce((s,r) => s + Number(r.total || 0),0));
  }

  function saveRecord() {
    const result = calc();

    if (!result) {
      alert(t('check'));
      return;
    }

    const date = $('workDate').value;

    if (!date) {
      alert(t('chooseDate'));
      return;
    }

    const record = {
      id:editingId ?? Date.now(),
      date,
      status:$('dayStatus')?.value || 'Work',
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
      breakMinutes:result.breakMinutes,
      startTime:result.startTime,
      endTime:result.endTime,
      currency:currency(),
      note:$('note').value.trim(),
      savedAt:new Date().toISOString()
    };

    const index = records.findIndex(r =>
      String(r.id) === String(editingId)
    );

    if (index >= 0) {
      records[index] = {...records[index], ...record};
    } else {
      records.push(record);
    }

    const wasEditing = editingId !== null;
    cancelEdit();
    setRateLocked(true);
    persist();

    $('note').value = '';
    alert(wasEditing ? t('updated') : t('saved'));
  }

  function setRateLocked(locked) {
    const field = $('hourlyRate');
    const button = $('rateEditButton');
    if (!field || !button) return;
    field.readOnly = Boolean(locked);
    button.textContent = locked ? t('rateEdit') : t('rateSave');
    button.setAttribute('aria-label', locked ? 'Edit hourly rate' : 'Save hourly rate');
  }

  function toggleRateEdit() {
    const field = $('hourlyRate');
    if (!field) return;
    if (field.readOnly) {
      setRateLocked(false);
      field.focus();
      return;
    }
    const value = Number(field.value);
    if (!Number.isFinite(value) || value <= 0) {
      alert(t('check'));
      field.focus();
      return;
    }
    try { localStorage.setItem('shiftpay_last_hourly_rate', String(value)); } catch (_) {}
    setRateLocked(true);
    calc();
  }

  function setBreakLocked(locked) {
    const field = $('breakHours');
    const button = $('breakEditButton');
    if (!field || !button) return;
    field.readOnly = Boolean(locked);
    button.textContent = locked ? t('breakEdit') : t('breakSave');
    button.setAttribute('aria-label', locked ? 'Edit unpaid break' : 'Save unpaid break');
  }

  function toggleBreakEdit() {
    const field = $('breakHours');
    if (!field) return;
    if (field.readOnly) {
      breakManualOverride = true;
      setBreakLocked(false);
      field.focus();
      return;
    }
    const value = Number(field.value);
    if (!Number.isFinite(value) || value < 0) {
      alert(t('check'));
      field.focus();
      return;
    }
    breakManualOverride = true;
    setBreakLocked(true);
    calc();
  }

  function resetForm() {
    cancelEdit();
    $('workDate').value = localDateString();
    if ($('dayStatus')) $('dayStatus').value = 'Work';
    $('hourlyRate').value =
      localStorage.getItem('shiftpay_last_hourly_rate') || '';
    setRateLocked(Boolean(localStorage.getItem('shiftpay_last_hourly_rate')));
    $('startTime').value = '08:00';
    $('endTime').value = '17:00';
    breakManualOverride = false;
    $('breakHours').value = '1';
    setBreakLocked(true);
    $('regularHours').value =
      localStorage.getItem('shiftpay_last_regular_hours') || '8';
    $('otMultiplier').value =
      localStorage.getItem('shiftpay_last_ot_multiplier') || '1.5';
    $('note').value = '';
    calc();
  }

  function exportPDF() {
    // Work History is the source of truth for this export: mirror the rows the user can see.
    // Match each visible row back to its saved record to retain exact salary and OT values.
    try {
      const latest = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (Array.isArray(latest)) records = latest;
    } catch (_) {}

    const visibleRows = Array.from($('historyBody')?.querySelectorAll('tr') || [])
      .filter(tr => tr.cells && tr.cells.length >= 7);
    const visibleRecords = visibleRows.map(tr => {
      const cells = Array.from(tr.cells);
      const date = (cells[0]?.textContent || '').trim();
      const startTime = (cells[1]?.textContent || '').trim();
      const endTime = (cells[2]?.textContent || '').trim();
      const hoursText = (cells[3]?.textContent || '').trim();
      const hourMatch = hoursText.match(/([0-9]+(?:\.[0-9]+)?)/);
      const otMatch = hoursText.match(/\+\s*([0-9]+(?:\.[0-9]+)?)\s*OT/i);
      const noteCell = cells[5]?.cloneNode(true);
      noteCell?.querySelectorAll('.sp-record-actions,button').forEach(el => el.remove());
      const note = (noteCell?.textContent || '').trim();
      const saved = records.find(r =>
        String(r.date || '') === date &&
        String(r.startTime || r.clockIn || '—') === startTime &&
        String(r.endTime || r.clockOut || '—') === endTime
      );
      return {
        ...(saved || {}),
        date, startTime, endTime,
        hours: saved?.hours ?? Number(hourMatch?.[1] || 0),
        ot: saved?.ot ?? Number(otMatch?.[1] || 0),
        status: (cells[4]?.textContent || '').trim(),
        note: saved?.note ?? (note === '—' ? '' : note),
        displayPay: (cells[6]?.textContent || '').trim()
      };
    });

    const exportRecords = visibleRecords.length ? visibleRecords : records.slice();
    if (!exportRecords.length) {
      alert('There are no Work History rows to download. Save a record first.');
      return;
    }

    let report = null;
    if (!window.ShiftPayAndroid) report = window.open('', '_blank');
    if (!report) {
      // Android WebView uses an in-page report frame instead of a blocked popup.
      const oldFrame = document.getElementById('shiftpayPdfFrame');
      if (oldFrame) oldFrame.remove();
      const frame = document.createElement('iframe');
      frame.id = 'shiftpayPdfFrame';
      frame.title = 'ShiftPay PDF export';
      frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:99999;background:#fff';
      document.body.appendChild(frame);
      report = frame.contentWindow;
    }

    const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    })[ch]);

    const sorted = exportRecords.slice().sort((a,b) =>
      String(a.date || '').localeCompare(String(b.date || '')) ||
      Number(a.savedAt ? new Date(a.savedAt).getTime() : a.id) -
      Number(b.savedAt ? new Date(b.savedAt).getTime() : b.id)
    );

    const monthName = key => {
      const [y,m] = key.split('-').map(Number);
      return new Date(y,m-1,1).toLocaleDateString(locale(),{month:'long',year:'numeric'});
    };
    const fmt = value => Number(value || 0).toFixed(2);
    const groups = new Map();
    sorted.forEach(r => {
      const key = String(r.date || 'Undated').slice(0,7);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    });

    let reportHtml = '';
    groups.forEach((list,key) => {
      const rows = list.map(r => {
        return `<tr>
          <td class="date">${esc(r.date || '-')}</td>
          <td>${esc(r.startTime || r.clockIn || '—')}</td>
          <td>${esc(r.endTime || r.clockOut || '—')}</td>
          <td class="hours-cell"><span>${fmt(r.hours)} h</span>${Number(r.ot || 0) > 0 ? `<span class="ot-line">+ ${fmt(r.ot)} OT</span>` : ''}</td>
          <td>${esc(({'Leave':'Unpaid Leave','MC':'MC (Unpaid)','MC Paid':'MC (Paid)','MC Unpaid':'MC (Unpaid)'})[r.status] || r.status || 'Work')}</td>
          <td class="note">${esc(r.note || '—')}</td>
          <td class="num">${esc(r.displayPay || money(r.total ?? r.totalPay, r.currency || 'MYR'))}</td>
        </tr>`;
      }).join('');

      const sum = field => list.reduce((n,r) => n + Number(r[field] || 0),0);
      const byCurrency = new Map();
      list.forEach(r => {
        const code = String(r.currency || 'MYR').toUpperCase();
        if (!byCurrency.has(code)) byCurrency.set(code,{regular:0,ot15:0,ot2:0,otherOt:0,total:0});
        const item = byCurrency.get(code);
        item.regular += Number(r.regularPay || 0);
        item.total += Number(r.total ?? r.totalPay ?? 0);
        const otAmount = Number(r.otPay || 0);
        const multiplier = Number(r.otMultiplier || 1.5);
        if (Math.abs(multiplier - 1.5) < 0.01) item.ot15 += otAmount;
        else if (Math.abs(multiplier - 2) < 0.01) item.ot2 += otAmount;
        else item.otherOt += otAmount;
      });
      const salaryRows = Array.from(byCurrency.entries()).map(([code,item]) =>
        `<tr><td><b>${esc(code)}</b></td>
          <td class="num">${esc(money(item.regular,code))}</td>
          <td class="num">${esc(money(item.ot15,code))}</td>
          <td class="num">${esc(money(item.ot2,code))}</td>
          ${item.otherOt > 0 ? `<td class="num">${esc(money(item.otherOt,code))}</td>` : ''}
          <td class="num"><b>${esc(money(item.total,code))}</b></td></tr>`
      ).join('');
      const hasOtherOt = Array.from(byCurrency.values()).some(item => item.otherOt > 0);
      reportHtml += `<section class="month">
        <h2>${esc(key === 'Undated' ? key : monthName(key))}</h2>
        <table class="work-table"><thead><tr>
          <th>Date</th><th>In</th><th>Out</th>
          <th>Hours + OT</th><th>Pay Status</th><th>Note</th><th>Pay</th>
        </tr></thead><tbody>${rows}</tbody></table>
        <div class="summary">Total hours: <b>${fmt(sum('hours'))} h</b>
          &nbsp; | &nbsp; Regular: <b>${fmt(sum('regular'))} h</b>
          &nbsp; | &nbsp; OT: <b>${fmt(sum('ot'))} h</b></div>
        <h3 class="salary-summary-title">Salary Summary</h3>
        <table class="salary-summary"><thead><tr>
          <th>Currency</th><th>Regular Pay</th><th>OT ×1.5</th><th>OT ×2</th>
          ${hasOtherOt ? '<th>Other OT</th>' : ''}<th>Total Salary</th>
        </tr></thead><tbody>${salaryRows}</tbody></table>
      </section>`;
    });

    report.document.open();
    report.document.write(`<!doctype html><html><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>ShiftPay Timesheet</title>
      
      <style>
      @page{size:A4 landscape;margin:10mm}
      *{box-sizing:border-box}
      body{font-family:Arial,sans-serif;color:#182333;margin:0;font-size:9px}
      header{border-bottom:3px solid #17385f;padding:0 0 9px;margin-bottom:14px}
      h1{font-size:23px;margin:0 0 4px;color:#102544}
      header p{margin:0;color:#64748b;font-size:10px}
      h2{font-size:14px;color:#17385f;margin:0 0 7px;text-transform:capitalize}
      .toolbar{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
      .toolbar button{border:0;border-radius:8px;padding:10px 15px;background:#17385f;color:white;font-weight:700}
      .toolbar button.secondary{background:#e5edf6;color:#17385f}
      .month{margin:0 0 18px;break-inside:auto;page-break-inside:auto}
      table{width:100%;border-collapse:collapse;table-layout:fixed}
      th{background:#17385f;color:#fff;font-size:7.5px;text-align:left;padding:7px 4px;white-space:normal;overflow-wrap:anywhere}
      td{border-bottom:1px solid #d8e0e9;padding:7px 4px;font-size:7.5px;vertical-align:top;overflow-wrap:anywhere;word-break:normal}
      tbody tr:nth-child(even){background:#f2f6fa}
      .num{text-align:right;white-space:normal;font-variant-numeric:tabular-nums}
      .work-table{width:100%;min-width:0;border-collapse:collapse;table-layout:fixed}
      .work-table th,.work-table td{text-align:left;padding:7px 5px;border-bottom:1px solid #d8e0e8;font-size:8px;line-height:1.35;vertical-align:top;white-space:normal;overflow-wrap:anywhere;word-break:normal}
      .work-table th{color:#526174;background:#e8eef5;font-size:7.5px}
      .work-table th:nth-child(1),.work-table td:nth-child(1){width:11%;font-variant-numeric:tabular-nums}
      .work-table th:nth-child(2),.work-table td:nth-child(2),.work-table th:nth-child(3),.work-table td:nth-child(3){width:8%;font-variant-numeric:tabular-nums}
      .work-table th:nth-child(4),.work-table td:nth-child(4){width:14%}
      .work-table th:nth-child(5),.work-table td:nth-child(5){width:17%}
      .work-table th:nth-child(6),.work-table td:nth-child(6){width:27%;overflow-wrap:anywhere;word-break:break-word}
      .work-table th:nth-child(7),.work-table td:nth-child(7){width:15%;font-variant-numeric:tabular-nums}
      .hours-cell span{display:block;line-height:1.3}
      .hours-cell .ot-line{margin-top:2px;font-size:7px;color:#334155}
      .note{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;min-width:0}
      @media screen and (max-width:700px){body{padding:8px}.page{padding:12px}.work-table th,.work-table td{padding:5px 3px;font-size:7px}.toolbar{gap:6px}.toolbar button{flex:1 1 42%;padding:10px 8px;font-size:10px}}
      .summary{margin-top:8px;padding:8px 10px;background:#edf3f9;border-left:3px solid #3478f6;font-size:9px}.salary-summary-title{font-size:11px;color:#17385f;margin:12px 0 5px}.salary-summary{min-width:0}.salary-summary th,.salary-summary td{font-size:8px;padding:6px 5px}.salary-summary th{background:#e2ebf5;color:#17385f}.salary-summary td{background:#fff;color:#182333}
      .footer{margin-top:18px;color:#64748b;font-size:8px;text-align:right}
      @media screen{body{padding:18px;background:#eef2f6}.page{background:white;padding:20px;max-width:1100px;width:100%;margin:auto;box-shadow:0 2px 15px #0002}}
      @media print{.toolbar{display:none!important}body{padding:0}.page{box-shadow:none;padding:0}.month{break-inside:auto}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}}
      </style></head><body><div class="page" id="timesheetContent">
      <header><h1>ShiftPay — Work Timesheet</h1>
      <p>Generated: ${esc(new Date().toLocaleString(locale()))} &nbsp; | &nbsp; Records: ${sorted.length}</p></header>
      ${reportHtml}
      <div class="footer">ShiftPay • Work hours timesheet</div>
      </div>
      <div class="toolbar">
        <button id="backShiftPay" class="secondary" type="button">← Back to ShiftPay</button>
        <button id="sharePdf" type="button">Share PDF</button>
        <button id="downloadPdf" class="secondary" type="button">Download PDF</button>
        <button id="printPdf" class="secondary" type="button">Print</button>
      </div>
      <script>
      (function(){
        const content=document.getElementById('timesheetContent');
        const options={margin:8,filename:'ShiftPay-Timesheet.pdf',image:{type:'jpeg',quality:0.98},html2canvas:{scale:2,useCORS:true,backgroundColor:'#ffffff',windowWidth:1100},jsPDF:{unit:'mm',format:'a4',orientation:'landscape'},pagebreak:{mode:['css','legacy']}};
        function pdfClean(value,limit=110){
          return String(value??'').replace(/\\s+/g,' ').replace(/[^\\x20-\\x7E]/g,'?').trim().slice(0,limit);
        }
        function pdfEscape(value){
          return pdfClean(value).replace(/([\\\\()])/g,'\\\\$1');
        }
        function pdfText(value,x,y,size=8,color='0.10 0.16 0.24'){
          return 'BT /F1 '+size+' Tf '+color+' rg 1 0 0 1 '+x+' '+y+' Tm ('+pdfEscape(value)+') Tj ET\\n';
        }
        function pdfLine(x1,y1,x2,y2,color='0.78 0.82 0.87',width=0.5){
          return color+' RG '+width+' w '+x1+' '+y1+' m '+x2+' '+y2+' l S\\n';
        }
        function pdfRect(x,y,w,h,color){
          return color+' rg '+x+' '+y+' '+w+' '+h+' re f\\n';
        }
        function pdfWrap(value,max=44){
          const words=pdfClean(value,500).split(' '),lines=[];let line='';
          words.forEach(word=>{
            const next=line?line+' '+word:word;
            if(next.length>max&&line){lines.push(line);line=word;}else line=next;
          });
          if(line)lines.push(line);
          return lines.slice(0,2);
        }
        function makePdfPage(section,rows,pageNumber,totalPages,firstPage,lastPage){
          const left=32,width=778;
          const cols=[80,52,52,95,110,285,104];
          const heads=['Date','In','Out','Hours + OT','Pay Status','Note','Pay'];
          let stream='q\\n';
          stream+=pdfText('ShiftPay - Work Timesheet',left,565,20,'0.06 0.16 0.29');
          stream+=pdfText('Month: '+pdfClean(section.querySelector('h2')?.textContent||'Undated',50),left,544,12,'0.12 0.22 0.34');
          stream+=pdfText('Generated: '+new Date().toLocaleDateString()+' | Records: '+rows.length,left,527,8,'0.35 0.40 0.47');
          stream+=pdfLine(left,516,left+width,516,'0.10 0.23 0.38',1.2);
          const headerY=488,headerH=24;
          stream+=pdfRect(left,headerY,width,headerH,'0.09 0.20 0.34');
          let x=left;
          heads.forEach((head,i)=>{stream+=pdfText(head,x+4,headerY+8,7.5,'1 1 1');x+=cols[i];});
          let top=headerY;
          rows.forEach((row,index)=>{
            const bottom=top-28;
            if(index%2===1)stream+=pdfRect(left,bottom,width,28,'0.95 0.97 0.99');
            stream+=pdfLine(left,bottom,left+width,bottom,'0.82 0.85 0.89',0.45);
            const values=[row.date,row.in,row.out,row.hours,row.status,row.note,row.pay];
            x=left;
            values.forEach((value,i)=>{
              const lines=i===5?pdfWrap(value,48):pdfWrap(value,i===4?17:14);
              stream+=pdfText(lines[0]||'',x+4,top-12,7.2);
              if(lines[1])stream+=pdfText(lines[1],x+4,top-21,6.5,'0.25 0.31 0.39');
              x+=cols[i];
            });
            top=bottom;
          });
          if(lastPage){
            const summary=pdfClean(section.querySelector('.summary')?.textContent||'',180);
            stream+=pdfText(summary,left,top-24,8,'0.08 0.20 0.35');
            const salaryRows=[...section.querySelectorAll('.salary-summary tbody tr')].map(tr=>
              [...tr.querySelectorAll('td')].map(td=>pdfClean(td.textContent,38)).join(' | ')
            );
            if(salaryRows.length){
              stream+=pdfText('Salary Summary',left,top-43,10,'0.06 0.16 0.29');
              salaryRows.slice(0,4).forEach((line,i)=>{stream+=pdfText(line,left,top-58-(i*12),7.5);});
            }
          }
          stream+=pdfText('ShiftPay  |  Page '+pageNumber+' of '+totalPages,left,24,7,'0.45 0.49 0.55');
          stream+='Q\\n';
          return stream;
        }
        async function makePdf(){
          if(!content||!content.querySelector('tbody tr'))throw new Error('The timesheet has no visible work records. Return to Work History and check the records.');
          const sections=[...content.querySelectorAll('.month')];
          const pageSpecs=[];
          sections.forEach(section=>{
            const rows=[...section.querySelectorAll('.work-table tbody tr')].map(tr=>{
              const c=[...tr.querySelectorAll('td')].map(td=>pdfClean(td.textContent,220));
              return {date:c[0]||'-',in:c[1]||'-',out:c[2]||'-',hours:c[3]||'-',status:c[4]||'Work',note:c[5]||'-',pay:c[6]||'-'};
            });
            for(let i=0;i<rows.length;i+=12)pageSpecs.push({section,rows:rows.slice(i,i+12),last:i+12>=rows.length});
          });
          if(!pageSpecs.length)throw new Error('The timesheet contains no printable work rows.');
          const streams=pageSpecs.map((p,i)=>makePdfPage(p.section,p.rows,i+1,pageSpecs.length,true,p.last));
          const objects=[];
          objects[1]='<< /Type /Catalog /Pages 2 0 R >>';
          objects[2]='<< /Type /Pages /Kids ['+streams.map((_,i)=>(4+i*2)+' 0 R').join(' ')+'] /Count '+streams.length+' >>';
          objects[3]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
          streams.forEach((stream,i)=>{
            const pageId=4+i*2,contentId=pageId+1;
            objects[pageId]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R >> >> /Contents '+contentId+' 0 R >>';
            objects[contentId]='<< /Length '+stream.length+' >>\\nstream\\n'+stream+'endstream';
          });
          let pdf='%PDF-1.4\\n% ShiftPay Timesheet\\n';
          const offsets=[0];
          for(let i=1;i<objects.length;i++){offsets[i]=pdf.length;pdf+=i+' 0 obj\\n'+objects[i]+'\\nendobj\\n';}
          const xref=pdf.length;
          pdf+='xref\\n0 '+objects.length+'\\n0000000000 65535 f \\n';
          for(let i=1;i<objects.length;i++)pdf+=String(offsets[i]).padStart(10,'0')+' 00000 n \\n';
          pdf+='trailer\\n<< /Size '+objects.length+' /Root 1 0 R >>\\nstartxref\\n'+xref+'\\n%%EOF';
          const blob=new Blob([pdf],{type:'application/pdf'});
          if(blob.size<1000)throw new Error('The timesheet PDF could not be generated. Please retry.');
          return blob;
        }
        async function sharePdf(){
          const button=document.getElementById('sharePdf');button.disabled=true;button.textContent='Preparing PDF...';
          try{
            const blob=await makePdf();
            const file=new File([blob],'ShiftPay-Timesheet.pdf',{type:'application/pdf'});
            const nativeBridge=window.ShiftPayAndroid||(window.parent&&window.parent.ShiftPayAndroid);if(nativeBridge&&typeof nativeBridge.saveFile==='function'){
              const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);});
              if(!nativeBridge.saveFile(file.name,file.type,data))throw new Error('Android could not save the PDF.');
              button.textContent='Saved to Downloads';
              return;
            }
            if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){
              await navigator.share({files:[file],title:'ShiftPay Timesheet',text:'My ShiftPay work timesheet'});
            }else{
              const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=file.name;link.textContent='Tap here to download PDF';link.style.cssText='display:inline-block;margin:8px 0;padding:12px 16px;background:#17385f;color:#fff;border-radius:9px;text-decoration:none;font-weight:700';document.querySelector('.toolbar').appendChild(link);
              alert('PDF is ready. Tap the new download link in the toolbar.');
            }
          }catch(error){if(error.name!=='AbortError')alert(error.message||'Unable to share PDF. Try Save PDF.');}
          finally{button.disabled=false;button.textContent='Share PDF';}
        }
        async function downloadPdf(){
          const button=document.getElementById('downloadPdf');button.disabled=true;button.textContent='Preparing download...';
          try{
            const blob=await makePdf();
            const nativeBridge=window.ShiftPayAndroid||(window.parent&&window.parent.ShiftPayAndroid);if(nativeBridge&&typeof nativeBridge.saveFile==='function'){
              const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);});
              const ok=nativeBridge.saveFile('ShiftPay-Timesheet.pdf','application/pdf',dataUrl);
              if(!ok)throw new Error('Android could not save the PDF. Please try again.');
              button.textContent='Saved to Downloads';
              return;
            }
            const url=URL.createObjectURL(blob);const toolbar=document.querySelector('.toolbar');let link=document.getElementById('timesheetDownloadLink');if(link){if(link.dataset.objectUrl)URL.revokeObjectURL(link.dataset.objectUrl);link.remove();}link=document.createElement('a');link.id='timesheetDownloadLink';link.href=url;link.download='ShiftPay-Timesheet.pdf';link.dataset.objectUrl=url;link.textContent='Download PDF again';link.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:10px 14px;background:#17385f;color:#fff;border-radius:8px;text-decoration:none;font-weight:700';toolbar.appendChild(link);link.click();button.textContent='Download started';setTimeout(()=>{if(link.isConnected)link.remove();},60000);
          }catch(error){alert(error.message||'Unable to download PDF. Use Print instead.');}
          finally{button.disabled=false;button.textContent='Download PDF';}
        }
        document.getElementById('backShiftPay').addEventListener('click',()=>{
          const frame=window.frameElement;
          if(frame&&frame.id==='shiftpayPdfFrame'){frame.remove();return;}
          window.location.href='./';
        });
        document.getElementById('sharePdf').addEventListener('click',sharePdf);
        document.getElementById('downloadPdf').addEventListener('click',downloadPdf);
        document.getElementById('printPdf').addEventListener('click',()=>window.print());
      })();
      <\/script></body></html>`);
    report.document.close();
  }

  function start() {
    addGlobalControls();

    if (!$('currency') || !$('language')) {
      console.error('ShiftPay language/currency controls could not be created.');
      return;
    }

    $('calculate').onclick = () => {
      const result = calc();
      if (!result) alert(t('check'));
    };

    $('save').onclick = saveRecord;
    $('reset').onclick = resetForm;
    $('export').onclick = exportPDF;

    $('workDate').addEventListener('change',calc);
    $('dayStatus')?.addEventListener('change',calc);
    $('breakHours').addEventListener('input',calc);
    $('breakEditButton')?.addEventListener('click', toggleBreakEdit);
    const refreshAutomaticBreak = () => {
      breakManualOverride = false;
      setBreakLocked(true);
      calc();
    };
    $('startTime').addEventListener('change',refreshAutomaticBreak);
    $('endTime').addEventListener('change',refreshAutomaticBreak);
    $('hourlyRate').addEventListener('input',calc);
    $('rateEditButton')?.addEventListener('click', toggleRateEdit);
    $('regularHours').addEventListener('input',calc);

    $('otMultiplier').addEventListener('input',() => {
      if (!window.shiftPayPremiumActive) calc();
    });

    window.addEventListener('shiftpay-premium-state',calc);
    window.addEventListener('shiftpay-records-updated',() => {
      try {
        const data = JSON.parse(localStorage.getItem(KEY) || '[]');
        records = Array.isArray(data) ? data : [];
        render();
      } catch (_) {}
    });

    if (!$('workDate').value) $('workDate').value = localDateString();
    if (!$('startTime').value) $('startTime').value = '08:00';
    if (!$('endTime').value) $('endTime').value = '17:00';
    $('hourlyRate').value = localStorage.getItem('shiftpay_last_hourly_rate') || $('hourlyRate').value || '';
    setRateLocked(Boolean(localStorage.getItem('shiftpay_last_hourly_rate')));
    breakManualOverride = false;
    setBreakLocked(true);

    applyLanguage();
    calc();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded',start);
  } else {
    start();
  }
})();
