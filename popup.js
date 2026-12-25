const $ = id => document.getElementById(id);
const send = (type, extra) => chrome.runtime.sendMessage({ type, ...extra });
let state = {};

function render(next) {
  state = next || { events: [] };
  $('idle').hidden = state.recording || state.done;
  $('recording').hidden = !state.recording;
  $('result').hidden = !state.done;
  if (state.recording) {
    const events = state.events;
    const actions = events.filter(e => e.kind === 'action').length;
    const requests = new Set(events.filter(e => e.kind === 'req').map(e => e.id)).size;
    const errors = new Set(events.filter(e => e.kind === 'error' || e.error || e.status >= 400).map((e, i) => e.id || i)).size;
    $('counters').textContent = `Actions: ${actions}, requests: ${requests}, errors: ${errors}`;
  }
  if (state.done) {
    for (const id of ['expected', 'actual'])
      if (document.activeElement !== $(id)) $(id).value = state[id] || '';
    if (document.activeElement !== $('report'))
      $('report').value = state.report ?? B2P.buildReport(state);
  }
}

$('record').onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!/^(https?|file):/.test(tab.url || '')) { $('notice').textContent = 'This page cannot be recorded. Open a website tab.'; return; }
  await send('start', { tabId: tab.id, reload: $('reload').checked, apiOnly: $('apiOnly').checked });
};
$('stop').onclick = () => send('stop');
$('clear').onclick = () => send('clear');
for (const id of ['expected', 'actual']) $(id).oninput = () => {
  // Changing these fields rebuilds the report, replacing manual edits.
  send('patch', { patch: { [id]: $(id).value, report: null } });
};
$('report').oninput = () => send('patch', { patch: { report: $('report').value } });
$('copy').onclick = async () => {
  await navigator.clipboard.writeText($('report').value);
  $('copy').textContent = 'Copied!';
  setTimeout(() => { $('copy').textContent = 'Copy prompt'; }, 1500);
};

chrome.storage.session.onChanged.addListener(changes => { if (changes.state) render(changes.state.newValue); });
chrome.storage.session.get('state').then(r => render(r.state));
