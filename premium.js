
/* ShiftPay Premium - Stripe Sandbox subscriptions */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://sfiovkercsdxvbwpnbup.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_GW1XLknDWIiOal2kbSHdbA_QJ8l9sWn';

  const CHECKOUT_FUNCTION =
    `${SUPABASE_URL}/functions/v1/create-checkout-test`;

  const MONTHLY_PRICE = 'price_1UjwNEFpTAZkOm89vnSERD8e';
  const YEARLY_PRICE = 'price_1UjwMCFpTAZkOm896TuFkXgl';

  const $ = id => document.getElementById(id);

  const required = [
    'premiumStatus', 'premiumSignup', 'premiumLogin',
    'premiumLogout', 'premiumPayment', 'premiumFeatures',
    'premiumMonth', 'premiumBudget', 'premiumSummary',
    'premiumCalendar', 'premiumOT', 'premiumPDF',
    'premiumEmail', 'premiumPassword', 'premiumOutput'
  ];

  if (!required.every(id => $(id))) {
    console.error('ShiftPay Premium: required HTML elements are missing.');
    return;
  }

  if (!window.supabase ||
      typeof window.supabase.createClient !== 'function') {
    $('premiumStatus').textContent =
      'Connection unavailable. Please refresh the page.';
    return;
  }

  const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  let user = null;
  let session = null;
  let premium = false;
  let checking = false;

  function records() {
    try {
      const data = JSON.parse(
        localStorage.getItem('shiftpay_records') || '[]'
      );
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return [];
    }
  }

  function monthValue() {
    return $('premiumMonthInput')?.value ||
      new Date().toISOString().slice(0, 7);
  }

  function monthlyRecords() {
    return records().filter(record =>
      String(record.date || '').startsWith(monthValue())
    );
  }

  function sum(rows, key) {
    return rows.reduce(
      (total, row) => total + (Number(row[key]) || 0), 0
    );
  }

  function money(value) {
    return new Intl.NumberFormat('en-MY', {
      style: 'currency',
      currency: 'MYR'
    }).format(Number(value) || 0);
  }

  function safe(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  function output(html) {
    $('premiumOutput').hidden = false;
    $('premiumOutput').innerHTML = html;
  }

  function setupInterface() {
    $('premiumPayment').innerHTML = `
      <div style="margin-bottom:12px">
        <b>Choose your Premium plan</b>
        <p style="font-size:12px;color:var(--muted)">
          Sandbox testing only. No real payment will be charged.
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

    $('premiumFeatures').hidden = false;
    $('premiumFeatures').innerHTML = `
      <div style="margin-top:18px">
        <b>Premium tools</b>
        <div class="field" style="margin-top:12px">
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
        <div class="field" style="margin-top:12px">
          <label for="premiumBudgetInput">MONTHLY BUDGET (RM)</label>
          <input id="premiumBudgetInput" type="number"
            min="0" step="0.01" placeholder="Example: 3000">
        </div>
      </div>
    `;

    $('premiumOutput').hidden = false;
    $('premiumOutput').style.marginTop = '16px';

    $('premiumMonth').hidden = true;
    $('premiumBudget').hidden = true;
    $('premiumSummary').hidden = true;
    $('premiumCalendar').hidden = true;
    $('premiumOT').hidden = true;
    $('premiumPDF').hidden = true;

    $('premiumMonthInput').value =
      new Date().toISOString().slice(0, 7);
  }

  function showState() {
    $('premiumSignup').hidden = !!user;
    $('premiumLogin').hidden = !!user;
    $('premiumLogout').hidden = !user;
    $('premiumPayment').hidden = !user || premium;
    $('premiumFeatures').hidden = !premium;
  }

  function updateCalculatorFlag() {
    window.shiftPayPremiumActive = premium;
    window.dispatchEvent(new Event('shiftpay-premium-state'));
  }

  async function refresh() {
    if (checking) return;
    checking = true;

    try {
      const result = await db.auth.getSession();

      if (result.error) throw result.error;

      session = result.data.session || null;
      user = session?.user || null;
      premium = false;

      if (user) {
        const [oldResult, stripeResult] = await Promise.all([
          db.from('subscriptions')
            .select('status,expires_at')
            .eq('user_id', user.id)
            .maybeSingle(),

          db.from('stripe_subscriptions')
            .select('status,current_period_end')
            .eq('user_id', user.id)
            .order('current_period_end', { ascending: false })
            .limit(1)
        ]);

        // Keep existing manually activated Premium access.
        if (!oldResult.error && oldResult.data) {
          const old = oldResult.data;

          if (
            old.status === 'active' &&
            old.expires_at &&
            new Date(old.expires_at).getTime() > Date.now()
          ) {
            premium = true;
          }
        }

        // Check Stripe subscription updated by the webhook.
        if (!stripeResult.error &&
            Array.isArray(stripeResult.data)) {
          premium = premium || stripeResult.data.some(item =>
            ['active', 'trialing'].includes(item.status) &&
            item.current_period_end &&
            new Date(item.current_period_end).getTime() > Date.now()
          );
        }
      }

      if (!user) {
        $('premiumStatus').textContent =
          'Free plan · Create an account or log in to upgrade.';
      } else if (premium) {
        $('premiumStatus').textContent =
          'Premium active · All five Premium tools are unlocked.';
      } else {
        $('premiumStatus').textContent =
          'Logged in · Choose a Premium subscription below.';
      }

      showState();
      updateCalculatorFlag();

    } catch (error) {
      console.error('Premium status error:', error);
      $('premiumStatus').textContent =
        'Unable to check Premium status. Please refresh.';
    } finally {
      checking = false;
    }
  }

  $('premiumSignup').onclick = async () => {
    const email = $('premiumEmail').value.trim();
    const password = $('premiumPassword').value;

    if (!email || password.length < 8) {
      return alert('Enter a valid email and password with at least 8 characters.');
    }

    const { error } = await db.auth.signUp({ email, password });

    if (error) return alert(error.message);

    alert('Account request submitted. Check your email if confirmation is required, then log in.');
    await refresh();
  };

  $('premiumLogin').onclick = async () => {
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

    await refresh();
  };

  $('premiumLogout').onclick = async () => {
    const { error } = await db.auth.signOut();

    if (error) return alert(error.message);

    output('');
    await refresh();
  };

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

    buttons.forEach(button => {
      if (button) button.disabled = true;
    });

    $('premiumStatus').textContent =
      'Preparing secure Stripe Sandbox checkout...';

    try {
      const response = await fetch(CHECKOUT_FUNCTION, {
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
        throw new Error(
          data.error || 'Unable to create checkout session.'
        );
      }

      const checkoutUrl = new URL(data.url);

      if (checkoutUrl.hostname !== 'checkout.stripe.com') {
        throw new Error('Unexpected checkout address.');
      }

      window.location.assign(checkoutUrl.href);

    } catch (error) {
      alert(error.message);
      $('premiumStatus').textContent =
        'Checkout could not start. Please try again.';
      buttons.forEach(button => {
        if (button) button.disabled = false;
      });
    }
  }

  $('premiumMonthly').onclick = () =>
    startCheckout(MONTHLY_PRICE);

  $('premiumYearly').onclick = () =>
    startCheckout(YEARLY_PRICE);

  function requirePremium() {
    if (!premium) {
      alert('This tool is available to Premium members only.');
      return false;
    }
    return true;
  }

  // Monthly salary summary
  $('premiumSummaryBtn').onclick = () => {
    if (!requirePremium()) return;

    const rows = monthlyRecords();

    output(`
      <b>Monthly Salary Summary · ${safe(monthValue())}</b><br>
      Work days: ${rows.length}<br>
      Total hours: ${sum(rows, 'hours').toFixed(2)} h<br>
      Overtime: ${sum(rows, 'ot').toFixed(2)} h<br>
      Estimated pay: <b>${money(sum(rows, 'total'))}</b>
    `);
  };

  // Work calendar
  $('premiumCalendarBtn').onclick = () => {
    if (!requirePremium()) return;

    const rows = monthlyRecords().sort((a, b) =>
      String(a.date || '').localeCompare(String(b.date || ''))
    );

    if (!rows.length) {
      return output(
        `<b>Work Calendar · ${safe(monthValue())}</b><br>No work records found.`
      );
    }

    const body = rows.map(row => `
      <tr>
        <td>${safe(row.date)}</td>
        <td>${Number(row.hours || 0).toFixed(2)} h</td>
        <td>${Number(row.ot || 0).toFixed(2)} h</td>
        <td>${money(row.total)}</td>
        <td>${safe(row.note || '-')}</td>
      </tr>
    `).join('');

    output(`
      <b>Work Calendar · ${safe(monthValue())}</b>
      <div class="tablewrap">
        <table>
          <thead>
            <tr><th>Date</th><th>Hours</th><th>OT</th><th>Pay</th><th>Note</th></tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    `);
  };

  // Advanced overtime calculator
  $('premiumOTBtn').onclick = () => {
    if (!requirePremium()) return;

    const defaultDate =
      $('workDate')?.value || new Date().toISOString().slice(0, 10);

    const date = prompt('Work date (YYYY-MM-DD):', defaultDate);
    if (!date) return;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(new Date(`${date}T12:00:00`).getTime())) {
      return alert('Enter a valid date in YYYY-MM-DD format.');
    }

    const hours = Number(prompt('Overtime hours:', '2'));

    if (!Number.isFinite(hours) || hours < 0) {
      return alert('Enter valid overtime hours.');
    }

    const rate = Number($('hourlyRate')?.value || 13);

    if (!Number.isFinite(rate) || rate < 0) {
      return alert('Enter a valid hourly rate.');
    }

    const sunday =
      new Date(`${date}T12:00:00`).getDay() === 0;

    const multiplier = sunday ? 2 : 1.5;

    output(`
      <b>Advanced OT · ${safe(date)}</b><br>
      Day: ${sunday ? 'Sunday' : 'Monday–Saturday'}<br>
      Multiplier: <b>${multiplier.toFixed(1)}x</b><br>
      Hourly rate: ${money(rate)}<br>
      Overtime pay: <b>${money(hours * rate * multiplier)}</b>
    `);
  };

  // Salary budget
  $('premiumBudgetBtn').onclick = () => {
    if (!requirePremium()) return;

    const input = $('premiumBudgetInput');
    const budget = Number(input.value);

    if (input.value === '' || !Number.isFinite(budget) || budget < 0) {
      return alert('Enter a valid monthly budget.');
    }

    const earned = sum(monthlyRecords(), 'total');
    const remaining = budget - earned;

    output(`
      <b>Salary Budget · ${safe(monthValue())}</b><br>
      Monthly budget: ${money(budget)}<br>
      Recorded pay: ${money(earned)}<br>
      Remaining: <b>${money(remaining)}</b>
    `);
  };

  // Salary report PDF
  $('premiumPDFBtn').onclick = () => {
    if (!requirePremium()) return;

    const rows = monthlyRecords().sort((a, b) =>
      String(a.date || '').localeCompare(String(b.date || ''))
    );

    const tableRows = rows.map(row => `
      <tr>
        <td>${safe(row.date)}</td>
        <td>${Number(row.hours || 0).toFixed(2)}</td>
        <td>${Number(row.ot || 0).toFixed(2)}</td>
        <td>${money(row.total)}</td>
        <td>${safe(row.note || '-')}</td>
      </tr>
    `).join('');

    const report = `
      <h1>ShiftPay Salary Report</h1>
      <p>Month: ${safe(monthValue())}</p>
      <p>Work days: ${rows.length}<br>
      Total hours: ${sum(rows, 'hours').toFixed(2)}<br>
      OT hours: ${sum(rows, 'ot').toFixed(2)}</p>
      <h2>Total pay: ${money(sum(rows, 'total'))}</h2>
      <table>
        <thead>
          <tr><th>Date</th><th>Hours</th><th>OT</th><th>Pay</th><th>Note</th></tr>
        </thead>
        <tbody>${tableRows}</tbody>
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
          body{font:14px Arial,sans-serif;padding:24px;color:#14243a}
          table{border-collapse:collapse;width:100%}
          th,td{border:1px solid #ccd4df;padding:8px;text-align:left}
          h1{color:#102544}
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
  };

  setupInterface();

  db.auth.onAuthStateChange(() => {
    setTimeout(() => refresh(), 0);
  });

  // Show checkout result after returning from Stripe.
  const params = new URLSearchParams(window.location.search);

  if (params.get('checkout') === 'success') {
    $('premiumStatus').textContent =
      'Payment submitted. Confirming your Premium subscription...';
    window.history.replaceState({}, '', window.location.pathname);
  } else if (params.get('checkout') === 'cancel') {
    $('premiumStatus').textContent =
      'Checkout cancelled. You can try again when ready.';
    window.history.replaceState({}, '', window.location.pathname);
  }

  refresh();
})();
