'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const panel = $('spSupportPanel');
  const toggle = $('spSupportToggle');
  const messages = $('spSupportMessages');
  const form = $('spSupportForm');
  const input = $('spSupportQuestion');
  const status = $('spSupportStatus');
  if (!panel || !toggle || !messages || !form || !input) return;

  const ENDPOINT = 'https://sfiovkercsdxvbwpnbup.supabase.co/functions/v1/ai-support';
  const FAQ = [
    {keys:['smart clock','clock in','clock out','jam kerja'],answer:'Smart Clock berada di Home. Pilih tarikh, tekan Clock In ketika mula kerja dan Clock Out apabila tamat. Semak masa dan nota, kemudian tekan Use in Calculator untuk hantar masa ke Salary Calculator.'},
    {keys:['timesheet','work history','rekod kerja','download pdf','export pdf','muat turun pdf'],answer:'Buka Attendance / Work History dan tekan Export PDF. Dalam paparan laporan, tekan Download PDF. Jika Android tidak mula memuat turun, pastikan aplikasi mempunyai ruang storan dan cuba sekali lagi selepas paparan laporan siap.'},
    {keys:['attendance','kehadiran','cuti','rest day','tidak hadir'],answer:'Buka Attendance. Pilih tarikh pada kalendar, tetapkan status, masa masuk/keluar dan unpaid break, kemudian tekan Save Attendance. Rekod gaji akan diselaraskan jika kadar sejam sudah ditetapkan.'},
    {keys:['salary calculator','calculator','kira gaji','overtime','ot'],answer:'Buka Calculator. Masukkan tarikh, kadar sejam, masa mula/tamat, unpaid break, jam biasa dan gandaan OT. Tekan Calculate Pay untuk lihat anggaran, kemudian Save Record untuk simpan.'},
    {keys:['career hub','employer','applicant','job','vacancy','iklan kerja','permohonan'],answer:'Career Hub membolehkan pencari kerja melihat dan memohon jawatan. Majikan boleh daftar akaun, hantar iklan untuk semakan admin dan urus permohonan melalui Employer & Applicant Centre. Iklan berbayar RM10 untuk 7 hari.'},
    {keys:['payment','bayaran','toyyibpay','fpx','refund','premium'],answer:'Bayaran Career Hub di Malaysia diproses melalui ToyyibPay. Iklan hanya diterbitkan selepas callback pembayaran disahkan. Jangan kongsi kata laluan, secret key atau maklumat kad dalam chat support.'},
    {keys:['resume','cv','tools','word','document','pdf'],answer:'Buka Tools untuk membuat dokumen, mengurus PDF dan membina resume. Pilih template resume untuk pratonton, isi maklumat dan gunakan butang Download.'},
    {keys:['login','sign in','password','akaun','daftar'],answer:'Pastikan alamat e-mel dan kata laluan betul. Jika pengesahan e-mel diperlukan, buka pautan pengesahan yang dihantar oleh Supabase. Jangan hantar kata laluan kepada Support.'},
    {keys:['apk','install','application','pasang'],answer:'Muat turun APK daripada pautan rasmi ShiftPay. Benarkan pemasangan daripada sumber yang dipercayai jika Android meminta kebenaran. Untuk kemas kini, gunakan versi APK terkini dan pastikan akaun serta data setempat telah disandarkan.'}
  ];

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function addMessage(text, who) {
    const item = document.createElement('div');
    item.className = 'sp-support-msg ' + who;
    item.textContent = text;
    messages.appendChild(item);
    messages.scrollTop = messages.scrollHeight;
  }
  function localAnswer(question) {
    const q = question.toLowerCase();
    const found = FAQ.find(item => item.keys.some(key => q.includes(key)));
    return found ? found.answer : 'Saya belum menemui jawapan tepat dalam panduan ShiftPay. Cuba nyatakan bahagian yang terlibat (Smart Clock, Attendance, Timesheet, Calculator, Career Hub, Tools atau akaun). Jangan sertakan kata laluan atau secret key.';
  }
  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) input.focus();
  }
  toggle.addEventListener('click', () => setOpen(panel.hidden));
  $('spSupportClose')?.addEventListener('click', () => setOpen(false));

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question) return;
    addMessage(question, 'user');
    input.value = '';
    const send = form.querySelector('button[type="submit"]');
    send.disabled = true;
    send.textContent = '...';
    status.textContent = 'Mencari jawapan...';
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({question})
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'AI service is not configured');
      if (!data.answer) throw new Error('No answer returned');
      addMessage(data.answer, 'bot');
      status.textContent = 'AI Support is online. Verify important payment or account decisions in your account.';
    } catch (_) {
      addMessage(localAnswer(question), 'bot');
      status.textContent = 'Panduan automatik aktif. Jawapan AI penuh akan aktif selepas kunci AI disambungkan.';
    } finally {
      send.disabled = false;
      send.textContent = 'Send';
    }
  });
})();
