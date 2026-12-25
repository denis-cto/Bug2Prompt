const $ = id => document.getElementById(id);
const send = (type, extra) => chrome.runtime.sendMessage({ type, ...extra });
let state = {};

let signature = '';

// Hide the most frequent origin; other hosts stay visible so third-party calls are recognisable.
function shortener(items) {
  const counts = {};
  const origin = url => { try { return new URL(url).origin; } catch { return ''; } };
  for (const r of items) if (r.kind === 'req') counts[origin(r.url)] = (counts[origin(r.url)] || 0) + 1;
  const main = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  return url => (main && url.startsWith(main + '/') ? url.slice(main.length) : url.replace(/^https?:\/\//, ''));
}

function setIncluded(items, on) {
  const toggled = new Set(state.toggled);
  for (const e of items) on === !e.load ? toggled.delete(e.id) : toggled.add(e.id);
  const patch = { toggled: [...toggled], report: null };
  state = { ...state, ...patch };
  render(state);
  send('patch', { patch });
}

const span = (className, text) => Object.assign(document.createElement('span'), { className, textContent: text });

function row(e, items, short) {
  const box = Object.assign(document.createElement('input'), { type: 'checkbox' });
  box.dataset.id = e.id;
  box.onclick = event => {
    const same = event.altKey && e.kind === 'req'
      ? items.filter(o => o.kind === 'req' && o.method === e.method && o.url === e.url && o.status === e.status)
      : [e];
    setIncluded(same, box.checked);
  };
  const label = document.createElement('label');
  label.append(box);
  if (e.kind === 'req') {
    const failed = e.error || e.status >= 400;
    label.className = failed ? 'failed' : '';
    label.title = e.error ? `${e.url}\n${e.error}` : e.url;
    label.append(span('method', e.method), span('path', short(e.url)), span('status', e.error ? 'ERR' : e.status ?? 'pending'));
  } else {
    label.className = e.kind === 'error' ? 'failed' : 'action';
    const text = e.kind === 'page' ? `[Page] ${short(e.url)}` : e.kind === 'error' ? `[JS error] ${e.text.split('\n')[0]}` : e.text.replace(/`/g, '');
    label.append(span('path', text));
  }
  const li = document.createElement('li');
  li.append(label);
  return li;
}

function renderLists() {
  const items = B2P.listItems(state);
  const toggled = new Set(state.toggled);
  const load = items.filter(e => e.load), rest = items.filter(e => !e.load);
  const next = items.map(e => `${e.id}:${e.status}:${e.error}`).join('|');
  if (next !== signature) {
    signature = next;
    const short = shortener(items);
    $('loadList').replaceChildren(...load.map(e => row(e, items, short)));
    $('timeline').replaceChildren(...rest.map(e => row(e, items, short)));
  }
  const on = new Map(items.map(e => [e.id, B2P.included(e, toggled)]));
  for (const box of document.querySelectorAll('.items input')) box.checked = on.get(box.dataset.id);
  const count = list => list.filter(e => on.get(e.id)).length;
  const errors = load.filter(e => e.error || e.status >= 400).length;
  $('loadBlock').hidden = !load.length;
  $('loadAll').checked = load.length > 0 && count(load) === load.length;
  $('loadAll').indeterminate = count(load) > 0 && count(load) < load.length;
  $('loadSummary').textContent = `Include page load requests (${count(load)} of ${load.length}${errors ? `, errors: ${errors}` : ''})`;
  $('loadSummary').className = errors ? 'errors' : '';
  $('summary').textContent = `Timeline items in prompt: ${count(rest)} of ${rest.length}`;
}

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
    renderLists();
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
const timelineItems = () => B2P.listItems(state).filter(e => !e.load);
$('all').onclick = () => setIncluded(timelineItems(), true);
$('none').onclick = () => setIncluded(timelineItems().filter(e => e.kind !== 'page'), false);
$('loadAll').onclick = () => setIncluded(B2P.listItems(state).filter(e => e.load), $('loadAll').checked);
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
