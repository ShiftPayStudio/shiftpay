/* ShiftPay My Profile — local device profile, separate from work records */
'use strict';
(() => {
  const KEY = 'shiftpay_profile_v1';
  const $ = id => document.getElementById(id);
  const fields = ['profileName','profileEmail','profileCountry','profileCompany','profilePosition','profileRate','profileRegular','profileBreak','profileOT'];
  const currencies = ['USD','EUR','GBP','MYR','IDR','SGD','AUD','CAD','NZD','INR','PHP','THB','JPY','CNY','KRW','AED','SAR','CHF','BRL','MXN','ZAR','NGN','BDT','PKR','VND'];
  const languages = ['en','ms','id','es','fr','zh','hi','ar'];

  function message(text) {
    const el = $('profileMessage');
    if (el) el.textContent = text;
  }
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || '{}');
      return data && typeof data === 'object' ? data : {};
    } catch (_) { return {}; }
  }
  function fill(data) {
    fields.forEach(id => { if ($(id)) $(id).value = data[id] ?? ''; });
    if ($('profileLanguage')) $('profileLanguage').value = languages.includes(localStorage.getItem('shiftpay_language')) ? localStorage.getItem('shiftpay_language') : 'en';
    if ($('profileCurrency')) $('profileCurrency').value = currencies.includes(localStorage.getItem('shiftpay_last_currency')) ? localStorage.getItem('shiftpay_last_currency') : 'MYR';
  }
  function save() {
    const data = {};
    fields.forEach(id => { data[id] = $(id)?.value.trim() || ''; });
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      const lang = $('profileLanguage')?.value || 'en';
      const cur = $('profileCurrency')?.value || 'MYR';
      if ($('language')) { $('language').value = lang; $('language').dispatchEvent(new Event('change')); }
      else localStorage.setItem('shiftpay_language', lang);
      if ($('currency')) { $('currency').value = cur; $('currency').dispatchEvent(new Event('change')); }
      else localStorage.setItem('shiftpay_last_currency', cur);
      message('Profile saved on this device.');
    } catch (_) {
      message('Unable to save. Please check your device storage.');
    }
  }
  function applyToCalculator() {
    const pairs = [
      ['profileRate','hourlyRate'],['profileRegular','regularHours'],
      ['profileBreak','breakHours'],['profileOT','otMultiplier']
    ];
    let applied = 0;
    pairs.forEach(([from,to]) => {
      const value = $(from)?.value.trim();
      if (value !== '' && $(to)) { $(to).value = value; applied++; }
    });
    if (applied) {
      window.shiftPayShowPage?.('calculator');
      $('calculate')?.click();
      message('Saved work defaults copied to Calculator.');
    } else {
      message('Enter your work defaults first, then save or apply them.');
    }
  }
  function init() {
    const currency = $('profileCurrency');
    if (currency && !currency.options.length) {
      currencies.forEach(code => {
        const option = document.createElement('option');
        option.value = code;
        option.textContent = code;
        currency.appendChild(option);
      });
    }
    fill(read());
    $('openProfile')?.addEventListener('click', () => {
      fill(read());
      window.shiftPayShowPage?.('profile');
    });
    $('profileBack')?.addEventListener('click', () => window.shiftPayShowPage?.('home'));
    $('profileSave')?.addEventListener('click', save);
    $('profileApply')?.addEventListener('click', applyToCalculator);
    $('profileReset')?.addEventListener('click', () => {
      if (!confirm('Clear only your saved profile details? Work History and Attendance records will stay unchanged.')) return;
      try { localStorage.removeItem(KEY); } catch (_) {}
      fill({});
      message('Profile details cleared. Work records were not changed.');
    });
    const style = document.createElement('style');
    style.textContent = '.avatar{border:0;color:#071832;font-size:19px;cursor:pointer;flex:0 0 40px}.avatar:focus-visible{outline:2px solid var(--green);outline-offset:3px}';
    document.head.appendChild(style);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
