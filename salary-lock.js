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
      overlay.className = 'sp-pin-overlay';
      overlay.innerHTML = `
        <section class="sp-pin-card" role="dialog" aria-modal="true" aria-labelledby="spPinTitle">
          <button class="sp-pin-close" type="button" aria-label="Close">×</button>
          <div class="sp-pin-brand"><span class="sp-pin-brand-mark">S</span><span>SHIFTPAY</span></div>
          <div class="sp-pin-lock"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2.5"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3"></path><path d="M12 14.5v2.5"></path></svg></div>
          <p class="sp-pin-eyebrow">PRIVATE FINANCIAL SPACE</p>
          <h2 id="spPinTitle">${title}</h2>
          <p class="sp-pin-copy">Enter your 4-digit PIN to view your salary details. Your PIN stays hidden.</p>
          <form>
            <label class="sp-pin-label" for="spPinInput">4-DIGIT SECURITY PIN</label>
            <input id="spPinInput" class="sp-pin-input" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" minlength="4" autocomplete="off" aria-label="Four digit PIN" placeholder="••••" required>
            <p class="sp-pin-error" data-pin-error aria-live="polite"></p>
            <button class="sp-pin-submit" type="submit">${confirmLabel}<span aria-hidden="true">→</span></button>
            <button class="sp-pin-cancel" type="button">Cancel</button>
          </form>
          <p class="sp-pin-foot"><span>▣</span> Your salary information is private</p>
        </section>`;
      const form = overlay.querySelector('form');
      const input = overlay.querySelector('#spPinInput');
      const error = overlay.querySelector('[data-pin-error]');
      const close = value => { overlay.remove(); resolve(value); };
      input.addEventListener('input', () => {
        input.value = input.value.replace(/[^0-9]/g, '').slice(0, 4);
        error.textContent = '';
        input.classList.remove('is-invalid');
      });
      overlay.querySelector('.sp-pin-close').addEventListener('click', () => close(null));
      overlay.querySelector('.sp-pin-cancel').addEventListener('click', () => close(null));
      overlay.addEventListener('click', event => { if (event.target === overlay) close(null); });
      form.addEventListener('submit', event => {
        event.preventDefault();
        if (!validPin(input.value)) {
          error.textContent = 'Please enter exactly 4 numbers.';
          input.classList.add('is-invalid');
          input.focus();
          return;
        }
        close(input.value);
      });
      document.body.appendChild(overlay);
      requestAnimationFrame(() => input.focus());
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
      .sp-pin-overlay{position:fixed;inset:0;z-index:10050;display:grid;place-items:center;padding:18px;background:rgba(4,12,25,.82);backdrop-filter:blur(9px);animation:spPinFade .18s ease-out}
      .sp-pin-card{position:relative;width:min(100%,390px);padding:26px 24px 20px;border:1px solid rgba(101,230,209,.24);border-radius:25px;background:linear-gradient(155deg,#172b43 0%,#0c192b 72%);color:#f4fbff;box-shadow:0 28px 90px rgba(0,0,0,.55);text-align:center;animation:spPinRise .22s ease-out}
      .sp-pin-close{position:absolute;right:16px;top:14px;width:34px;height:34px;border:1px solid rgba(255,255,255,.12);border-radius:50%;background:rgba(255,255,255,.06);color:#c9d8e6;font-size:22px;line-height:1;cursor:pointer}
      .sp-pin-brand{display:flex;align-items:center;justify-content:center;gap:9px;color:#b7c9d8;font-size:10px;font-weight:800;letter-spacing:2.5px}
      .sp-pin-brand-mark{display:grid;place-items:center;width:25px;height:25px;border-radius:8px;background:#65e6d1;color:#10253a;font-size:15px;font-weight:900;letter-spacing:0}
      .sp-pin-lock{display:grid;place-items:center;width:66px;height:66px;margin:22px auto 14px;border:1px solid rgba(101,230,209,.28);border-radius:22px;background:rgba(101,230,209,.09);box-shadow:0 0 32px rgba(101,230,209,.08)}
      .sp-pin-lock svg{width:31px;height:31px;fill:none;stroke:#65e6d1;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
      .sp-pin-eyebrow{margin:0 0 7px;color:#65e6d1;font-size:9px;font-weight:800;letter-spacing:2px}
      .sp-pin-card h2{margin:0;color:#fff;font-size:23px;font-weight:800;letter-spacing:-.5px}
      .sp-pin-copy{max-width:285px;margin:9px auto 22px;color:#a9bbcc;font-size:12px;line-height:1.6}
      .sp-pin-label{display:block;margin-bottom:9px;color:#91a8bc;font-size:9px;font-weight:800;letter-spacing:1.6px}
      .sp-pin-input{display:block;width:100%;box-sizing:border-box;padding:15px 12px;border:1px solid rgba(101,230,209,.34);border-radius:14px;outline:none;background:#081526;color:#fff;text-align:center;font-size:25px;font-weight:800;letter-spacing:14px;text-indent:14px;box-shadow:inset 0 1px 8px rgba(0,0,0,.24);transition:border-color .18s,box-shadow .18s}
      .sp-pin-input:focus{border-color:#65e6d1;box-shadow:0 0 0 3px rgba(101,230,209,.12)}
      .sp-pin-input.is-invalid{border-color:#ff8585}
      .sp-pin-error{min-height:16px;margin:7px 0 8px;color:#ff9a9a;font-size:11px}
      .sp-pin-submit{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;padding:14px;border:0;border-radius:13px;background:linear-gradient(100deg,#65e6d1,#8af0d8);color:#092239;font-size:13px;font-weight:900;cursor:pointer;box-shadow:0 8px 24px rgba(101,230,209,.16)}
      .sp-pin-submit span{font-size:18px;line-height:12px}
      .sp-pin-cancel{width:100%;margin-top:9px;padding:10px;border:0;background:transparent;color:#9fb1c2;font-size:12px;font-weight:700;cursor:pointer}
      .sp-pin-foot{display:flex;align-items:center;justify-content:center;gap:7px;margin:13px 0 0;color:#71889e;font-size:10px}
      .sp-pin-foot span{color:#65e6d1}
      @keyframes spPinFade{from{opacity:0}to{opacity:1}}
      @keyframes spPinRise{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:translateY(0) scale(1)}}
      body.sp-salary-locked [data-financial],
      body.sp-salary-locked #hourlyRate,
      body.sp-salary-locked #historyBody tr>*:nth-child(4),
      body.sp-salary-locked #historySection thead th:nth-child(4),
      body.sp-salary-locked #monthlyCard #monthPay{display:none!important}
      body.sp-salary-locked #hourlyRate{display:none!important}
      body.sp-salary-locked #hourlyRate{visibility:hidden!important}
      body.sp-salary-locked .field:has(#hourlyRate){display:none!important}
      @media(max-width:600px){#salaryPrivacyToggle{font-size:10px;padding:8px 9px}.top{align-items:flex-start}.top>div:last-child{flex-wrap:wrap;justify-content:flex-end}.sp-pin-card{padding:24px 20px 18px;border-radius:22px}.sp-pin-lock{margin-top:18px}}
      @media(prefers-reduced-motion:reduce){.sp-pin-overlay,.sp-pin-card{animation:none}}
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
