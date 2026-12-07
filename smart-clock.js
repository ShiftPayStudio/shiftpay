
/* ShiftPay Smart Clock */
'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'shiftpay_smart_clock_v1';

  function localDate() {
    const d = new Date();
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0')
    ].join('-');
  }

  function currentTime() {
    const d = new Date();
    return [
      String(d.getHours()).padStart(2, '0'),
      String(d.getMinutes()).padStart(2, '0')
    ].join(':');
  }

  function readState() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '{}');
    } catch (_) {
      return {};
    }
  }

  let state = readState();

  function saveState() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (_) {
      status('Unable to save clock data on this device.');
    }
  }

  function status(message) {
    const el = $('clockStatus');
    if (el) el.textContent = message;
  }

  function updateLiveClock() {
    const now = new Date();
    const time = $('clockLiveTime');
    const date = $('clockLiveDate');

    if (time) {
      time.textContent = now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    }

    if (date) {
      date.textContent = now.toLocaleDateString([], {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    }
  }

  function loadFields() {
    if ($('clockWorkDate')) {
      $('clockWorkDate').value = state.date || localDate();
    }

    if ($('clockStartTime')) {
      $('clockStartTime').value = state.start || '';
    }

    if ($('clockEndTime')) {
      $('clockEndTime').value = state.end || '';
    }

    if ($('clockNote')) {
      $('clockNote').value = state.note || '';
    }

    updateStatus();
  }

  function updateStatus() {
    if (state.start && state.end) {
      status('Clock In: ' + state.start +
        ' · Clock Out: ' + state.end +
        ' · Both times recorded. You can edit them before using.');
    } else if (state.start) {
      status('Clock In recorded at ' + state.start +
        '. Press Clock Out when your shift ends.');
    } else if (state.end) {
      status('Clock Out recorded at ' + state.end +
        '. You can still enter or edit Clock In manually.');
    } else {
      status('No clock-in recorded yet. You can also enter both times manually.');
    }
  }

  function syncFromFields() {
    state.date = $('clockWorkDate')?.value || localDate();
    state.start = $('clockStartTime')?.value || '';
    state.end = $('clockEndTime')?.value || '';
    state.note = $('clockNote')?.value || '';
    saveState();
    updateStatus();
  }

  function clockIn() {
    if (!$('clockStartTime')) return;

    $('clockStartTime').value = currentTime();

    if ($('clockWorkDate')) {
      $('clockWorkDate').value = localDate();
    }

    syncFromFields();
    status('Clock In recorded at ' + state.start +
      '. You can edit the time or add a note.');
  }

  function clockOut() {
    if (!$('clockEndTime')) return;

    $('clockEndTime').value = currentTime();

    if (!$('clockWorkDate')?.value && $('clockWorkDate')) {
      $('clockWorkDate').value = localDate();
    }

    syncFromFields();
    status('Clock Out recorded at ' + state.end +
      '. Review your times and note, then use them in Calculator.');
  }

  function useInCalculator() {
    syncFromFields();

    if (!state.date || !state.start || !state.end) {
      alert('Please enter the work date, Clock In and Clock Out times first.');
      return;
    }

    const targets = {
      workDate: state.date,
      startTime: state.start,
      endTime: state.end,
      note: state.note
    };

    for (const [id, value] of Object.entries(targets)) {
      const field = $(id);
      if (!field) continue;

      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }

    const calculator = $('calculate');
    if (calculator) {
      calculator.click();
    }

    const calculatorSection =
      document.querySelector('#calculator') ||
      document.querySelector('[data-page="calculator"]');

    if (calculatorSection) {
      calculatorSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }

    status('Times and note sent to Salary Calculator. Check your break and OT settings before calculating.');
  }

  function clearClock() {
    if (!confirm('Clear the Smart Clock times and note?')) return;

    state = {
      date: localDate(),
      start: '',
      end: '',
      note: ''
    };

    saveState();
    loadFields();
  }

  function init() {
    if (!$('smartClock')) return;

    if (!state.date) state.date = localDate();

    loadFields();
    updateLiveClock();
    window.setInterval(updateLiveClock, 1000);

    $('clockInNow')?.addEventListener('click', clockIn);
    $('clockOutNow')?.addEventListener('click', clockOut);
    $('clockUseInCalculator')?.addEventListener('click', useInCalculator);
    $('clockClear')?.addEventListener('click', clearClock);

    [
      'clockWorkDate',
      'clockStartTime',
      'clockEndTime',
      'clockNote'
    ].forEach(id => {
      $(id)?.addEventListener('input', syncFromFields);
      $(id)?.addEventListener('change', syncFromFields);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
