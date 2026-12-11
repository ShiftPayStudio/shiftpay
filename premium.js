/* ShiftPay Professional
   Company Payroll Dashboard
   Supabase Auth + Stripe LIVE
   Navy + Gold Premium Theme
*/
(() => {
  'use strict';

  const SUPABASE_URL = 'https://sfiovkercsdxvbwpnbup.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_GW1XLknDWIiOal2kbSHdbA_QJ8l9sWn';

  // Payment routing: Malaysia uses toyyibPay; other countries use Stripe.
  const CHECKOUT_URL = `${SUPABASE_URL}/functions/v1/create-payment`;

  const $ = id => document.getElementById(id);
  const db = window.supabase?.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

  let user = null;
  let session = null;
  let premium = false;
  let checking = false;
  let activeModule = 'overview';
  let company = null;
  let employees = [];
  let departments = [];
  let payrollRuns = [];
  let selectedRun = null;

  const countries = [
    ['MY', 'Malaysia', 'MYR'],
    ['SG', 'Singapore', 'SGD'],
    ['ID', 'Indonesia', 'IDR'],
    ['TH', 'Thailand', 'THB'],
    ['PH', 'Philippines', 'PHP'],
    ['VN', 'Vietnam', 'VND'],
    ['BN', 'Brunei', 'BND'],
    ['US', 'United States', 'USD'],
    ['GB', 'United Kingdom', 'GBP'],
    ['EU', 'Eurozone', 'EUR'],
    ['AU', 'Australia', 'AUD'],
    ['NZ', 'New Zealand', 'NZD'],
    ['CA', 'Canada', 'CAD'],
    ['IN', 'India', 'INR'],
    ['JP', 'Japan', 'JPY'],
    ['CN', 'China', 'CNY'],
    ['KR', 'South Korea', 'KRW'],
    ['AE', 'United Arab Emirates', 'AED'],
    ['SA', 'Saudi Arabia', 'SAR'],
    ['CH', 'Switzerland', 'CHF'],
    ['BR', 'Brazil', 'BRL'],
    ['MX', 'Mexico', 'MXN'],
    ['ZA', 'South Africa', 'ZAR'],
    ['NG', 'Nigeria', 'NGN'],
    ['BD', 'Bangladesh', 'BDT'],
    ['PK', 'Pakistan', 'PKR']
  ];

  const modules = [
    ['overview', '▦', 'Company Dashboard'],
    ['employees', '♙', 'Employee Management'],
    ['payroll', '＄', 'Multi-Employee Payroll'],
    ['payslips', '▤', 'Payslip Studio'],
    ['departments', '▣', 'Company Setup'],
    ['reports', '▥', 'Payroll Reports & Export'],
    ['approval', '✓', 'Payroll Approval & Audit Trail']
  ];

  function money(value, currency) {
    const code = currency || company?.currency || 'MYR';
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: code
      }).format(Number(value) || 0);
    } catch {
      return `${code} ${(Number(value) || 0).toFixed(2)}`;
    }
  }

  function safe(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;',
      '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function el(id) {
    return $(id);
  }

  function output(message, isError = false) {
    const box = el('premiumOutput');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = `<div class="sp-message ${isError ? 'error' : ''}">${safe(message)}</div>`;
  }

  function fail(error) {
    console.error('ShiftPay:', error);
    output(error?.message || String(error), true);
  }

  function options(items, selected) {
    return items.map(item => {
      const value = Array.isArray(item) ? item[0] : item;
      const label = Array.isArray(item) ? item[1] : item;
      return `<option value="${safe(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${safe(label)}</option>`;
    }).join('');
  }

  function input(label, name, type = 'text', value = '', extra = '') {
    return `<label class="sp-field">${safe(label)}
      <input name="${safe(name)}" type="${type}" value="${safe(value)}" ${extra}>
    </label>`;
  }

  function select(label, name, items, selected) {
    return `<label class="sp-field">${safe(label)}
      <select name="${safe(name)}">${options(items, selected)}</select>
    </label>`;
  }

  function textarea(label, name, value = '') {
    return `<label class="sp-field">${safe(label)}
      <textarea name="${safe(name)}" rows="2">${safe(value)}</textarea>
    </label>`;
  }

  function button(label, action, extra = '') {
    return `<button type="button" class="sp-btn ${extra}" data-action="${safe(action)}">${safe(label)}</button>`;
  }

  function formCard(title, body, action, submitLabel = 'Save') {
    return `<form class="sp-panel sp-form" data-form="${safe(action)}">
      <h4>${safe(title)}</h4>
      ${body}
      <button class="sp-btn" type="submit">${safe(submitLabel)}</button>
    </form>`;
  }

  function injectStyles() {
    let style = el('shiftpayPremiumStyles');
    if (!style) {
      style = document.createElement('style');
      style.id = 'shiftpayPremiumStyles';
    }

    style.textContent = `
      #premiumSection { display:none !important; }
      #premiumAccountPanel [hidden],
      #premiumFeatures[hidden],
      #premiumPayment[hidden] { display:none !important; }

      #premiumAccountPanel {
        padding:10px !important;
        margin:6px 0 10px !important;
      }
      #premiumAccountPanel .section-head,
      #premiumFeatureList { display:none !important; }
      #premiumStatus {
        display:block !important;
        color:#b8d8ff !important;
        font-size:11px !important;
        margin:0 0 8px !important;
        line-height:1.5;
      }
      #premiumAccountPanel .fields { gap:7px; margin-bottom:8px; }
      #premiumAccountPanel .field label { font-size:10px; }
      #premiumAccountPanel input { padding:9px; font-size:12px; }
      #premiumAccountPanel .actions { gap:6px; flex-wrap:wrap; margin-top:6px; }
      #premiumAccountPanel .actions button { padding:8px 11px; font-size:11px; }
      #premiumPayment { margin-top:8px !important; padding-top:8px !important; }

      .sp-dashboard { color:var(--text,#edf5ff); }
      .sp-head {
        display:flex; justify-content:space-between; align-items:center;
        gap:8px; flex-wrap:wrap; margin-bottom:10px;
      }
      .sp-head h2 { font-size:17px; margin:0 0 3px; }
      .sp-muted { color:#9bb1cf; font-size:11px; }
      .sp-layout { display:grid; grid-template-columns:175px minmax(0,1fr); gap:9px; }
      .sp-nav { display:grid; gap:5px; align-content:start; }
      .sp-nav button {
        width:100%; text-align:left; background:#091b35;
        border:1px solid #1b3c68; color:#c8d9ee;
        border-radius:8px; padding:9px; font-size:11px;
      }
      .sp-nav button.active {
        background:#173d63; border-color:#d9a62c;
        color:#ffda73; box-shadow:inset 3px 0 #ffca4b;
      }
      .sp-content {
        min-width:0; background:linear-gradient(145deg,#0d2c55,#081a34);
        border:1px solid #1b3c68; border-radius:12px; padding:11px;
      }
      .sp-content h3 { font-size:14px; margin:0 0 5px; }
      .sp-kpis {
        display:grid; grid-template-columns:repeat(4,minmax(0,1fr));
        gap:6px; margin:10px 0;
      }
      .sp-kpi {
        background:#071831; border:1px solid #1b3c68;
        border-radius:9px; padding:8px; min-width:0;
      }
      .sp-kpi small { display:block; color:#9bb1cf; font-size:9px; }
      .sp-kpi strong {
        display:block; font-size:14px; margin-top:5px; overflow-wrap:anywhere;
      }
      .sp-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
      .sp-panel {
        background:#071831; border:1px solid #1b3c68;
        border-radius:9px; padding:10px; min-width:0; margin-bottom:8px;
      }
      .sp-panel h4 { font-size:11px; margin:0 0 8px; }
      .sp-empty {
        padding:14px 8px; text-align:center; color:#9bb1cf;
        font-size:11px; line-height:1.6;
      }
      .sp-list { display:grid; gap:6px; }
      .sp-row {
        display:flex; justify-content:space-between; align-items:center;
        gap:8px; padding:8px; border-bottom:1px solid #1b3c68;
        font-size:10px; flex-wrap:wrap;
      }
      .sp-tag {
        display:inline-block; padding:4px 7px; border-radius:20px;
        background:#123b63; color:#9bd2ff; font-size:9px;
      }
      #premiumFeatures .sp-head .sp-tag {
        background:linear-gradient(100deg,#ffe58b,#ffbd28) !important;
        color:#342200 !important; border:1px solid #d9a62c;
        font-weight:800;
      }
      .nav button[data-tab="premium"],
      .mobile button[data-tab="premium"] { color:#ffd45c !important; }
      .nav button[data-tab="premium"].active,
      .nav button[data-tab="premium"]:hover,
      .mobile button[data-tab="premium"].active { color:#ffd45c !important; }

      .sp-btn {
        border:1px solid #d9a62c; border-radius:8px; padding:9px 12px;
        background:linear-gradient(100deg,#ffe58b,#ffbd28);
        color:#342200; font-weight:800; font-size:10px; margin:4px 3px 2px 0;
      }
      .sp-btn.secondary { background:#123b63; color:#d9eaff; border-color:#31577e; }
      .sp-btn.danger { background:#592a35; color:#ffd8dc; border-color:#9b4855; }
      .sp-field {
        display:block; color:#b9cbe0; font-size:10px; margin:7px 0;
      }
      .sp-field input, .sp-field select, .sp-field textarea {
        display:block; width:100%; box-sizing:border-box; margin-top:4px;
        padding:9px; border-radius:7px; border:1px solid #31577e;
        background:#091b35; color:#edf5ff; font-size:12px;
      }
      .sp-field textarea { resize:vertical; }
      .sp-form { margin-top:9px; }
      .sp-form .sp-btn { margin-top:7px; }
      .sp-two { display:grid; grid-template-columns:1fr 1fr; gap:7px; }
      .sp-table-wrap { overflow-x:auto; margin-top:8px; }
      .sp-table { width:100%; border-collapse:collapse; font-size:10px; min-width:440px; }
      .sp-table th,.sp-table td {
        text-align:left; padding:8px; border-bottom:1px solid #1b3c68;
      }
      .sp-table th { color:#ffda73; }
      .sp-message {
        margin:8px 0; padding:10px; border:1px solid #31577e;
        border-radius:8px; color:#cce5ff; font-size:11px;
      }
      .sp-message.error { border-color:#a94c5b; color:#ffd8dc; }
      .sp-gold { color:#ffda73; }
      .sp-coming {
        margin-top:10px; padding:11px; border:1px dashed #31577e;
        border-radius:10px; color:#b9cbe0; font-size:11px; line-height:1.6;
      }
      @media(max-width:650px) {
        .sp-layout { grid-template-columns:1fr; }
        .sp-nav { grid-template-columns:1fr 1fr; }
        .sp-nav button { font-size:10px; padding:8px; }
        .sp-kpis { grid-template-columns:1fr 1fr; }
        .sp-grid { grid-template-columns:1fr; }
        .sp-content { padding:9px; }
        .sp-two { grid-template-columns:1fr 1fr; }
      }
    `;

    if (!style.isConnected) document.head.appendChild(style);
  }

  function buildPayment() {
    const payment = el('premiumPayment');
    if (!payment) return;

    payment.innerHTML = `
      <div style="margin-bottom:10px">
        <b style="font-size:13px">Choose your Premium plan</b>
        <p class="sp-muted">RM20 per month or RM250 per year.</p>
        <p class="sp-muted">Malaysia: toyyibPay · Other countries: Stripe.</p>
        <label class="sp-muted" for="premiumPaymentCountry">Payment country</label>
        <select id="premiumPaymentCountry" style="width:100%;padding:10px;border-radius:8px;margin:6px 0 12px;background:#101d32;color:#fff;border:1px solid #52647a">
          ${countries.map(c => `<option value="${c[0]}" ${c[0] === 'MY' ? 'selected' : ''}>${c[1]}</option>`).join('')}
        </select>
      </div>
      <div class="actions">
        <button class="gold" id="premiumMonthly" type="button">Monthly · RM20</button>
        <button class="gold" id="premiumYearly" type="button">Yearly · RM250</button>
      </div>`;

    el('premiumMonthly').onclick = () => startCheckout('premium_monthly');
    el('premiumYearly').onclick = () => startCheckout('premium_yearly');
  }

  async function loadData() {
    if (!db || !user || !premium) return;

    const companyResult = await db.from('companies')
      .select('*').eq('owner_id', user.id)
      .order('created_at', { ascending: true }).limit(1);

    if (companyResult.error) throw companyResult.error;
    company = companyResult.data?.[0] || null;

    if (!company) {
      employees = [];
      departments = [];
      payrollRuns = [];
      return;
    }

    const [emp, dept, runs] = await Promise.all([
      db.from('employees').select('*').eq('company_id', company.id)
        .order('full_name'),
      db.from('departments').select('*').eq('company_id', company.id)
        .order('name'),
      db.from('payroll_runs').select('*').eq('company_id', company.id)
        .order('created_at', { ascending: false }).limit(100)
    ]);

    if (emp.error) throw emp.error;
    if (dept.error) throw dept.error;
    if (runs.error) throw runs.error;

    employees = emp.data || [];
    departments = dept.data || [];
    payrollRuns = runs.data || [];

    try {
      localStorage.setItem('shiftpay_premium_snapshot_v1', JSON.stringify({
        userId: user.id, savedAt: Date.now(), company, employees, departments, payrollRuns
      }));
    } catch (_) {}
  }

  async function ensureCompany() {
    if (company) return company;
    output('Sila cipta profil syarikat dahulu.');
    activeModule = 'departments';
    renderDashboard();
    return null;
  }

  function dashboardOverview() {
    const active = employees.filter(e => e.active !== false);
    const currentMonth = today().slice(0, 7);
    const monthRuns = payrollRuns.filter(r =>
      String(r.period_start || '').slice(0, 7) === currentMonth
    );
    const total = monthRuns.reduce((sum, r) => sum + Number(r.total_net || 0), 0);
    const pending = payrollRuns.filter(r => ['draft', 'submitted'].includes(r.status)).length;

    return `
      <h3>Company Payroll Dashboard</h3>
      <p class="sp-muted">${safe(company?.company_name || 'Company not configured')}</p>
      <div class="sp-kpis">
        <div class="sp-kpi"><small>Active Employees</small><strong>${active.length}</strong></div>
        <div class="sp-kpi"><small>Payroll This Month</small><strong>${money(total)}</strong></div>
        <div class="sp-kpi"><small>Departments</small><strong>${departments.length}</strong></div>
        <div class="sp-kpi"><small>Pending Payroll</small><strong>${pending}</strong></div>
      </div>
      <div class="sp-grid">
        <div class="sp-panel"><h4>Company Profile</h4>
          <div class="sp-muted">${safe(company?.country_code || 'MY')} · ${safe(company?.currency || 'MYR')}</div>
          <p class="sp-muted">${safe(company?.pay_frequency || 'monthly')} payroll</p>
        </div>
        <div class="sp-panel"><h4>Recent Payroll Runs</h4>
          ${payrollRuns.length ? payrollRuns.slice(0, 4).map(r =>
            `<div class="sp-row"><span>${safe(r.period_start)} – ${safe(r.period_end)}</span><span class="sp-tag">${safe(r.status)}</span></div>`
          ).join('') : '<div class="sp-empty">No payroll runs created yet.</div>'}
        </div>
      </div>
      <div class="sp-coming">Malaysia statutory deductions are entered manually at this stage. Automatic statutory calculations will only be enabled after verified official schedules are added.</div>`;
  }

  function employeesView() {
    const deptOptions = [['', 'No department'], ...departments.map(d => [d.id, d.name])];
    return `
      <h3>Employee Management</h3>
      <p class="sp-muted">Create and manage employee profiles.</p>
      ${formCard('Add Employee', `
        <div class="sp-two">
          ${input('Employee number', 'employee_no')}
          ${input('Full name', 'full_name')}
          ${input('Email', 'email', 'email')}
          ${input('Phone', 'phone')}
          ${input('Job title', 'job_title')}
          ${select('Department', 'department_id', deptOptions, '')}
          ${input('Hourly rate', 'hourly_rate', 'number', '0', 'min="0" step="0.01"')}
          ${input('Regular hours per day', 'regular_hours', 'number', '8', 'min="0" step="0.25"')}
          ${input('OT multiplier', 'ot_multiplier', 'number', '1.5', 'min="0" step="0.1"')}
          ${input('Hire date', 'hire_date', 'date', today())}
          ${input('Date of birth', 'date_of_birth', 'date')}
          ${input('Tax ID', 'tax_id')}
        </div>
        ${select('Nationality', 'nationality_code', countries.map(c => [c[0], c[1]]), 'MY')}
        ${select('Tax residency', 'tax_residency', [['resident', 'Resident'], ['non_resident', 'Non-resident']], 'resident')}
        ${select('Marital status', 'marital_status', [['single', 'Single'], ['married', 'Married'], ['other', 'Other']], 'single')}
        ${input('Number of dependants', 'dependents_count', 'number', '0', 'min="0" step="1"')}
        ${select('Contribution category', 'contribution_category', [['standard', 'Standard'], ['exempt', 'Exempt / Not applicable'], ['other', 'Other']], 'standard')}
        ${textarea('Notes', 'notes')}
      `, 'employee', 'Add Employee')}
      <div class="sp-panel"><h4>Employee Records (${employees.length})</h4>
        ${employees.length ? `<div class="sp-table-wrap"><table class="sp-table">
          <thead><tr><th>Name</th><th>Job title</th><th>Rate</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>${employees.map(e => `<tr>
            <td>${safe(e.full_name)}<br><span class="sp-muted">${safe(e.employee_no || '')}</span></td>
            <td>${safe(e.job_title || '-')}</td>
            <td>${money(e.hourly_rate)}</td>
            <td>${e.active === false ? 'Inactive' : 'Active'}</td>
            <td>${button(e.active === false ? 'Activate' : 'Deactivate', `toggle-employee:${e.id}`, 'secondary')}</td>
          </tr>`).join('')}</tbody></table></div>` : '<div class="sp-empty">No employees yet.</div>'}
      </div>`;
  }

  function departmentsView() {
    const countryOpts = countries.map(c => [c[0], `${c[1]} (${c[2]})`]);
    return `
      <h3>Company & Department Setup</h3>
      <p class="sp-muted">Set up your company profile, country and payroll preferences.</p>
      ${formCard(company ? 'Update Company Profile' : 'Create Company Profile', `
        ${input('Company name', 'company_name', 'text', company?.company_name || '', 'required')}
        ${input('Registration number', 'registration_no', 'text', company?.registration_no || '')}
        ${input('Company email', 'email', 'email', company?.email || '')}
        ${input('Phone', 'phone', 'text', company?.phone || '')}
        ${textarea('Address', 'address', company?.address || '')}
        ${select('Country', 'country_code', countryOpts, company?.country_code || 'MY')}
        ${select('Currency', 'currency', countries.map(c => [c[2], c[2]]), company?.currency || 'MYR')}
        ${select('Tax method', 'tax_method', [
          ['manual', 'Manual deductions'],
          ['pcb', 'Malaysia PCB / MTD (manual entry)'],
          ['annual_estimate', 'Annual tax estimate (not enabled)'],
          ['none', 'No tax deduction']
        ], company?.tax_method || 'manual')}
        ${select('Pay frequency', 'pay_frequency', [
          ['weekly', 'Weekly'], ['biweekly', 'Bi-weekly'],
          ['semimonthly', 'Semi-monthly'], ['monthly', 'Monthly']
        ], company?.pay_frequency || 'monthly')}
      `, 'company', company ? 'Update Company' : 'Create Company')}
      ${company ? formCard('Add Department', `
        ${input('Department name', 'name', 'text', '', 'required')}
        ${textarea('Description', 'description')}
      `, 'department', 'Add Department') : ''}
      <div class="sp-panel"><h4>Departments</h4>
        ${departments.length ? departments.map(d => `<div class="sp-row"><span>${safe(d.name)}</span><span class="sp-muted">${safe(d.description || '')}</span></div>`).join('') : '<div class="sp-empty">No departments yet.</div>'}
      </div>
      <div class="sp-coming"><b>Country support</b><br>Country and currency selection is available. Payroll statutory calculations for other countries are not yet enabled. Malaysia statutory amounts must be entered manually.</div>`;
  }

  function payrollView() {
    const active = employees.filter(e => e.active !== false);
    return `
      <h3>Multi-Employee Payroll</h3>
      <p class="sp-muted">Create a payroll period and prepare employee pay records.</p>
      ${formCard('Create Payroll Period', `
        <div class="sp-two">
          ${input('Period start', 'period_start', 'date', today(), 'required')}
          ${input('Period end', 'period_end', 'date', today(), 'required')}
        </div>
        ${textarea('Payroll notes', 'notes')}
      `, 'payroll-run', 'Create Draft Payroll')}
      <div class="sp-panel"><h4>Payroll Runs</h4>
        ${payrollRuns.length ? payrollRuns.map(r => `<div class="sp-row">
          <span>${safe(r.period_start)} – ${safe(r.period_end)}<br><span class="sp-muted">${money(r.total_net, r.currency)}</span></span>
          <span><span class="sp-tag">${safe(r.status)}</span><br>${button('Open', `open-run:${r.id}`, 'secondary')}</span>
        </div>`).join('') : '<div class="sp-empty">No payroll runs created.</div>'}
      </div>
      <div class="sp-panel"><h4>Active Employees Available</h4>
        <div class="sp-muted">${active.length} employee(s)</div>
      </div>`;
  }

  async function runDetails(runId) {
    const run = payrollRuns.find(r => r.id === runId);
    if (!run) return;
    selectedRun = run;

    const result = await db.from('payroll_items').select('*,employees(full_name,employee_no,job_title)')
      .eq('payroll_run_id', runId).order('created_at');
    if (result.error) throw result.error;

    const items = result.data || [];
    const host = el('premiumFeatures');
    const content = host?.querySelector('.sp-content');
    if (!content) return;

    content.innerHTML = `
      <h3>Payroll Details</h3>
      <p class="sp-muted">${safe(run.period_start)} – ${safe(run.period_end)} · ${safe(run.status)}</p>
      ${['draft', 'rejected'].includes(run.status) ? `
        <div class="sp-panel"><h4>Add Employee to Payroll</h4>
          <form class="sp-form" data-form="payroll-item">
            ${select('Employee', 'employee_id', employees.filter(e => e.active !== false).map(e => [e.id, e.full_name]), '')}
            <div class="sp-two">
              ${input('Regular hours', 'regular_hours', 'number', '0', 'min="0" step="0.01"')}
              ${input('Overtime hours', 'overtime_hours', 'number', '0', 'min="0" step="0.01"')}
              ${input('Hourly rate', 'hourly_rate', 'number', '0', 'min="0" step="0.01"')}
              ${input('OT multiplier', 'overtime_multiplier', 'number', '1.5', 'min="0" step="0.01"')}
              ${input('Allowances', 'allowances', 'number', '0', 'min="0" step="0.01"')}
              ${input('Other deductions', 'deductions', 'number', '0', 'min="0" step="0.01"')}
              ${input('Employee EPF / KWSP', 'employee_epf', 'number', '0', 'min="0" step="0.01"')}
              ${input('Employer EPF / KWSP', 'employer_epf', 'number', '0', 'min="0" step="0.01"')}
              ${input('Employee SOCSO / PERKESO', 'employee_socso', 'number', '0', 'min="0" step="0.01"')}
              ${input('Employer SOCSO / PERKESO', 'employer_socso', 'number', '0', 'min="0" step="0.01"')}
              ${input('Employee EIS / SIP', 'employee_eis', 'number', '0', 'min="0" step="0.01"')}
              ${input('Employer EIS / SIP', 'employer_eis', 'number', '0', 'min="0" step="0.01"')}
              ${input('PCB / MTD', 'pcb', 'number', '0', 'min="0" step="0.01"')}
              ${input('Other statutory deductions', 'other_statutory_deductions', 'number', '0', 'min="0" step="0.01"')}
              ${input('Employer levy / HRD Corp', 'employer_levy', 'number', '0', 'min="0" step="0.01"')}
            </div>
            ${textarea('Notes', 'notes')}
            <button class="sp-btn" type="submit">Save Payroll Item</button>
          </form>
        </div>` : ''}
      <div class="sp-panel"><h4>Employee Payroll Items</h4>
        ${items.length ? `<div class="sp-table-wrap"><table class="sp-table">
          <thead><tr><th>Employee</th><th>Gross</th><th>Deductions</th><th>Net</th><th>Payslip</th></tr></thead>
          <tbody>${items.map(i => `<tr>
            <td>${safe(i.employees?.full_name || 'Employee')}</td>
            <td>${money(i.gross_pay, run.currency)}</td>
            <td>${money(i.deductions + i.employee_epf + i.employee_socso + i.employee_eis + i.pcb + i.other_statutory_deductions, run.currency)}</td>
            <td>${money(i.net_pay, run.currency)}</td>
            <td>${button('View', `payslip:${i.id}`, 'secondary')}</td>
          </tr>`).join('')}</tbody></table></div>` : '<div class="sp-empty">No employee items added.</div>'}
      </div>
      <div class="sp-panel"><h4>Payroll Summary</h4>
        <div class="sp-row"><span>Gross pay</span><b>${money(run.total_gross, run.currency)}</b></div>
        <div class="sp-row"><span>Deductions</span><b>${money(run.total_deductions, run.currency)}</b></div>
        <div class="sp-row"><span>Net pay</span><b class="sp-gold">${money(run.total_net, run.currency)}</b></div>
        ${['draft', 'rejected'].includes(run.status) ? button('Submit for Approval', `submit-run:${run.id}`) : ''}
        ${run.status === 'submitted' ? button('Back to Payroll List', 'back-payroll', 'secondary') : ''}
      </div>
      ${button('Back to Payroll', 'back-payroll', 'secondary')}`;

    content.querySelectorAll('[data-action]').forEach(b => {
      b.addEventListener('click', () => handleAction(b.dataset.action));
    });
    content.querySelectorAll('[data-form]').forEach(f => {
      f.addEventListener('submit', handleForm);
    });
  }

  function approvalView() {
    const list = payrollRuns.filter(r => ['submitted', 'approved', 'rejected'].includes(r.status));
    return `
      <h3>Payroll Approval & Audit Trail</h3>
      <p class="sp-muted">Review submitted payroll and track approval status.</p>
      <div class="sp-panel"><h4>Payroll Review</h4>
        ${list.length ? list.map(r => `<div class="sp-row">
          <span>${safe(r.period_start)} – ${safe(r.period_end)}<br><span class="sp-muted">${money(r.total_net, r.currency)}</span></span>
          <span><span class="sp-tag">${safe(r.status)}</span><br>${button('Review', `review-run:${r.id}`, 'secondary')}</span>
        </div>`).join('') : '<div class="sp-empty">No submitted or approved payroll yet.</div>'}
      </div>
      <div class="sp-coming">Approval actions are recorded in the audit log when permitted by the database policy.</div>`;
  }

  function payslipsView() {
    return `
      <h3>Payslip Studio</h3>
      <p class="sp-muted">Open a saved payroll item to view and print its payslip.</p>
      <div class="sp-panel"><h4>Payroll Periods</h4>
        ${payrollRuns.length ? payrollRuns.map(r => `<div class="sp-row">
          <span>${safe(r.period_start)} – ${safe(r.period_end)}</span>
          ${button('Open payroll', `open-run:${r.id}`, 'secondary')}
        </div>`).join('') : '<div class="sp-empty">Create a payroll run first.</div>'}
      </div>
      <div class="sp-coming">Use the Print / Save as PDF option in your browser after opening a payslip.</div>`;
  }

  function reportsView() {
    return `
      <h3>Payroll Reports & Export</h3>
      <p class="sp-muted">Export payroll period totals to CSV.</p>
      <div class="sp-panel"><h4>Payroll History</h4>
        ${payrollRuns.length ? payrollRuns.map(r => `<div class="sp-row">
          <span>${safe(r.period_start)} – ${safe(r.period_end)}<br><span class="sp-muted">${money(r.total_net, r.currency)}</span></span>
          ${button('Export CSV', `export-run:${r.id}`, 'secondary')}
        </div>`).join('') : '<div class="sp-empty">No payroll records to report.</div>'}
      </div>`;
  }

  function moduleContent(id) {
    if (!company && id !== 'departments') {
      return `<h3>Set up your company</h3><p class="sp-muted">Create your company profile before adding employees or payroll.</p>${button('Open Company Setup', 'go-departments')}`;
    }
    switch (id) {
      case 'overview': return dashboardOverview();
      case 'employees': return employeesView();
      case 'payroll': return payrollView();
      case 'payslips': return payslipsView();
      case 'departments': return departmentsView();
      case 'reports': return reportsView();
      case 'approval': return approvalView();
      default: return '<div class="sp-empty">Module not found.</div>';
    }
  }

  function renderDashboard() {
    const container = el('premiumFeatures');
    if (!container) return;

    const current = modules.find(m => m[0] === activeModule) || modules[0];

    container.innerHTML = `
      <div class="sp-dashboard">
        <div class="sp-head">
          <div><h2>ShiftPay Professional</h2><div class="sp-muted">Company payroll management</div></div>
          <span class="sp-tag">PREMIUM</span>
        </div>
        <div class="sp-layout">
          <nav class="sp-nav" aria-label="Premium modules">
            ${modules.map(m => `<button type="button" class="${m[0] === activeModule ? 'active' : ''}" data-sp-module="${m[0]}">${m[1]} &nbsp; ${safe(m[2])}</button>`).join('')}
          </nav>
          <section class="sp-content">${moduleContent(current[0])}</section>
        </div>
      </div>`;

    container.querySelectorAll('[data-sp-module]').forEach(b => {
      b.addEventListener('click', () => {
        activeModule = b.dataset.spModule;
        renderDashboard();
      });
    });

    container.querySelectorAll('[data-form]').forEach(f => {
      f.addEventListener('submit', handleForm);
    });
    container.querySelectorAll('[data-action]').forEach(b => {
      b.addEventListener('click', () => handleAction(b.dataset.action));
    });
    if (!navigator.onLine) {
      const notice = document.createElement('p');
      notice.className = 'sp-muted';
      notice.textContent = 'Offline cached view · Premium data is read-only until internet returns.';
      container.querySelector('.sp-content')?.prepend(notice);
      container.querySelectorAll('.sp-content form, .sp-content [data-action]').forEach(control => {
        control.disabled = true;
        control.setAttribute('aria-disabled', 'true');
      });
    }
  }

  function showState() {
    if (el('premiumSignup')) el('premiumSignup').hidden = !!user;
    if (el('premiumLogin')) el('premiumLogin').hidden = !!user;
    if (el('premiumLogout')) el('premiumLogout').hidden = !user;

    const fields = el('premiumAccountPanel')?.querySelector('.fields');
    if (fields) fields.hidden = !!user;

    if (el('premiumPayment')) el('premiumPayment').hidden = !user || premium;
    if (el('premiumFeatures')) el('premiumFeatures').hidden = !premium;

    if (el('premiumFeatureList')) {
      el('premiumFeatureList').textContent = premium
        ? 'Premium active. Professional dashboard unlocked.'
        : 'Premium includes company payroll management and reports.';
    }
  }

  function updateCalculator() {
    window.shiftPayPremiumActive = premium;
    window.dispatchEvent(new Event('shiftpay-premium-state'));
  }

  async function getVerifiedSubscriptionExpiry() {
    if (!db || !user) return 0;
    const [legacy, stripe] = await Promise.all([
      db.from('subscriptions').select('status,expires_at').eq('user_id', user.id).maybeSingle(),
      db.from('stripe_subscriptions').select('status,current_period_end').eq('user_id', user.id).order('current_period_end',{ascending:false}).limit(10)
    ]);
    const expiries = [];
    if (!legacy.error && legacy.data?.status === 'active' && legacy.data.expires_at) expiries.push(new Date(legacy.data.expires_at).getTime());
    if (!stripe.error && Array.isArray(stripe.data)) stripe.data.filter(x=>['active','trialing'].includes(x.status)&&x.current_period_end).forEach(x=>expiries.push(new Date(x.current_period_end).getTime()));
    return expiries.filter(Number.isFinite).reduce((a,b)=>Math.max(a,b),0);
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
          db.from('subscriptions').select('status,expires_at')
            .eq('user_id', user.id).maybeSingle(),
          db.from('stripe_subscriptions')
            .select('status,current_period_end').eq('user_id', user.id)
            .order('current_period_end', { ascending: false }).limit(10)
        ]);

        if (!oldSub.error && oldSub.data) {
          const old = oldSub.data;
          if (old.status === 'active' && old.expires_at &&
              new Date(old.expires_at).getTime() > Date.now()) premium = true;
        }

        if (!stripeSub.error && Array.isArray(stripeSub.data)) {
          premium = premium || stripeSub.data.some(item =>
            ['active', 'trialing'].includes(item.status) &&
            item.current_period_end &&
            new Date(item.current_period_end).getTime() > Date.now()
          );
        }
      }

      if (el('premiumStatus')) {
        el('premiumStatus').textContent = !user
          ? 'Free plan · Log in to access Premium.'
          : premium
            ? '✓ Premium active · Dashboard unlocked.'
            : 'Logged in · Choose your Premium plan.';
      }

      if (premium) {
        try {
          await loadData();
          const subscriptionExpiry = await getVerifiedSubscriptionExpiry();
          if (subscriptionExpiry > Date.now()) {
            const validUntil = Math.min(Date.now() + 7 * 24 * 60 * 60 * 1000, subscriptionExpiry);
            localStorage.setItem('shiftpay_premium_entitlement_v1', JSON.stringify({
              userId: user.id, verifiedAt: Date.now(), verifiedUntil: validUntil
            }));
          } else {
            localStorage.removeItem('shiftpay_premium_entitlement_v1');
          }
        } catch (error) { fail(error); }
      } else {
        company = null;
        employees = [];
        departments = [];
        payrollRuns = [];
      }

      showState();
      updateCalculator();
      if (premium) renderDashboard();

    } catch (error) {
      console.error('Premium status:', error);
      try {
        const cached = JSON.parse(localStorage.getItem('shiftpay_premium_entitlement_v1') || 'null');
        const snapshot = JSON.parse(localStorage.getItem('shiftpay_premium_snapshot_v1') || 'null');
        const valid = cached && snapshot && user && cached.userId === user.id &&
          snapshot.userId === user.id && cached.verifiedUntil > Date.now() &&
          Date.now() - cached.verifiedAt <= 7 * 24 * 60 * 60 * 1000;
        if (valid) {
          premium = true;
          company = snapshot.company || null;
          employees = Array.isArray(snapshot.employees) ? snapshot.employees : [];
          departments = Array.isArray(snapshot.departments) ? snapshot.departments : [];
          payrollRuns = Array.isArray(snapshot.payrollRuns) ? snapshot.payrollRuns : [];
          if (el('premiumStatus')) el('premiumStatus').textContent = 'Premium active · Offline cached view (read-only). Reconnect to sync changes.';
          showState();
          updateCalculator();
          renderDashboard();
          return;
        }
      } catch (_) {}
      if (el('premiumStatus')) el('premiumStatus').textContent = 'Premium verification needs internet. Reconnect to verify your subscription.';
    } finally {
      checking = false;
    }
  }

  async function signup() {
    if (!db) return alert('Supabase connection unavailable.');
    const email = el('premiumEmail')?.value.trim() || '';
    const password = el('premiumPassword')?.value || '';
    if (!email || password.length < 8) return alert('Enter a valid email and password with at least 8 characters.');

    const { error } = await db.auth.signUp({ email, password });
    if (error) return alert(error.message);
    alert('Account request submitted. Check your email if confirmation is required.');
    await refreshStatus();
  }

  async function login() {
    if (!db) return alert('Supabase connection unavailable.');
    const email = el('premiumEmail')?.value.trim() || '';
    const password = el('premiumPassword')?.value || '';
    if (!email || !password) return alert('Enter your email and password.');

    const { error } = await db.auth.signInWithPassword({ email, password });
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

  async function startCheckout(purpose) {
    if (!user || !session?.access_token) return alert('Please log in first.');
    if (premium) return alert('Your Premium subscription is already active.');

    const buttons = [el('premiumMonthly'), el('premiumYearly')].filter(Boolean);
    buttons.forEach(b => b.disabled = true);

    try {
      const countryCode = el('premiumPaymentCountry')?.value || 'MY';
      const response = await fetch(CHECKOUT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ purpose, countryCode })
      });
      const data = await response.json();
      if (!response.ok || !data.checkoutUrl) throw new Error(data.error || 'Checkout could not be created.');

      const checkout = new URL(data.checkoutUrl);
      const allowedHosts = data.provider === 'toyyibpay'
        ? ['dev.toyyibpay.com', 'toyyibpay.com']
        : ['checkout.stripe.com'];
      if (!allowedHosts.includes(checkout.hostname)) throw new Error('Unexpected checkout address.');
      window.location.assign(checkout.href);
    } catch (error) {
      alert(error.message || 'Checkout could not be created.');
      buttons.forEach(b => b.disabled = false);
    }
  }
  function formData(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  function number(data, key) {
    return Number(data[key] || 0);
  }

  async function handleForm(event) {
    event.preventDefault();
    if (!db || !company && event.currentTarget.dataset.form !== 'company') {
      return output('Company profile is required first.', true);
    }

    const form = event.currentTarget;
    const type = form.dataset.form;
    const data = formData(form);

    try {
      if (type === 'company') {
        if (!data.company_name?.trim()) throw new Error('Company name is required.');

        const payload = {
          owner_id: user.id,
          company_name: data.company_name.trim(),
          registration_no: data.registration_no || null,
          email: data.email || null,
          phone: data.phone || null,
          address: data.address || null,
          country_code: data.country_code || 'MY',
          currency: data.currency || 'MYR',
          tax_method: data.tax_method || 'manual',
          pay_frequency: data.pay_frequency || 'monthly'
        };

        const result = company
          ? await db.from('companies').update(payload).eq('id', company.id).select().single()
          : await db.from('companies').insert(payload).select().single();

        if (result.error) throw result.error;
        company = result.data;
        output('Company profile saved.');
      }

      if (type === 'department') {
        const result = await db.from('departments').insert({
          company_id: company.id,
          name: data.name,
          description: data.description || null
        });
        if (result.error) throw result.error;
        output('Department added.');
      }

      if (type === 'employee') {
        if (!data.full_name?.trim()) throw new Error('Employee name is required.');

        const payload = {
          company_id: company.id,
          department_id: data.department_id || null,
          employee_no: data.employee_no || null,
          full_name: data.full_name.trim(),
          email: data.email || null,
          phone: data.phone || null,
          job_title: data.job_title || null,
          hourly_rate: number(data, 'hourly_rate'),
          regular_hours: number(data, 'regular_hours') || 8,
          ot_multiplier: number(data, 'ot_multiplier') || 1.5,
          hire_date: data.hire_date || null,
          date_of_birth: data.date_of_birth || null,
          nationality_code: data.nationality_code || 'MY',
          tax_residency: data.tax_residency || 'resident',
          marital_status: data.marital_status || 'single',
          dependents_count: number(data, 'dependents_count'),
          tax_id: data.tax_id || null,
          contribution_category: data.contribution_category || 'standard',
          notes: data.notes || null,
          active: true,
          currency: company.currency || 'MYR'
        };

        const result = await db.from('employees').insert(payload);
        if (result.error) throw result.error;
        output('Employee added successfully.');
      }

      if (type === 'payroll-run') {
        if (data.period_end < data.period_start) throw new Error('Period end must be after period start.');

        const result = await db.from('payroll_runs').insert({
          company_id: company.id,
          period_start: data.period_start,
          period_end: data.period_end,
          status: 'draft',
          currency: company.currency || 'MYR',
          total_gross: 0,
          total_deductions: 0,
          total_net: 0,
          notes: data.notes || null,
          created_by: user.id
        }).select().single();

        if (result.error) throw result.error;
        output('Draft payroll period created.');
      }

      if (type === 'payroll-item') {
        const employee = employees.find(e => e.id === data.employee_id);
        if (!employee) throw new Error('Please select an employee.');
        if (!selectedRun) throw new Error('Payroll period is not selected.');

        const rate = number(data, 'hourly_rate') || Number(employee.hourly_rate || 0);
        const regularHours = number(data, 'regular_hours');
        const overtimeHours = number(data, 'overtime_hours');
        const multiplier = number(data, 'overtime_multiplier') || Number(employee.ot_multiplier || 1.5);
        const regularPay = regularHours * rate;
        const overtimePay = overtimeHours * rate * multiplier;
        const allowances = number(data, 'allowances');
        const gross = regularPay + overtimePay + allowances;

        const employeeDeductions = number(data, 'deductions') +
          number(data, 'employee_epf') + number(data, 'employee_socso') +
          number(data, 'employee_eis') + number(data, 'pcb') +
          number(data, 'other_statutory_deductions');

        const employerCost = gross + number(data, 'employer_epf') +
          number(data, 'employer_socso') + number(data, 'employer_eis') +
          number(data, 'employer_levy');

        const payload = {
          company_id: company.id,
          payroll_run_id: selectedRun.id,
          employee_id: employee.id,
          regular_hours: regularHours,
          overtime_hours: overtimeHours,
          hourly_rate: rate,
          overtime_multiplier: multiplier,
          regular_pay: regularPay,
          overtime_pay: overtimePay,
          allowances,
          deductions: number(data, 'deductions'),
          gross_pay: gross,
          net_pay: gross - employeeDeductions,
          employee_epf: number(data, 'employee_epf'),
          employer_epf: number(data, 'employer_epf'),
          employee_socso: number(data, 'employee_socso'),
          employer_socso: number(data, 'employer_socso'),
          employee_eis: number(data, 'employee_eis'),
          employer_eis: number(data, 'employer_eis'),
          pcb: number(data, 'pcb'),
          other_statutory_deductions: number(data, 'other_statutory_deductions'),
          employer_levy: number(data, 'employer_levy'),
          employer_cost: employerCost,
          notes: data.notes || null,
          statutory_details: { entry_method: 'manual' },
          statutory_rule_version: 'manual-entry'
        };

        const result = await db.from('payroll_items').insert(payload);
        if (result.error) throw result.error;
        await recalculateRun(selectedRun.id);
        output('Payroll item saved.');
      }

      await loadData();
      renderDashboard();

      if (type === 'payroll-item' && selectedRun) {
        const updated = payrollRuns.find(r => r.id === selectedRun.id);
        if (updated) await runDetails(updated.id);
      }

    } catch (error) {
      fail(error);
    }
  }

  async function recalculateRun(runId) {
    const result = await db.from('payroll_items')
      .select('gross_pay,net_pay').eq('payroll_run_id', runId);
    if (result.error) throw result.error;

    const items = result.data || [];
    const gross = items.reduce((s, i) => s + Number(i.gross_pay || 0), 0);
    const net = items.reduce((s, i) => s + Number(i.net_pay || 0), 0);
    const deductions = gross - net;

    const update = await db.from('payroll_runs').update({
      total_gross: gross,
      total_deductions: deductions,
      total_net: net
    }).eq('id', runId);

    if (update.error) throw update.error;
  }

  async function audit(action, entityType, entityId, details = {}) {
    const result = await db.from('audit_logs').insert({
      company_id: company.id,
      user_id: user.id,
      action,
      entity_type: entityType,
      entity_id: entityId,
      details
    });
    if (result.error) console.warn('Audit log:', result.error.message);
  }

  async function handleAction(action) {
    try {
      if (action === 'go-departments') {
        activeModule = 'departments';
        renderDashboard();
        return;
      }

      if (action === 'back-payroll') {
        selectedRun = null;
        activeModule = 'payroll';
        renderDashboard();
        return;
      }

      if (action.startsWith('toggle-employee:')) {
        const id = action.split(':')[1];
        const employee = employees.find(e => e.id === id);
        if (!employee) return;
        const result = await db.from('employees')
          .update({ active: employee.active === false })
          .eq('id', id);
        if (result.error) throw result.error;
        await loadData();
        renderDashboard();
        return;
      }

      if (action.startsWith('open-run:') || action.startsWith('review-run:')) {
        const id = action.split(':')[1];
        await runDetails(id);
        return;
      }

      if (action.startsWith('submit-run:')) {
        const id = action.split(':')[1];
        const result = await db.from('payroll_runs')
          .update({ status: 'submitted', submitted_at: new Date().toISOString() })
          .eq('id', id).in('status', ['draft', 'rejected']);
        if (result.error) throw result.error;
        await audit('submitted', 'payroll_run', id);
        await loadData();
        activeModule = 'approval';
        renderDashboard();
        output('Payroll submitted for approval.');
        return;
      }

      if (action.startsWith('payslip:')) {
        const id = action.split(':')[1];
        await printPayslip(id);
        return;
      }

      if (action.startsWith('export-run:')) {
        await exportRun(action.split(':')[1]);
        return;
      }
    } catch (error) {
      fail(error);
    }
  }

  async function printPayslip(itemId) {
    const result = await db.from('payroll_items')
      .select('*,employees(full_name,employee_no,job_title,email),payroll_runs(period_start,period_end,currency)')
      .eq('id', itemId).single();
    if (result.error) throw result.error;

    const i = result.data;
    const e = i.employees || {};
    const r = i.payroll_runs || {};
    const currency = r.currency || company.currency || 'MYR';

    const deductions = Number(i.deductions || 0) +
      Number(i.employee_epf || 0) + Number(i.employee_socso || 0) +
      Number(i.employee_eis || 0) + Number(i.pcb || 0) +
      Number(i.other_statutory_deductions || 0);

    const w = window.open('', '_blank');
    if (!w) return alert('Please allow pop-ups to print the payslip.');

    w.document.write(`<!doctype html><html><head><title>ShiftPay Payslip</title>
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <style>
      body{font-family:Arial,sans-serif;color:#172b46;padding:25px;max-width:760px;margin:auto}
      h1{color:#173d63}table{width:100%;border-collapse:collapse;margin:15px 0}
      td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}
      .total{font-weight:bold;background:#f2f5f8}
      @media print{button{display:none}}
      </style></head><body>
      <h1>ShiftPay Payslip</h1><p>${safe(company.company_name)}</p>
      <h3>${safe(e.full_name)}</h3>
      <p>Employee No: ${safe(e.employee_no || '-')} · ${safe(e.job_title || '')}</p>
      <p>Pay Period: ${safe(r.period_start)} to ${safe(r.period_end)}</p>
      <table>
      <tr><th>Earnings</th><th>Amount</th></tr>
      <tr><td>Regular Pay</td><td>${money(i.regular_pay, currency)}</td></tr>
      <tr><td>Overtime Pay</td><td>${money(i.overtime_pay, currency)}</td></tr>
      <tr><td>Allowances</td><td>${money(i.allowances, currency)}</td></tr>
      <tr class="total"><td>Gross Pay</td><td>${money(i.gross_pay, currency)}</td></tr>
      </table>
      <table>
      <tr><th>Deductions</th><th>Amount</th></tr>
      <tr><td>Other deductions</td><td>${money(i.deductions, currency)}</td></tr>
      <tr><td>EPF / KWSP</td><td>${money(i.employee_epf, currency)}</td></tr>
      <tr><td>SOCSO / PERKESO</td><td>${money(i.employee_socso, currency)}</td></tr>
      <tr><td>EIS / SIP</td><td>${money(i.employee_eis, currency)}</td></tr>
      <tr><td>PCB / MTD</td><td>${money(i.pcb, currency)}</td></tr>
      <tr><td>Other statutory deductions</td><td>${money(i.other_statutory_deductions, currency)}</td></tr>
      <tr class="total"><td>Total deductions</td><td>${money(deductions, currency)}</td></tr>
      <tr class="total"><td>NET PAY</td><td>${money(i.net_pay, currency)}</td></tr>
      </table>
      <p>Employer contributions and costs are not deducted from employee net pay.</p>
      <button onclick="window.print()">Print / Save as PDF</button>
      </body></html>`);
    w.document.close();
    await audit('payslip_printed', 'payroll_item', itemId);
  }

  async function exportRun(runId) {
    const result = await db.from('payroll_items')
      .select('*,employees(full_name,employee_no)')
      .eq('payroll_run_id', runId);
    if (result.error) throw result.error;

    const rows = result.data || [];
    const columns = [
      'Employee No', 'Employee Name', 'Regular Hours', 'OT Hours',
      'Hourly Rate', 'Regular Pay', 'OT Pay', 'Allowances',
      'Gross Pay', 'Employee EPF', 'Employee SOCSO', 'Employee EIS',
      'PCB', 'Other Deductions', 'Net Pay', 'Employer Cost'
    ];

    const csvRows = [columns, ...rows.map(i => [
      i.employees?.employee_no || '',
      i.employees?.full_name || '',
      i.regular_hours, i.overtime_hours, i.hourly_rate,
      i.regular_pay, i.overtime_pay, i.allowances, i.gross_pay,
      i.employee_epf, i.employee_socso, i.employee_eis, i.pcb,
      Number(i.deductions || 0) + Number(i.other_statutory_deductions || 0),
      i.net_pay, i.employer_cost
    ])];

    const csv = csvRows.map(row => row.map(value =>
      `"${String(value ?? '').replace(/"/g, '""')}"`
    ).join(',')).join('\r\n');

    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ShiftPay-Payroll-${runId}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    await audit('payroll_exported', 'payroll_run', runId);
  }

  function showOutput(html) {
    const box = el('premiumOutput');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = html;
  }

  function init() {
    injectStyles();
    buildPayment();

    const status = el('premiumStatus');
    const accountPanel = el('premiumAccountPanel');
    if (status && accountPanel && status.parentElement !== accountPanel) {
      accountPanel.insertBefore(status, accountPanel.firstChild);
    }

    if (el('premiumSignup')) el('premiumSignup').onclick = signup;
    if (el('premiumLogin')) el('premiumLogin').onclick = login;
    if (el('premiumLogout')) el('premiumLogout').onclick = logout;

    const params = new URLSearchParams(window.location.search);
    if (params.get('checkout') === 'success') {
      if (status) status.textContent = 'Payment submitted. Confirming your subscription...';
      window.history.replaceState({}, '', window.location.pathname);
    } else if (params.get('checkout') === 'cancel') {
      if (status) status.textContent = 'Checkout cancelled. You can try again.';
      window.history.replaceState({}, '', window.location.pathname);
    }

    if (db) {
      db.auth.onAuthStateChange(() => setTimeout(refreshStatus, 0));
      refreshStatus();
    } else if (status) {
      status.textContent = 'Supabase connection unavailable. Please refresh.';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
