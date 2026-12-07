/* ShiftPay Premium - Stripe Sandbox */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://sfiovkercsdxvbwpnbup.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_GW1XLknDWIiOal2kbSHdbA_QJ8l9sWn';
  const CHECKOUT_URL = `${SUPABASE_URL}/functions/v1/create-checkout-test`;

  // Correct Stripe Sandbox Price IDs
  const MONTHLY_PRICE = 'price_1UjwMCFpTAZkOm896TuFkXgl';
  const YEARLY_PRICE = 'price_1UjwNEFpTAZkOm89vnSERD8e';

  const $ = id => document.getElementById(id);

  const db = window.supabase?.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

  let user = null;
  let session = null;
  let premium = false;
  let checking = false;

  function records() {
    try {
      const data = JSON.parse(localStorage.getItem('shiftpay_records') || '[]');
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return [];
    }
  }

  function selectedMonth() {
    return $('premiumMonthInput')?.value ||
      new Date().toISOString().slice(0, 7);
  }

  function monthRecords() {
    return records().filter(r =>
      String(r.date || '').startsWith(selectedMonth())
    );
  }

  function sum(rows, field) {
    return rows.reduce((total, r) =>
      total + (Number(r[field]) || 0), 0);
  }

  function money(amount, currency = 'MYR') {
    try {
      return new Intl.NumberFormat('en-MY', {
        style: 'currency',
        currency
      }).format(Number(amount) || 0);
    } catch (_) {
      return `${currency} ${(Number(amount) || 0).toFixed(2)}`;
    }
  }

  function safe(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[c]);
  }

  function showOutput(html) {
    $('premiumOutput').hidden = false;
    $('premiumOutput').innerHTML = html;
  }

  function buildPremiumInterface() {
    // Replace the old manual TNG payment reference form.
    $('premiumPayment').innerHTML = `
      <div style="margin-bottom:12px">
        <b>Choose your Premium plan</b>
        <p style="font-size:12px;color:var(--muted)">
          Stripe Sandbox testing. No real payment will be charged.
        </p>
      </div>
      <div class="actions">
        <button class="gold" id="premiumMonthly" type="button">
          Monthly · RM20
        </button>
        <button class="gold" id="premiumYearly" type="button">
          Yearly · RM250
        </button>
      </div>
    `;

    // Build Premium tools using the existing HTML container.
    $('premiumFeatures').innerHTML = `
      <div style="margin-top:18px">
        <h3 style="font-size:15px">Premium tools</h3>

        <div class="field">
          <label for="premiumMonthInput">SELECT MONTH</label>
          <input id="premiumMonthInput" type="month">
        </div>

        <div class="actions">
          <button class="secondary" id="premiumSummaryBtn" type="button">
            Monthly Salary Summary
          </button>
          <button class="secondary" id="premiumCalendarBtn" type="button">
            Work Calendar
          </button>
          <button class="secondary" id="premiumOTBtn" type="button">
            Advanced OT Calculator
          </button>
          <button class="secondary" id="premiumBudgetBtn" type="button">
            Salary Budget
          </button>
          <button class="secondary" id="premiumPDFBtn" type="button">
            Salary Report PDF
          </button>
        </div>

        <div class="field" style="margin-top:14px">
          <label for="premiumBudgetInput">MONTHLY BUDGET (RM)</label>
          <input id="premiumBudgetInput" type="number"
            min="0" step="0.01" placeholder="Example: 3000">
        </div>
      </div>
    `;

    $('premiumMonthInput').value =
      new Date().toISOString().slice(0, 7);

    // Hide old empty feature placeholders; keep the actual output.
    ['premiumMonth', 'premiumSummary', 'premiumCalendar',
     'premiumOT', 'premiumBudget', 'premiumPDF'].forEach(id => {
      if ($(id)) $(id).hidden = true;
    });

    $('premiumOutput').style.marginTop = '14px';

    // Connect buttons only after creating them.
    $('premiumMonthly').onclick = () => startCheckout(MONTHLY_PRICE);
    $('premiumYearly').onclick = () => startCheckout(YEARLY_PRICE);

    $('premiumSummaryBtn').onclick = monthlySummary;
    $('premiumCalendarBtn').onclick = workCalendar;
    $('premiumOTBtn').onclick = advancedOT;
    $('premiumBudgetBtn').onclick = salaryBudget;
    $('premiumPDFBtn').onclick = salaryPDF;
  }

  function showState() {
    $('premiumSignup').hidden = !!user;
    $('premiumLogin').hidden = !!user;
    $('premiumLogout').hidden = !user;

    $('premiumPayment').hidden = !user || premium;
    $('premiumFeatures').hidden = !premium;

    $('premiumFeatureList').textContent = premium
      ? 'Premium active. Your advanced tools are unlocked.'
      : 'Premium includes advanced tools and reports.';
  }

  function updateCalculator() {
    window.shiftPayPremiumActive = premium;
    window.dispatchEvent(new Event('shiftpay-premium-state'));
  }

  async function refreshStatus() {
    if (!db || checking) return;
    checking = true;

    try {
      const result = await db.auth.getSession();
      if (result.error) throw result.error;

      session = result.data.session || null;
      user = session?.user || null;
      premium = false;

      if (user) {
        const [oldSub, stripeSub] = await Promise.all([
          db.from('subscriptions')
            .select('status,expires_at')
            .eq('user_id', user.id)
            .maybeSingle(),

          db.from('stripe_subscriptions')
            .select('status,current_period_end')
            .eq('user_id', user.id)
            .order('current_period_end', { ascending: false })
            .limit(10)
        ]);

        // Preserve existing manually activated Premium access.
        if (!oldSub.error && oldSub.data) {
          const old = oldSub.data;

          if (
            old.status === 'active' &&
            old.expires_at &&
            new Date(old.expires_at).getTime() > Date.now()
          ) {
            premium = true;
          }
        }

        // Stripe Sandbox subscription access.
        if (!stripeSub.error && Array.isArray(stripeSub.data)) {
          const stripeActive = stripeSub.data.some(item =>
            ['active', 'trialing'].includes(item.status) &&
            item.current_period_end &&
            new Date(item.current_period_end).getTime() > Date.now()
          );

          premium = premium || stripeActive;
        }
      }

      if (!user) {
        $('premiumStatus').textContent =
          'Free plan · Create an account or log in to upgrade.';
      } else if (premium) {
        $('premiumStatus').textContent =
          'Premium active · All Premium tools are unlocked.';
      } else {
        $('premiumStatus').textContent =
          'Logged in · Choose a Premium subscription below.';
      }

      showState();
      updateCalculator();

    } catch (error) {
      console.error('Premium status:', error);
      $('premiumStatus').textContent =
        'Unable to check Premium status. Please refresh.';
    } finally {
      checking = false;
    }
  }

  // Create account.
  $('premiumSignup').onclick = async () => {
    if (!db) return alert('Supabase connection unavailable.');

    const email = $('premiumEmail').value.trim();
    const password = $('premiumPassword').value;

    if (!email || password.length < 8) {
      return alert('Enter a valid email and password with at least 8 characters.');
    }

    const { error } = await db.auth.signUp({ email, password });

    if (error) return alert(error.message);

    alert('Account request submitted. Check your email if confirmation is required.');
    await refreshStatus();
  };

  // Login.
  $('premiumLogin').onclick = async () => {
    if (!db) return alert('Supabase connection unavailable.');

    const email = $('premiumEmail').value.trim();
    const password = $('premiumPassword').value;

    if (!email || !password) {
      return alert('Enter your email and password.');
    }

    const { error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) return alert(error.message);

    await refreshStatus();
  };

  // Logout.
  $('premiumLogout').onclick = async () => {
    if (!db) return;

    const { error } = await db.auth.signOut();

    if (error) return alert(error.message);

    showOutput('');
    await refreshStatus();
  };

  // Stripe Sandbox checkout.
  async function startCheckout(priceId) {
    if (!user || !session?.access_token) {
      return alert('Please log in first.');
    }

    if (premium) {
      return alert('Your Premium subscription is already active.');
    }

    const buttons = [
      $('premiumMonthly'),
      $('premiumYearly')
    ];

    buttons.forEach(b => b.disabled = true);

    $('premiumStatus').textContent =
      'Preparing secure Stripe Sandbox checkout...';

    try {
      const response = await fetch(CHECKOUT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ priceId })
      });

      const data = await response.json();

      if (!response.ok || !data.url) {
        throw new Error(data.error || 'Checkout could not be created.');
      }

      const checkout = new URL(data.url);

      if (checkout.hostname !== 'checkout.stripe.com') {
        throw new Error('Unexpected checkout address.');
      }

      window.location.assign(checkout.href);

    } catch (error) {
      alert(error.message);
      $('premiumStatus').textContent =
        'Checkout could not start. Please try again.';

      buttons.forEach(b => b.disabled = false);
    }
  }

  function requirePremium() {
    if (!premium) {
      alert('This tool is available to Premium members only.');
      return false;
    }
    return true;
  }

  // Monthly salary summary.
  function monthlySummary() {
    if (!requirePremium()) return;

    const rows = monthRecords();

    showOutput(`
      <h3>Monthly Salary Summary · ${safe(selectedMonth())}</h3>
      Work days: ${rows.length}<br>
      Total hours: ${sum(rows, 'hours').toFixed(2)} h<br>
      Overtime: ${sum(rows, 'ot').toFixed(2)} h<br>
      Estimated pay:
      <b>${money(sum(rows, 'total'))}</b>
    `);
  }

  // Work calendar.
  function workCalendar() {
    if (!requirePremium()) return;

    const rows = monthRecords().sort((a, b) =>
      String(a.date || '').localeCompare(String(b.date || ''))
    );

    if (!rows.length) {
      return showOutput(
        `<h3>Work Calendar</h3>No records for ${safe(selectedMonth())}.`
      );
    }

    const body = rows.map(r => `
      <tr>
        <td>${safe(r.date)}</td>
        <td>${Number(r.hours || 0).toFixed(2)}</td>
        <td>${Number(r.ot || 0).toFixed(2)}</td>
        <td>${money(r.total, r.currency || 'MYR')}</td>
        <td>${safe(r.note || '-')}</td>
      </tr>
    `).join('');

    showOutput(`
      <h3>Work Calendar · ${safe(selectedMonth())}</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th><th>Hours</th><th>OT</th><th>Pay</th><th>Note</th>
            </tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    `);
  }

  // Advanced OT calculator: Sunday 2x, other days 1.5x.
  function advancedOT() {
    if (!requirePremium()) return;

    const date = prompt(
      'Work date (YYYY-MM-DD):',
      $('workDate')?.value || new Date().toISOString().slice(0, 10)
    );

    if (!date) return;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(new Date(`${date}T12:00:00`).getTime())) {
      return alert('Enter a valid date.');
    }

    const hours = Number(prompt('Overtime hours:', '2'));
    if (!Number.isFinite(hours) || hours < 0) {
      return alert('Enter valid overtime hours.');
    }

    const rate = Number($('hourlyRate').value);
    if (!Number.isFinite(rate) || rate < 0) {
      return alert('Enter a valid hourly rate.');
    }

    const sunday = new Date(`${date}T12:00:00`).getDay() === 0;
    const multiplier = sunday ? 2 : 1.5;

    showOutput(`
      <h3>Advanced OT · ${safe(date)}</h3>
      Day: ${sunday ? 'Sunday' : 'Monday–Saturday'}<br>
      Multiplier: <b>${multiplier}x</b><br>
      Hourly rate: ${money(rate)}<br>
      Overtime pay:
      <b>${money(hours * rate * multiplier)}</b>
    `);
  }

  // Salary budget.
  function salaryBudget() {
    if (!requirePremium()) return;

    const input = $('premiumBudgetInput');
    const budget = Number(input.value);

    if (input.value === '' || !Number.isFinite(budget) || budget < 0) {
      return alert('Enter a valid monthly budget.');
    }

    const earned = sum(monthRecords(), 'total');

    showOutput(`
      <h3>Salary Budget · ${safe(selectedMonth())}</h3>
      Monthly budget: ${money(budget)}<br>
      Recorded pay: ${money(earned)}<br>
      Remaining:
      <b>${money(budget - earned)}</b>
    `);
  }

  // Print / save salary report as PDF.
  function salaryPDF() {
    if (!requirePremium()) return;

    const rows = monthRecords().sort((a, b) =>
      String(a.date || '').localeCompare(String(b.date || ''))
    );

    const body = rows.map(r => `
      <tr>
        <td>${safe(r.date)}</td>
        <td>${Number(r.hours || 0).toFixed(2)}</td>
        <td>${Number(r.ot || 0).toFixed(2)}</td>
        <td>${money(r.total, r.currency || 'MYR')}</td>
        <td>${safe(r.note || '-')}</td>
      </tr>
    `).join('');

    const report = `
      <h1>ShiftPay Salary Report</h1>
      <p>Month: ${safe(selectedMonth())}</p>
      <p>Work days: ${rows.length}<br>
      Total hours: ${sum(rows, 'hours').toFixed(2)}<br>
      OT hours: ${sum(rows, 'ot').toFixed(2)}</p>
      <h2>Total pay: ${money(sum(rows, 'total'))}</h2>
      <table>
        <thead>
          <tr><th>Date</th><th>Hours</th><th>OT</th><th>Pay</th><th>Note</th></tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
    `;

    const win = window.open('', '_blank');

    if (!win) {
      return alert('Allow pop-ups to create the PDF report.');
    }

    win.document.write(`
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>ShiftPay Salary Report</title>
        <style>
          body{font:14px Arial;padding:24px;color:#14243a}
          table{border-collapse:collapse;width:100%}
          th,td{border:1px solid #ccd4df;padding:8px;text-align:left}
        </style>
      </head>
      <body>
        ${report}
        <script>
          window.onload=()=>window.print();
        <\/script>
      </body>
      </html>
    `);

    win.document.close();
  }

  // Build the buttons before connecting their click actions.
  buildPremiumInterface();

  // Checkout return message.
  const params = new URLSearchParams(window.location.search);

  if (params.get('checkout') === 'success') {
    $('premiumStatus').textContent =
      'Payment submitted. Confirming your subscription...';
    window.history.replaceState({}, '', window.location.pathname);
  } else if (params.get('checkout') === 'cancel') {
    $('premiumStatus').textContent =
      'Checkout cancelled. You can try again.';
    window.history.replaceState({}, '', window.location.pathname);
  }

  if (db) {
    db.auth.onAuthStateChange(() => {
      setTimeout(refreshStatus, 0);
    });
    refreshStatus();
  } else {
    $('premiumStatus').textContent =
      'Supabase connection unavailable. Please refresh.';
  }
})();
