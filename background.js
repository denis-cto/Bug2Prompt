importScripts('lib.js');
// State lives only in storage.session: the service worker may be killed at any time.
const EMPTY = { recording: false, done: false, events: [], size: 0, dropped: 0 };
const load = async () => (await chrome.storage.session.get('state')).state || { ...EMPTY };
const save = state => chrome.storage.session.set({ state });
let queue = Promise.resolve(); // serializes read-modify-write
const locked = fn => (queue = queue.then(fn, fn));

const badge = on => {
  chrome.action.setBadgeText({ text: on ? 'REC' : '' });
  chrome.action.setBadgeBackgroundColor({ color: '#d92d20' });
};
const notify = (tabId, recording) => chrome.tabs.sendMessage(tabId, { type: 'state', recording }).catch(() => {});

function add(state, ev) {
  if (ev.kind === 'page' && state.events.findLast(e => e.kind === 'page')?.url === ev.url) return;
  if (ev.kind !== 'req') ev.id = 'e' + state.events.length;
  const size = JSON.stringify(ev).length;
  const important = ev.kind !== 'req' || ev.error || ev.status >= 400;
  if (state.size + size > (important ? 8e6 : 5e6)) { state.dropped++; return; }
  state.size += size;
  state.events.push(ev);
}

async function handle(msg, sender) {
  const state = await load();
  const recorded = state.recording && sender.tab?.id === state.tabId;
  switch (msg.type) {
    case 'hello': return { recording: recorded };
    case 'event':
      if (recorded) { add(state, msg.event); await save(state); }
      return {};
    case 'start': {
      const tab = await chrome.tabs.get(msg.tabId);
      const next = { ...EMPTY, events: [], recording: true, tabId: tab.id, apiOnly: msg.apiOnly };
      if (!msg.reload) add(next, { kind: 'page', t: Date.now(), url: B2P.redactUrl(tab.url) });
      await save(next);
      badge(true);
      if (msg.reload) await chrome.tabs.reload(tab.id); else notify(tab.id, true);
      return {};
    }
    case 'stop':
      state.recording = false; state.done = true;
      await save(state); badge(false); notify(state.tabId, false);
      return {};
    case 'patch':
      await save({ ...state, ...msg.patch });
      return {};
    case 'clear':
      await save({ ...EMPTY, events: [] });
      return {};
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // Content scripts have no URL restriction, so control messages are accepted from the popup only.
  if (sender.tab && !['hello', 'event'].includes(msg.type)) return;
  locked(() => handle(msg, sender)).then(reply, err => reply({ error: err.message }));
  return true;
});
chrome.tabs.onRemoved.addListener(tabId => locked(async () => {
  const state = await load();
  if (state.recording && state.tabId === tabId) await handle({ type: 'stop' }, {});
}));
