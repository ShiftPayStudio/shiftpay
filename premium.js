
/* ShiftPay Premium Dashboard
   Compact One-Page Layout
   Stripe Sandbox + Supabase Auth
*/
(() => {
  'use strict';

  const SUPABASE_URL = 'https://sfiovkercsdxvbwpnbup.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_GW1XLknDWIiOal2kbSHdbA_QJ8l9sWn';
  const CHECKOUT_URL = `${SUPABASE_URL}/functions/v1/create-checkout-test`;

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
  let activeModule = 'overview';

  const modules = [
    { id: 'overview', name: 'Company Dashboard', icon: '▦' },
    { id: 'employees', name: 'Employee Management', icon: '♙' },
    { id: 'payroll', name: 'Multi-Employee Payroll', icon: '＄' },
    { id: 'payslips', name: 'Payslip Studio (PDF)', icon: '▤' },
    { id: 'departments', name: 'Company & Department Setup', icon: '▣' },
    { id: 'reports', name: 'Payroll Reports & Export', icon: '▥' },
    { id: 'approval', name: 'Payroll Approval & Audit Trail', icon: '✓' }
  ];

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

  function showOutput(html) {
    const output = $('premiumOutput');
    if (!output) return;
    output.hidden = false;
    output.innerHTML = html;
  }

  function injectStyles() {
    let style = $('shiftpayPremiumStyles');

    if (!style) {
      style = document.createElement('style');
      style.id = 'shiftpayPremiumStyles';
    }

    style.textContent = `
      #premiumSection {
        display: none !important;
      }

      #premiumAccountPanel [hidden],
      #premiumFeatures[hidden],
      #premiumPayment[hidden] {
        display: none !important;
      }

      #premiumAccountPanel {
        padding: 10px !important;
        margin-top: 6px !important;
        margin-bottom: 10px !important;
      }

      #premiumAccountPanel .section-head,
      #premiumFeatureList {
        display: none !important;
      }

      #premiumStatus {
        display: block !important;
        color: #b8d8ff !important;
        font-size: 11px !important;
        margin: 0 0 8px !important;
        line-height: 1.5;
      }

      #premiumAccountPanel .fields {
        gap: 7px;
        margin-bottom: 8px;
      }

      #premiumAccountPanel .field label {
        font-size: 10px;
      }

      #premiumAccountPanel input {
        padding: 9px;
        font-size: 12px;
      }

      #premiumAccountPanel .actions {
        gap: 6px;
        flex-wrap: wrap;
        margin-top: 6px;
      }

      #premiumAccountPanel .actions button {
        padding: 8px 11px;
        font-size: 11px;
      }

      #premiumPayment {
        margin-top: 8px !important;
        padding-top: 8px !important;
      }

      #premiumFeatures {
        margin-top: 8px;
      }

      .sp-dashboard {
        color: var(--text, #edf5ff);
      }

      .sp-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 10px;
      }

      .sp-head h2 {
        font-size: 17px;
        margin: 0 0 3px;
      }

      .sp-muted {
        color: var(--muted, #9bb1cf);
        font-size: 11px;
      }

      .sp-layout {
        display: grid;
        grid-template-columns: 175px minmax(0, 1fr);
        gap: 9px;
      }

      .sp-nav {
        display: grid;
        gap: 5px;
        align-content: start;
      }

      .sp-nav button {
        width: 100%;
        text-align: left;
        background: #091b35;
        border: 1px solid #1b3c68;
        color: #c8d9ee;
        border-radius: 8px;
        padding: 8px;
        font-size: 11px;
      }

      .sp-nav button.active {
        background: #1059a5;
        border-color: #278cff;
        color: white;
      }

      .sp-content {
        min-width: 0;
        background: linear-gradient(145deg, #0d2c55, #081a34);
        border: 1px solid #1b3c68;
        border-radius: 12px;
        padding: 11px;
      }

      .sp-content h3 {
        font-size: 14px;
        margin: 0 0 5px;
      }

      .sp-kpis {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 6px;
        margin: 10px 0;
      }

      .sp-kpi {
        background: #071831;
        border: 1px solid #1b3c68;
        border-radius: 9px;
        padding: 8px;
        min-width: 0;
      }

      .sp-kpi small {
        display: block;
        color: #9bb1cf;
        font-size: 9px;
      }

      .sp-kpi strong {
        display: block;
        font-size: 15px;
        margin-top: 5px;
        overflow-wrap: anywhere;
      }

      .sp-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }

      .sp-panel {
        background: #071831;
        border: 1px solid #1b3c68;
        border-radius: 9px;
        padding: 10px;
        min-width: 0;
      }

      .sp-panel h4 {
        font-size: 11px;
        margin: 0 0 7px;
      }

      .sp-empty {
        padding: 14px 8px;
        text-align: center;
        color: #9bb1cf;
        font-size: 11px;
        line-height: 1.6;
      }

      .sp-list {
        display: grid;
        gap: 6px;
      }

      .sp-row {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        padding: 8px;
        border-bottom: 1px solid #1b3c68;
        font-size: 10px;
      }

      .sp-tag {
        display: inline-block;
        padding: 4px 7px;
        border-radius: 20px;
        background: #123b63;
        color: #9bd2ff;
        font-size: 9px;
      }

      /* GOLD PREMIUM BADGE */
      #premiumFeatures .sp-head .sp-tag {
        background: linear-gradient(100deg, #ffe58b, #ffbd28) !important;
        color: #342200 !important;
        border: 1px solid #d9a62c;
        font-weight: 800;
      }

      /* GOLD PREMIUM NAVIGATION */
      .nav button[data-tab="premium"],
      .mobile button[data-tab="premium"] {
        color: #ffd45c !important;
      }

      .nav button[data-tab="premium"].active,
      .nav button[data-tab="premium"]:hover,
      .mobile button[data-tab="premium"].active {
        color: #ffd45c !important;
      }

      .sp-action {
        border: 0;
        border-radius: 8px;
        padding: 8px 10px;
        background: #147bea;
        color: white;
        font-weight: 700;
        font-size: 10px;
      }

      .sp-note {
        display: none;
      }

      .sp-coming {
        margin-top: 10px;
        padding: 11px;
        border: 1px dashed #31577e;
        border-radius: 10px;
        color: #b9cbe0;
        font-size: 11px;
        line-height: 1.6;
      }

      @media(max-width:650px) {
        .sp-layout {
          grid-template-columns: 1fr;
        }

        .sp-nav {
          grid-template-columns: 1fr 1fr;
        }

        .sp-nav button {
          font-size: 10px;
          padding: 8px;
        }

        .sp-kpis {
          grid-template-columns: 1fr 1fr;
        }

        .sp-grid {
          grid-template-columns: 1fr 1fr;
        }

        .sp-content {
          padding: 9px;
        }
      }
    `;

    if (!style.isConnected) {
      document.head.appendChild(style);
    }
  }

  function buildPayment() {
    const payment = $('premiumPayment');
    if (!payment) return;

    payment.innerHTML = `
      <div style="margin-bottom:10px">
        <b style="font-size:13px">Choose your Premium plan</b>
        <p class="sp-muted">RM20 per month or RM250 per year.</p>
        <p class="sp-muted">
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

    $('premiumMonthly').onclick = () => startCheckout(MONTHLY_PRICE);
    $('premiumYearly').onclick = () => startCheckout(YEARLY_PRICE);
  }

  function moduleContent(id) {
    if (id === 'overview') {
      return `
        <h3>Company Payroll Dashboard</h3>
        <p class="sp-muted">Your company payroll overview.</p>

        <div class="sp-kpis">
          <div class="sp-kpi">
            <small>Active Employees</small>
            <strong>0</strong>
          </div>

          <div class="sp-kpi">
            <small>Payroll This Month</small>
            <strong>${money(0)}</strong>
          </div>

          <div class="sp-kpi">
            <small>Overtime Hours</small>
            <strong>0.0h</strong>
          </div>

          <div class="sp-kpi">
            <small>Pending Approvals</small>
            <strong>0</strong>
          </div>
        </div>

        <div class="sp-grid">
          <div class="sp-panel">
            <h4>Payroll Overview</h4>
            <div class="sp-empty">
              <div style="font-size:24px">▥</div>
              Payroll chart will appear when data is available.
            </div>
          </div>

          <div class="sp-panel">
            <h4>Pending Approvals</h4>
            <div class="sp-empty">
              <div style="font-size:24px">✓</div>
              No payroll approvals yet.
            </div>
          </div>

          <div class="sp-panel">
            <h4>Recent Payroll Runs</h4>
            <div class="sp-empty">No payroll runs created yet.</div>
          </div>

          <div class="sp-panel">
            <h4>Company Activity</h4>
            <div class="sp-empty">
              Company activity will appear here.
            </div>
          </div>
        </div>
      `;
    }

    const descriptions = {
      employees: {
        title: 'Employee Management',
        text: 'Manage employee profiles, employment details, hourly rates and work information.',
        items: [
          'Add employee profiles',
          'Edit employee details',
          'Set hourly salary rates',
          'View employee records'
        ]
      },

      payroll: {
        title: 'Multi-Employee Payroll',
        text: 'Prepare payroll calculations for multiple employees in one company.',
        items: [
          'Create a payroll period',
          'Calculate regular salary',
          'Calculate overtime pay',
          'Review payroll totals'
        ]
      },

      payslips: {
        title: 'Payslip Studio (PDF)',
        text: 'Prepare professional payslips for employees.',
        items: [
          'Company payslip design',
          'Employee salary breakdown',
          'Overtime and deduction details',
          'PDF payslip output'
        ]
      },

      departments: {
        title: 'Company & Department Setup',
        text: 'Set up company information and organise employees by department.',
        items: [
          'Company profile',
          'Department management',
          'Job titles and positions',
          'Company payroll settings'
        ]
      },

      reports: {
        title: 'Payroll Reports & Export',
        text: 'Review payroll records and prepare company reports.',
        items: [
          'Monthly payroll report',
          'Overtime report',
          'Employee salary report',
          'Export payroll data'
        ]
      },

      approval: {
        title: 'Payroll Approval & Audit Trail',
        text: 'Track payroll review, approval status and changes.',
        items: [
          'Payroll review workflow',
          'Approval status',
          'Activity history',
          'Audit records'
        ]
      }
    };

    const item = descriptions[id];

    if (!item) {
      return '<div class="sp-empty">Module not found.</div>';
    }

    return `
      <h3>${safe(item.title)}</h3>
      <p class="sp-muted">${safe(item.text)}</p>

      <div class="sp-panel" style="margin-top:10px">
        <h4>Module Features</h4>

        <div class="sp-list">
          ${item.items.map(text => `
            <div class="sp-row">
              <span>${safe(text)}</span>
              <span class="sp-tag">Planned</span>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="sp-coming">
        <b>Development stage</b><br>
        Working functions will be added step by step.
      </div>
    `;
  }

  function renderDashboard() {
    const container = $('premiumFeatures');
    if (!container) return;

    const current = modules.find(m => m.id === activeModule) || modules[0];

    container.innerHTML = `
      <div class="sp-dashboard">

        <div class="sp-head">
          <div>
            <h2>ShiftPay Professional</h2>
            <div class="sp-muted">
              Company payroll management
            </div>
          </div>

          <span class="sp-tag">PREMIUM</span>
        </div>

        <div class="sp-layout">

          <nav class="sp-nav" aria-label="Premium modules">
            ${modules.map(m => `
              <button
                type="button"
                class="${m.id === activeModule ? 'active' : ''}"
                data-sp-module="${m.id}">
                ${m.icon} &nbsp; ${safe(m.name)}
              </button>
            `).join('')}
          </nav>

          <section class="sp-content">
            ${moduleContent(current.id)}
          </section>

        </div>
      </div>
    `;

    container.querySelectorAll('[data-sp-module]').forEach(button => {
      button.addEventListener('click', () => {
        activeModule = button.dataset.spModule;
        renderDashboard();
      });
    });
  }

  function showState() {
    if ($('premiumSignup')) {
      $('premiumSignup').hidden = !!user;
    }

    if ($('premiumLogin')) {
      $('premiumLogin').hidden = !!user;
    }

    if ($('premiumLogout')) {
      $('premiumLogout').hidden = !user;
    }

    const accountFields =
      $('premiumAccountPanel')?.querySelector('.fields');

    if (accountFields) {
      accountFields.hidden = !!user;
    }

    if ($('premiumPayment')) {
      $('premiumPayment').hidden = !user || premium;
    }

    if ($('premiumFeatures')) {
      $('premiumFeatures').hidden = !premium;
    }

    if ($('premiumFeatureList')) {
      $('premiumFeatureList').textContent = premium
        ? 'Premium active. Your Professional dashboard is unlocked.'
        : 'Premium includes company payroll management and reports.';
    }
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

        if (!stripeSub.error && Array.isArray(stripeSub.data)) {
          const stripeActive = stripeSub.data.some(item =>
            ['active', 'trialing'].includes(item.status) &&
            item.current_period_end &&
            new Date(item.current_period_end).getTime() > Date.now()
          );

          premium = premium || stripeActive;
        }
      }

      if ($('premiumStatus')) {
        if (!user) {
          $('premiumStatus').textContent =
            'Free plan · Log in to access Premium.';
        } else if (premium) {
          $('premiumStatus').textContent =
            '✓ Premium active · Dashboard unlocked.';
        } else {
          $('premiumStatus').textContent =
            'Logged in · Choose your Premium plan.';
        }
      }

      showState();
      updateCalculator();

    } catch (error) {
      console.error('Premium status:', error);

      if ($('premiumStatus')) {
        $('premiumStatus').textContent =
          'Unable to check Premium status. Please refresh.';
      }

    } finally {
      checking = false;
    }
  }

  async function signup() {
    if (!db) {
      return alert('Supabase connection unavailable.');
    }

    const email = $('premiumEmail')?.value.trim() || '';
    const password = $('premiumPassword')?.value || '';

    if (!email || password.length < 8) {
      return alert(
        'Enter a valid email and password with at least 8 characters.'
      );
    }

    const { error } = await db.auth.signUp({
      email,
      password
    });

    if (error) return alert(error.message);

    alert(
      'Account request submitted. Check your email if confirmation is required.'
    );

    await refreshStatus();
  }

  async function login() {
    if (!db) {
      return alert('Supabase connection unavailable.');
    }

    const email = $('premiumEmail')?.value.trim() || '';
    const password = $('premiumPassword')?.value || '';

    if (!email || !password) {
      return alert('Enter your email and password.');
    }

    const { error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) return alert(error.message);

    await refreshStatus();
  }

  async function logout() {
    if (!db) return;

    const { error } = await db.auth.signOut();

    if (error) return alert(error.message);

    showOutput('');
    await refreshStatus();
  }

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

    buttons.filter(Boolean).forEach(button => {
      button.disabled = true;
    });

    if ($('premiumStatus')) {
      $('premiumStatus').textContent =
        'Preparing secure Stripe Sandbox checkout...';
    }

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
        throw new Error(
          data.error || 'Checkout could not be created.'
        );
      }

      const checkout = new URL(data.url);

      if (checkout.hostname !== 'checkout.stripe.com') {
        throw new Error('Unexpected checkout address.');
      }

      window.location.assign(checkout.href);

    } catch (error) {
      alert(error.message);

      if ($('premiumStatus')) {
        $('premiumStatus').textContent =
          'Checkout could not start. Please try again.';
      }

      buttons.filter(Boolean).forEach(button => {
        button.disabled = false;
      });
    }
  }

  function init() {
    injectStyles();
    buildPayment();
    renderDashboard();

    const status = $('premiumStatus');
    const accountPanel = $('premiumAccountPanel');

    if (status && accountPanel && status.parentElement !== accountPanel) {
      accountPanel.insertBefore(status, accountPanel.firstChild);
    }

    if ($('premiumSignup')) {
      $('premiumSignup').onclick = signup;
    }

    if ($('premiumLogin')) {
      $('premiumLogin').onclick = login;
    }

    if ($('premiumLogout')) {
      $('premiumLogout').onclick = logout;
    }

    const params = new URLSearchParams(window.location.search);

    if (params.get('checkout') === 'success') {
      if ($('premiumStatus')) {
        $('premiumStatus').textContent =
          'Payment submitted. Confirming your subscription...';
      }

      window.history.replaceState(
        {},
        '',
        window.location.pathname
      );

    } else if (params.get('checkout') === 'cancel') {
      if ($('premiumStatus')) {
        $('premiumStatus').textContent =
          'Checkout cancelled. You can try again.';
      }

      window.history.replaceState(
        {},
        '',
        window.location.pathname
      );
    }

    if (db) {
      db.auth.onAuthStateChange(() => {
        setTimeout(refreshStatus, 0);
      });

      refreshStatus();

    } else if ($('premiumStatus')) {
      $('premiumStatus').textContent =
        'Supabase connection unavailable. Please refresh.';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
