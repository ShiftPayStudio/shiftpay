/* ShiftPay Premium: Supabase auth, manual payment request and five Premium tools. */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://sfiovkercsdxvbwpnbup.supabase.co';
  // Supabase publishable/anon key is intended for browser use with RLS enabled.
  const SUPABASE_ANON_KEY = 'sb_publishable_GW1XLknDWIiOal2kbSHdbA_QJ8l9sWn';
  const PRICE = 9.90;
  const $ = id => document.getElementById(id);
  const requiredIds = [
    'premiumStatus','premiumSignup','premiumLogin','premiumLogout','premiumSubmit',
    'premiumSummary','premiumCalendar','premiumOT','premiumBudget','premiumPDF',
    'premiumEmail','premiumPassword','premiumPayment','premiumFeatures',
    'premiumMonth','premiumReference','budgetAmount','premiumOutput'
  ];
  if (!requiredIds.every(id => $(id))) return;

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    $('premiumStatus').textContent = 'Unable to load the Premium connection. Please refresh the page.';
    return;
  }

  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  let user = null;
  let premium = false;
  let pendingPayment = false;

  function getRecords() {
    try {
      const value = JSON.parse(localStorage.getItem('shiftpay_records') || '[]');
      return Array.isArray(value) ? value : [];
    } catch (_) { return []; }
  }
  function selectedMonth() {
    return $('premiumMonth').value || new Date().toISOString().slice(0,7);
  }
  function monthRecords() {
    return getRecords().filter(r => String(r.date || '').startsWith(selectedMonth()));
  }
  function sum(rows, key) {
    return rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);
  }
  function money(value) {
    return new Intl.NumberFormat('ms-MY',{style:'currency',currency:'MYR'}).format(Number(value) || 0);
  }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function output(html) { $('premiumOutput').innerHTML = html; }
  function updateCalculatorPremiumFlag() {
    window.shiftPayPremiumActive = premium;
    window.dispatchEvent(new Event('shiftpay-premium-state'));
  }
  function showState() {
    $('premiumPayment').hidden = !user || premium;
    $('premiumFeatures').hidden = !premium;
    $('premiumLogout').hidden = !user;
    $('premiumSignup').hidden = !!user;
    $('premiumLogin').hidden = !!user;
  }

  async function refresh() {
    const sessionResult = await db.auth.getSession();
    if (sessionResult.error) {
      $('premiumStatus').textContent = 'Unable to check account status. Please refresh.';
      return;
    }
    user = sessionResult.data.session?.user || null;
    premium = false;
    pendingPayment = false;

    if (user) {
      const [subResult, paymentResult] = await Promise.all([
        db.from('subscriptions').select('status,expires_at').eq('user_id',user.id).maybeSingle(),
        db.from('payment_requests').select('status,created_at').eq('user_id',user.id).eq('status','pending').order('created_at',{ascending:false}).limit(1)
      ]);
      if (!subResult.error && subResult.data && subResult.data.status === 'active' &&
          subResult.data.expires_at && new Date(subResult.data.expires_at).getTime() > Date.now()) {
        premium = true;
      }
      pendingPayment = !paymentResult.error && Array.isArray(paymentResult.data) && paymentResult.data.length > 0;
    }

    if (!user) $('premiumStatus').textContent = 'Free plan · Create an account or log in to upgrade.';
    else if (premium) $('premiumStatus').textContent = 'Premium active · Enjoy all five Premium tools.';
    else if (pendingPayment) $('premiumStatus').textContent = 'Payment submitted · Waiting for admin verification.';
    else $('premiumStatus').textContent = 'Logged in · Pay RM9.90 for 30 days of Premium.';

    showState();
    updateCalculatorPremiumFlag();
  }

  $('premiumSignup').onclick = async () => {
    const email = $('premiumEmail').value.trim();
    const password = $('premiumPassword').value;
    if (!email || password.length < 8) return alert('Enter a valid email and a password with at least 8 characters.');
    const {error} = await db.auth.signUp({email,password});
    if (error) return alert(error.message);
    alert('Account request submitted. Check your email to confirm the account if prompted, then log in.');
    await refresh();
  };

  $('premiumLogin').onclick = async () => {
    const email = $('premiumEmail').value.trim();
    const password = $('premiumPassword').value;
    if (!email || !password) return alert('Enter your email and password.');
    const {error} = await db.auth.signInWithPassword({email,password});
    if (error) return alert(error.message);
    await refresh();
  };

  $('premiumLogout').onclick = async () => {
    const {error} = await db.auth.signOut();
    if (error) return alert(error.message);
    output('');
    await refresh();
  };

  $('premiumSubmit').onclick = async () => {
    if (!user) return alert('Please log in first.');
    if (premium) return alert('Your Premium subscription is already active.');
    if (pendingPayment) return alert('Your payment request is already waiting for admin verification.');
    const reference = $('premiumReference').value.trim();
    if (reference.length < 5) return alert('Enter the transaction reference (at least 5 characters).');
    const {error} = await db.from('payment_requests').insert({
      user_id:user.id, reference, amount:PRICE, currency:'MYR', method:'TNG_QR', status:'pending'
    });
    if (error) return alert(error.message);
    $('premiumReference').value = '';
    alert('Payment reference received. Premium will activate after the admin verifies the TNG Merchant transaction.');
    await refresh();
  };

  function requirePremium() {
    if (!premium) { alert('This tool is available to Premium members only.'); return false; }
    return true;
  }

  // 1. Monthly Salary Summary
  $('premiumSummary').onclick = () => {
    if (!requirePremium()) return;
    const rows = monthRecords();
    output(`<strong>Monthly Salary Summary · ${escapeHtml(selectedMonth())}</strong><br>`+
      `Work days: ${rows.length}<br>Total hours: ${sum(rows,'hours').toFixed(2)} h<br>`+
      `Overtime: ${sum(rows,'ot').toFixed(2)} h<br>Estimated pay: <strong>${money(sum(rows,'total'))}</strong>`);
  };

  // 2. Work Calendar
  $('premiumCalendar').onclick = () => {
    if (!requirePremium()) return;
    const rows = monthRecords().sort((a,b) => String(a.date||'').localeCompare(String(b.date||'')));
    if (!rows.length) return output(`<strong>Work Calendar · ${escapeHtml(selectedMonth())}</strong><br>No work records for this month.`);
    const body = rows.map(r => `<tr><td>${escapeHtml(r.date)}</td><td>${Number(r.hours||0).toFixed(2)} h</td><td>${Number(r.ot||0).toFixed(2)} h</td><td>${money(r.total)}</td></tr>`).join('');
    output(`<strong>Work Calendar · ${escapeHtml(selectedMonth())}</strong><div class="tablewrap"><table><thead><tr><th>Date</th><th>Hours</th><th>OT</th><th>Pay</th></tr></thead><tbody>${body}</tbody></table></div>`);
  };

  // 3. Advanced OT Calculator: Sunday 2.0x; Monday-Saturday 1.5x.
  $('premiumOT').onclick = () => {
    if (!requirePremium()) return;
    const defaultDate = $('workDate')?.value || new Date().toISOString().slice(0,10);
    const date = prompt('Work date (YYYY-MM-DD):',defaultDate);
    if (!date) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(`${date}T12:00:00`).getTime())) return alert('Enter a valid date in YYYY-MM-DD format.');
    const hours = Number(prompt('Overtime hours:', '2'));
    if (!Number.isFinite(hours) || hours < 0) return alert('Enter valid overtime hours.');
    const rate = Number($('hourlyRate')?.value || 13);
    if (!Number.isFinite(rate) || rate < 0) return alert('Enter a valid hourly rate in the calculator.');
    const sunday = new Date(`${date}T12:00:00`).getDay() === 0;
    const multiplier = sunday ? 2 : 1.5;
    output(`Advanced OT · ${escapeHtml(date)} (${sunday?'Sunday':'Monday–Saturday'})<br>`+
      `Multiplier: <strong>${multiplier.toFixed(1)}x</strong><br>Hourly rate: ${money(rate)}<br>`+
      `Overtime pay: <strong>${money(hours*rate*multiplier)}</strong>`);
  };

  // 4. Salary Budget
  $('premiumBudget').onclick = () => {
    if (!requirePremium()) return;
    const budget = Number($('budgetAmount').value);
    if (!Number.isFinite(budget) || budget < 0 || $('budgetAmount').value === '') return alert('Enter a valid monthly budget.');
    const earned = sum(monthRecords(),'total');
    const remaining = budget-earned;
    output(`Salary Budget · ${escapeHtml(selectedMonth())}<br>Monthly budget: ${money(budget)}<br>`+
      `Recorded pay: ${money(earned)}<br>Remaining: <strong>${money(remaining)}</strong>`);
  };

  // 5. Salary Report PDF (opens the browser print dialog; choose Save as PDF).
  $('premiumPDF').onclick = () => {
    if (!requirePremium()) return;
    const rows = monthRecords().sort((a,b) => String(a.date||'').localeCompare(String(b.date||'')));
    const tableRows = rows.map(r => `<tr><td>${escapeHtml(r.date)}</td><td>${Number(r.hours||0).toFixed(2)}</td><td>${Number(r.ot||0).toFixed(2)}</td><td>${money(r.total)}</td></tr>`).join('');
    const report = `<h1>ShiftPay Salary Report</h1><p>Month: ${escapeHtml(selectedMonth())}</p>`+
      `<p>Work days: ${rows.length}<br>Total hours: ${sum(rows,'hours').toFixed(2)}<br>OT hours: ${sum(rows,'ot').toFixed(2)}</p>`+
      `<h2>Total pay: ${money(sum(rows,'total'))}</h2><table><thead><tr><th>Date</th><th>Hours</th><th>OT</th><th>Pay</th></tr></thead><tbody>${tableRows}</tbody></table>`;
    const w = window.open('','_blank');
    if (!w) return alert('Allow pop-ups to create the PDF report.');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>ShiftPay Salary Report</title><style>body{font:14px Arial,sans-serif;padding:24px;color:#14243a}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccd4df;padding:8px;text-align:left}h1{color:#102544}</style></head><body>${report}<script>window.onload=()=>window.print()<\/script></body></html>`);
    w.document.close();
  };

  $('premiumMonth').value = new Date().toISOString().slice(0,7);
  db.auth.onAuthStateChange(() => { setTimeout(() => { refresh().catch(() => {}); },0); });
  refresh().catch(error => { $('premiumStatus').textContent = 'Premium status could not be loaded: ' + error.message; });
})();
