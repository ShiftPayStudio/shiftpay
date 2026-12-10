/* ShiftPay per-account salary privacy lock.
   This is a screen-privacy feature, not encryption or server-side access control. */
(() => {
  'use strict';
  const SUPABASE_URL = 'https://sfiovkercsdxvbwpnbup.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_GW1XLknDWIiOal2kbSHdbA_QJ8l9sWn';
  const db = window.supabase?.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;
  const $ = id => document.getElementById(id);
  let user = null;
  let busy = false;

  function applyState() {
    const meta = user?.user_metadata || {};
    const locked = Boolean(meta.shiftpay_salary_pin_hash) && meta.shiftpay_salary_hidden !== false;
    document.body.classList.toggle('sp-salary-locked', locked);
    const button = $('salaryPrivacyToggle');
    if (button) {
      button.textContent = !meta.shiftpay_salary_pin_hash
        ? '🔐 Set Salary PIN'
        : locked ? '🔓 Open Salary' : '🔒 Hide Salary';
      button.setAttribute('aria-label', button.textContent);
    }
    const note = $('salaryPrivacyNote');
    if (note) note.textContent = locked
      ? 'Salary details are hidden. Other ShiftPay sections remain available.'
      : 'Salary details are visible on this device.';
  }

  async function refreshUser() {
    if (!db) return;
    const { data, error } = await db.auth.getUser();
    if (error) throw error;
    user = data.user || null;
    applyState();
  }

  async function saveMeta(values) {
    const { data, error } = await db.auth.updateUser({ data: values });
    if (error) throw error;
    user = data.user;
    applyState();
  }

  async function hashPin(pin, saltHex) {
    if (!window.crypto?.subtle) throw new Error('Secure PIN storage is not available in this browser.');
    const salt = saltHex
      ? new Uint8Array(saltHex.match(/.{2}/g).map(part => parseInt(part, 16)))
      : crypto.getRandomValues(new Uint8Array(16));
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' },
      material,
      256
    );
    const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
    return saltHex ? hex(bits) : hex(salt) + ':' + hex(bits);
  }

  function validPin(pin) {
    return /^\d{4}$/.test(pin);
  }

  function requestPin(title, confirmLabel) {
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.style.cssText = 'position:fixed;inset:0;z-index:10050;display:grid;place-items:center;padding:18px;background:#000b';
      overlay.innerHTML = `
        <form style="width:min(100%,360px);padding:22px;border:1px solid #405b43;border-radius:18px;background:#101b13;color:#effff4;box-shadow:0 20px 60px #0009">
          <h2 style="font-size:18px;margin:0 0 8px">${title}</h2>
          <p style="font-size:12px;color:#a9c2aa;margin:0 0 14px">Enter exactly 4 numbers. Your PIN will be hidden while typing.</p>
          <input type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" minlength="4" autocomplete="new-password" aria-label="Four digit PIN" placeholder="••••" required style="width:100%;padding:14px;text-align:center;letter-spacing:12px;font-size:22px;border:1px solid #597b48;border-radius:11px;background:#080d0a;color:#fff">
          <p data-pin-error style="min-height:16px;font-size:11px;color:#ffaaaa;margin:8px 0"></p>
          <div style="display:flex;gap:9px">
            <button type="button" data-pin-cancel style="flex:1;padding:12px;border:1px solid #405b43;border-radius:10px;background:#172519;color:#effff4">Cancel</button>
            <button type="submit" style="flex:1;padding:12px;border:0;border-radius:10px;background:#b7ff78;color:#10200a;font-weight:800">${confirmLabel}</button>
          </div>
        </form>`;
      const form = overlay.querySelector('form');
      const input = form.querySelector('input');
      const error = form.querySelector('[data-pin-error]');
      input.addEventListener('input', () => {
        input.value = input.value.replace(/[^0-9]/g, '').slice(0, 4);
        error.textContent = '';
      });
      const close = value => { overlay.remove(); resolve(value); };
      overlay.querySelector('[data-pin-cancel]').addEventListener('click', () => close(null));
      overlay.addEventListener('click', event => { if (event.target === overlay) close(null); });
      form.addEventListener('submit', event => {
        event.preventDefault();
        if (!validPin(input.value)) {
          error.textContent = 'PIN mesti tepat 4 digit nombor.';
          input.focus();
          return;
        }
        close(input.value);
      });
      document.body.appendChild(overlay);
      input.focus();
    });
  }

  async function setPin() {
    const first = await requestPin('Create Salary PIN', 'Continue');
    if (first === null) return;
    const second = await requestPin('Confirm Salary PIN', 'Save PIN');
    if (second === null) return;
    if (first !== second) { alert('PIN confirmation does not match.'); return; }
    const pinHash = await hashPin(first);
    await saveMeta({ shiftpay_salary_pin_hash: pinHash, shiftpay_salary_hidden: true });
    alert('Salary PIN saved. Salary is now hidden. Use Open Salary to unlock it.');
  }

  async function toggleSalary() {
    if (busy) return;
    if (!db) { alert('Account service is unavailable. Please refresh and try again.'); return; }
    busy = true;
    const button = $('salaryPrivacyToggle');
    if (button) button.disabled = true;
    try {
      await refreshUser();
      if (!user) throw new Error('Please log in to your ShiftPay account.');
      const meta = user.user_metadata || {};
      if (!meta.shiftpay_salary_pin_hash) {
        await setPin();
        return;
      }
      const locked = meta.shiftpay_salary_hidden !== false;
      if (!locked) {
        await saveMeta({ shiftpay_salary_hidden: true });
        return;
      }
      const pin = await requestPin('Open Salary', 'Unlock Salary');
      if (pin === null) return;
      const stored = String(meta.shiftpay_salary_pin_hash || '').split(':');
      const enteredHash = stored.length === 2 ? await hashPin(pin, stored[0]) : '';
      if (enteredHash !== stored[1]) {
        alert('Incorrect PIN. Salary remains hidden.');
        return;
      }
      await saveMeta({ shiftpay_salary_hidden: false });
    } catch (error) {
      alert(error?.message || 'Could not update Salary privacy settings.');
    } finally {
      busy = false;
      if (button) button.disabled = false;
      applyState();
    }
  }

  function addControls() {
    const header = document.querySelector('.top > div:last-child');
    if (!header || $('salaryPrivacyToggle')) return;
    const button = document.createElement('button');
    button.id = 'salaryPrivacyToggle';
    button.type = 'button';
    button.className = 'eye-toggle';
    button.addEventListener('click', toggleSalary);
    header.insertBefore(button, header.firstChild);

    const note = document.createElement('p');
    note.id = 'salaryPrivacyNote';
    note.style.cssText = 'font-size:10px;color:var(--muted);margin:8px 0 0;text-align:right';
    const top = document.querySelector('.top');
    if (top) top.insertAdjacentElement('afterend', note);

    const style = document.createElement('style');
    style.textContent = `
      #salaryPrivacyToggle{white-space:nowrap}
      body.sp-salary-locked [data-financial],
      body.sp-salary-locked #hourlyRate,
      body.sp-salary-locked #historyBody tr>*:nth-child(4),
      body.sp-salary-locked #historySection thead th:nth-child(4),
      body.sp-salary-locked #monthlyCard #monthPay{display:none!important}
      body.sp-salary-locked #hourlyRate{display:none!important}
      body.sp-salary-locked #hourlyRate{visibility:hidden!important}
      body.sp-salary-locked .field:has(#hourlyRate){display:none!important}
      @media(max-width:600px){#salaryPrivacyToggle{font-size:10px;padding:8px 9px}.top{align-items:flex-start}.top>div:last-child{flex-wrap:wrap;justify-content:flex-end}}
    `;
    document.head.appendChild(style);
  }

  async function init() {
    addControls();
    if (!db) return;
    try { await refreshUser(); } catch (_) {}
    db.auth.onAuthStateChange((_event, session) => {
      user = session?.user || null;
      applyState();
    });
    applyState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
