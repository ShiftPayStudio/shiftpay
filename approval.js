
/* ShiftPay Approval & Audit Trail
   Add-on for ShiftPay Professional
   Navy + Gold theme
*/
(() => {
  'use strict';

  const SUPABASE_URL =
    'https://sfiovkercsdxvbwpnbup.supabase.co';

  const SUPABASE_KEY =
    'sb_publishable_GW1XLknDWIiOal2kbSHdbA_QJ8l9sWn';

  if (!window.supabase?.createClient) {
    console.error('ShiftPay Approval: Supabase unavailable.');
    return;
  }

  const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  let observerStarted = false;

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[c]);
  }

  function notify(message, isError = false) {
    const box = document.getElementById('premiumOutput');
    if (!box) {
      alert(message);
      return;
    }

    box.hidden = false;
    box.innerHTML =
      `<div class="sp-message ${isError ? 'error' : ''}">
        ${escapeHTML(message)}
      </div>`;
  }

  async function getContext() {
    const auth = await db.auth.getSession();
    if (auth.error) throw auth.error;

    const user = auth.data.session?.user;
    if (!user) throw new Error('Sila login semula.');

    const result = await db.from('companies')
      .select('id')
      .eq('owner_id', user.id)
      .limit(1)
      .maybeSingle();

    if (result.error) throw result.error;
    if (!result.data) throw new Error('Company tidak dijumpai.');

    return {
      user,
      companyId: result.data.id
    };
  }

  function approvalContent() {
    const host = document.getElementById('premiumFeatures');
    const content = host?.querySelector('.sp-content');
    const heading = content?.querySelector('h3');

    if (!heading ||
        !heading.textContent.includes('Payroll Approval')) {
      return null;
    }

    return content;
  }

  function addApprovalButtons(content) {
    content.querySelectorAll('.sp-row').forEach(row => {
      const review = row.querySelector(
        'button[data-action^="review-run:"]'
      );

      if (!review) return;

      const statusTag = row.querySelector('.sp-tag');
      const status = statusTag?.textContent.trim();
      const runId = review.dataset.action.split(':')[1];

      if (status !== 'submitted') return;
      if (row.querySelector('.sp-approval-actions')) return;

      const actions = document.createElement('div');
      actions.className = 'sp-approval-actions';

      const approve = document.createElement('button');
      approve.type = 'button';
      approve.className = 'sp-btn';
      approve.textContent = 'Approve';
      approve.dataset.approval = 'approved';
      approve.dataset.runId = runId;

      const reject = document.createElement('button');
      reject.type = 'button';
      reject.className = 'sp-btn danger';
      reject.textContent = 'Reject';
      reject.dataset.approval = 'rejected';
      reject.dataset.runId = runId;

      actions.append(approve, reject);
      review.parentElement.appendChild(actions);

      approve.addEventListener('click', handleDecision);
      reject.addEventListener('click', handleDecision);
    });
  }

  async function handleDecision(event) {
    const btn = event.currentTarget;
    const decision = btn.dataset.approval;
    const runId = btn.dataset.runId;

    if (btn.disabled) return;

    let reason = '';

    if (decision === 'approved') {
      if (!confirm('Approve this payroll?')) return;
    } else {
      reason = prompt('Enter rejection reason:');
      if (reason === null) return;

      reason = reason.trim();
      if (!reason) {
        alert('Rejection reason is required.');
        return;
      }
    }

    btn.disabled = true;

    try {
      const context = await getContext();

      const payload = decision === 'approved'
        ? {
            status: 'approved',
            approved_by: context.user.id,
            approved_at: new Date().toISOString()
          }
        : {
            status: 'rejected'
          };

      const update = await db.from('payroll_runs')
        .update(payload)
        .eq('id', runId)
        .eq('company_id', context.companyId)
        .eq('status', 'submitted')
        .select('id,status')
        .maybeSingle();

      if (update.error) throw update.error;

      if (!update.data) {
        throw new Error(
          'Payroll tidak dikemas kini. Mungkin status sudah berubah.'
        );
      }

      const audit = await db.from('audit_logs').insert({
        company_id: context.companyId,
        user_id: context.user.id,
        action: decision,
        entity_type: 'payroll_run',
        entity_id: runId,
        details: {
          decision,
          reason: reason || null,
          recorded_at: new Date().toISOString()
        }
      });

      const content = approvalContent();
      const row = content?.querySelector(
        `button[data-run-id="${CSS.escape(runId)}"]`
      )?.closest('.sp-row');

      if (row) {
        const tag = row.querySelector('.sp-tag');
        if (tag) tag.textContent = decision;

        row.querySelector('.sp-approval-actions')?.remove();
      }

      if (audit.error) {
        notify(
          `Payroll ${decision}, tetapi audit log gagal disimpan: ${audit.error.message}`,
          true
        );
      } else {
        notify(`Payroll berjaya ${decision}. Audit log direkodkan.`);
      }

      await loadAuditTrail();

    } catch (error) {
      notify(error.message || String(error), true);
      btn.disabled = false;
    }
  }

  function ensureAuditPanel(content) {
    let panel = content.querySelector('#shiftpayAuditPanel');

    if (panel) return panel;

    panel = document.createElement('div');
    panel.id = 'shiftpayAuditPanel';
    panel.className = 'sp-panel';

    panel.innerHTML = `
      <h4>Audit Trail</h4>
      <div class="sp-empty">Loading audit records...</div>
    `;

    const notice = content.querySelector('.sp-coming');

    if (notice) {
      notice.insertAdjacentElement('beforebegin', panel);
    } else {
      content.appendChild(panel);
    }

    return panel;
  }

  async function loadAuditTrail() {
    const content = approvalContent();
    if (!content) return;

    const panel = ensureAuditPanel(content);

    panel.innerHTML = `
      <h4>Audit Trail</h4>
      <div class="sp-empty">Loading audit records...</div>
    `;

    try {
      const context = await getContext();

      const result = await db.from('audit_logs')
        .select('action,entity_type,entity_id,details,created_at,user_id')
        .eq('company_id', context.companyId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (result.error) throw result.error;

      const records = result.data || [];

      panel.innerHTML = `
        <h4>Audit Trail (${records.length})</h4>
        ${
          records.length
            ? records.map(record => {
                const date = record.created_at
                  ? new Date(record.created_at).toLocaleString()
                  : '-';

                const reason = record.details?.reason;

                return `
                  <div class="sp-row">
                    <div>
                      <b>${escapeHTML(record.action)}</b>
                      <div class="sp-muted">
                        ${escapeHTML(record.entity_type)}
                      </div>
                      ${
                        reason
                          ? `<div class="sp-muted">
                              Reason: ${escapeHTML(reason)}
                            </div>`
                          : ''
                      }
                      <div class="sp-muted">
                        ${escapeHTML(date)}
                      </div>
                    </div>
                  </div>
                `;
              }).join('')
            : '<div class="sp-empty">No audit records yet.</div>'
        }
      `;

    } catch (error) {
      panel.innerHTML = `
        <h4>Audit Trail</h4>
        <div class="sp-message error">
          ${escapeHTML(error.message)}
        </div>
      `;
    }
  }

  function enhanceApproval() {
    const content = approvalContent();
    if (!content) return;

    addApprovalButtons(content);

    const panel = ensureAuditPanel(content);

    if (panel.dataset.loaded !== 'yes') {
      panel.dataset.loaded = 'yes';
      loadAuditTrail();
    }
  }

  function init() {
    if (observerStarted) return;
    observerStarted = true;

    const host = document.getElementById('premiumFeatures');
    if (!host) return;

    const observer = new MutationObserver(() => {
      enhanceApproval();
    });

    observer.observe(host, {
      childList: true,
      subtree: true
    });

    enhanceApproval();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
