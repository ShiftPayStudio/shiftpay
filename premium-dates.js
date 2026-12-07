/* ShiftPay Premium Subscription Details */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://sfiovkercsdxvbwpnbup.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_GW1XLknDWIiOal2kbSHdbA_QJ8l9sWn';

  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  function dateText(value) {
    if (!value) return 'Tidak tersedia';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Tidak tersedia';

    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function showBox(html) {
    let box = document.getElementById('premiumDates');

    if (!box) {
      box = document.createElement('div');
      box.id = 'premiumDates';

      Object.assign(box.style, {
        margin: '10px 0',
        padding: '12px',
        border: '1px solid #d9a62c',
        borderRadius: '10px',
        background: '#091b35',
        color: '#edf5ff',
        fontSize: '12px',
        lineHeight: '1.8',
        whiteSpace: 'pre-line'
      });

      const status = document.getElementById('premiumStatus');

      if (status && status.parentNode) {
        status.parentNode.insertBefore(box, status.nextSibling);
      } else {
        document.body.appendChild(box);
      }
    }

    box.textContent = html;
  }

  async function loadPremiumDates() {
    try {
      const { data: sessionData, error: sessionError } =
        await db.auth.getSession();

      if (sessionError) throw sessionError;

      const user = sessionData.session?.user;

      if (!user) {
        const oldBox = document.getElementById('premiumDates');
        if (oldBox) oldBox.remove();
        return;
      }

      const { data, error } = await db
        .from('subscriptions')
        .select('status, started_at, expires_at')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (!data || data.status !== 'active') {
        showBox('PREMIUM SUBSCRIPTION\nStatus: Tidak aktif');
        return;
      }

      const start = data.started_at || user.created_at;
      const expiry = data.expires_at
        ? new Date(data.expires_at)
        : null;

      const developer = expiry &&
        expiry.getUTCFullYear() >= 2099;

      const days = expiry
        ? Math.max(0, Math.ceil(
            (expiry.getTime() - Date.now()) / 86400000
          ))
        : null;

      const plan = developer
        ? 'Developer'
        : expiry && start &&
          expiry.getTime() - new Date(start).getTime() > 300 * 86400000
          ? 'Yearly'
          : 'Monthly';

      showBox([
        '✓ PREMIUM ACTIVE',
        'Plan: ' + plan,
        'Start date: ' + dateText(start),
        'Expiry date: ' + dateText(data.expires_at),
        'Days remaining: ' +
          (developer ? 'Long-term access' :
            days === null ? 'Not available' : days + ' days')
      ].join('\n'));

    } catch (error) {
      console.error('Premium dates:', error);
      showBox('Unable to load subscription details.');
    }
  }

  loadPremiumDates();

  db.auth.onAuthStateChange(() => {
    setTimeout(loadPremiumDates, 300);
  });
})();
