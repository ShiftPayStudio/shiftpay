(() => {
  'use strict';
  const style = document.createElement('style');
  style.textContent = '#spOfflineBanner{position:sticky;top:0;z-index:10000;padding:8px 12px;text-align:center;font:700 11px system-ui;background:#1c2d1b;color:#dfffbd;border-bottom:1px solid #577342}#spOfflineBanner.offline{background:#3b2415;color:#ffe0ad;border-color:#8a5c2a}#spOfflineBanner[hidden]{display:none}';
  document.head.appendChild(style);
  let banner;
  function render() {
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'spOfflineBanner';
      banner.setAttribute('role','status');
      const root = document.body;
      if (!root) return;
      root.insertBefore(banner, root.firstChild);
    }
    const online = navigator.onLine;
    banner.classList.toggle('offline', !online);
    banner.textContent = online
      ? 'ONLINE · Career Hub and cloud services available'
      : 'OFFLINE MODE · Calculator, Attendance, records and saved tools are available on this device. Career Hub needs internet.';
  }
  window.addEventListener('online', render);
  window.addEventListener('offline', render);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', render);
  }
})();