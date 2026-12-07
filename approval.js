
/* ShiftPay Approval & Audit Trail
   Owner + Assigned Approver
   Uses secure database RPC for payroll decisions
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
  let contextCache = null;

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

  async function getContext(forceRefresh = false) {
    if (contextCache && !forceRefresh) {
      return contextCache;
    }

    const auth = await db.auth.getSession();

    if (auth.error) throw auth.error;

    const user = auth.data.session?.user;

    if (!user) {
      throw new Error('Sila login semula.');
    }

    // Check whether this user owns a company.
    const owned = await db.from('companies')
      .select('id')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (owned.error) throw owned.error;

    if (owned.data) {
      contextCache = {
        user,
        companyId: owned.data.id,
        role: 'owner',
        canDecide: true
      };

      return contextCache;
    }

    // Otherwise, check active company membership.
    const membership = await db.from('company_members')
      .select('company_id,role,status')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (membership.error) throw membership.error;

    if (!membership.data) {
      throw new Error('Akaun ini belum mempunyai akses kepada syarikat.');
    }

    const role = membership.data.role;

    contextCache = {
      user,
      companyId: membership.data.company_id,
      role,
      canDecide: role === 'approver'
    };

    return contextCache;
  }

  function approvalContent() {
    const host = document.getElementById('premiumFeatures');
    const content = host?.querySelector('.sp-content');
    const heading = content?.querySelector('h3');

    if (
      !heading ||
      !heading.textContent.includes('Payroll Approval')
    ) {
      return null;
    }

    return content;
  }

  async function addApprovalButtons(content) {
    let context;

    try {
      context = await getContext();
    } catch (error) {
      console.error('ShiftPay approval access:', error);
      return;
    }

    // Only Owner and assigned Approver can decide payroll.
    if (!context.canDecide) return;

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
      const context = await getContext(true);

      if (!context.canDecide) {
        throw new Error(
          'Akaun ini tidak mempunyai kebenaran untuk meluluskan payroll.'
        );
      }

      // The database checks:
      // 1. Owner or assigned Approver permission.
      // 2. User cannot approve their own payroll.
      // 3. Payroll must have submitted status.
      // 4. Rejection requires a reason.
      // 5. Audit record is written in the same transaction.
      const result = await db.rpc('shiftpay_decide_payroll', {
        target_run: runId,
        decision: decision,
        rejection_reason: reason || null
      });

      if (result.error) throw result.error;

      const content = approvalContent();

      const row = content?.querySelector(
        `button[data-run-id="${CSS.escape(runId)}"]`
      )?.closest('.sp-row');

      if (row) {
        const tag = row.querySelector('.sp-tag');

        if (tag) {
          tag.textContent = decision;
        }

        row.querySelector('.sp-approval-actions')?.remove();
      }

      notify(
        decision === 'approved'
          ? 'Payroll berjaya diluluskan. Audit trail direkodkan.'
          : 'Payroll ditolak. Sebab penolakan dan audit trail direkodkan.'
      );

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
      const context = await getContext(true);

      const result = await db.from('audit_logs')
        .select(
          'action,entity_type,entity_id,details,created_at,user_id'
        )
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

  async function enhanceApproval() {
    const content = approvalContent();

    if (!content) return;

    await addApprovalButtons(content);

    const panel = ensureAuditPanel(content);

    if (panel.dataset.loaded !== 'yes') {
      panel.dataset.loaded = 'yes';
      await loadAuditTrail();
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

  // Clear cached context when authentication changes.
  db.auth.onAuthStateChange(() => {
    contextCache = null;
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
