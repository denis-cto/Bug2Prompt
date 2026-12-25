// ISOLATED world: tracks user actions, redacts everything, relays to the background.
(() => {
  const { mask, redactUrl, redactBody, walk, clip, SECRET } = B2P;
  let recording = null; // null = unknown yet
  let buffer = [];
  let lastEnter = 0, lastSubmitTrigger = 0;

  // "Page load" lasts until the first user action, or until requests go quiet after window load.
  let loading = document.readyState !== 'complete', quiet, deadline = Infinity;
  const settle = () => {
    clearTimeout(quiet);
    quiet = setTimeout(() => { loading = false; }, Math.min(1500, deadline - Date.now()));
  };
  addEventListener('load', () => { deadline = Date.now() + 10000; settle(); });

  const send = event => { try { chrome.runtime.sendMessage({ type: 'event', event }).catch(() => {}); } catch {} };
  const push = event => {
    if (recording === null) buffer.push(event);
    else if (recording) send(event);
  };
  const setRecording = on => {
    recording = on;
    if (on) buffer.forEach(send);
    buffer = [];
    document.dispatchEvent(new CustomEvent('__b2p_ctl', { detail: on ? 'on' : 'off' }));
  };

  document.addEventListener('__b2p', e => {
    try {
      const ev = JSON.parse(e.detail);
      if (ev.url) ev.url = redactUrl(ev.url);
      if (ev.reqHeaders) ev.reqHeaders = walk(ev.reqHeaders);
      for (const key of ['reqBody', 'resBody']) if (key in ev) ev[key] = clip(redactBody(ev[key]), 10000);
      if (ev.text) ev.text = mask(ev.text);
      if (loading && ev.kind === 'req' && ev.method) {
        ev.load = true;
        if (deadline !== Infinity) settle();
      }
      push(ev);
    } catch {}
  });

  const q = v => JSON.stringify(v);
  function selector(el) {
    const root = el.getRootNode();
    const unique = s => root.querySelectorAll(s).length === 1;
    const testId = el.getAttribute('data-testid');
    if (testId) return `[data-testid=${q(testId)}]`;
    if (el.id && unique('#' + CSS.escape(el.id))) return '#' + CSS.escape(el.id);
    const tag = el.localName, name = el.getAttribute('name');
    if (name && unique(`${tag}[name=${q(name)}]`)) return `${tag}[name=${q(name)}]`;
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && parts.length < 5; n = n.parentElement) {
      const siblings = [...(n.parentElement?.children || [])].filter(c => c.localName === n.localName);
      const cls = [...n.classList].slice(0, 2).map(c => '.' + CSS.escape(c)).join('');
      parts.unshift(n.localName + cls + (siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(n) + 1})` : ''));
      if (unique(parts.join(' > '))) break;
    }
    return parts.join(' > ');
  }
  function describe(el) {
    const field = el.matches('input, textarea, select');
    const label = el.getAttribute('aria-label') || el.labels?.[0]?.innerText
      || (el.matches('input[type=button], input[type=submit]') ? el.value : '')
      || (field ? '' : el.innerText) || el.getAttribute('placeholder') || el.title || el.getAttribute('name') || el.getAttribute('alt') || '';
    return `${q(mask(label.trim().replace(/\s+/g, ' ').slice(0, 80)))} (\`${selector(el)}\`)`;
  }
  const action = text => (loading = false, push({ kind: 'action', t: Date.now(), text }));
  const listen = (type, fn) => addEventListener(type, e => { if (e.isTrusted && recording !== false) try { fn(e); } catch {} }, true);
  const toggle = el => el.matches('input[type=checkbox], input[type=radio]');

  listen('click', e => {
    const origin = e.composedPath()[0];
    const el = origin.closest?.('button, a, label, input, select, textarea, summary, [role], [onclick]') || origin;
    if (!el.matches) return;
    if (e.detail === 0 && Date.now() - lastEnter < 100) return; // implicit submit click
    if (el.localName === 'label' && el.control) return; // the control's own event is logged
    if (el.matches('select, textarea') || (el.localName === 'input' && !el.matches('[type=button], [type=submit], [type=reset], [type=image]'))) return;
    lastSubmitTrigger = Date.now();
    action(`[Click] ${el.localName} ${describe(el)}`);
  });
  listen('change', e => {
    const el = e.composedPath()[0];
    if (toggle(el)) return action(`[Toggle] ${el.type} ${describe(el)} -> checked: ${el.checked}`);
    if (!el.matches('input, textarea, select')) return;
    const hints = [el.type, el.name, el.id, el.autocomplete, el.getAttribute('aria-label'), el.placeholder].join(' ');
    const value = SECRET.test(hints) || /\bcc-/.test(hints) ? '[REDACTED]'
      : el.type === 'file' ? `${el.files.length} file(s)`
      : mask((el.localName === 'select' ? [...el.selectedOptions].map(o => o.text).join(', ') : el.value).slice(0, 200));
    action(`[Input] ${describe(el)} -> ${q(value)}`);
  });
  listen('keydown', e => {
    const el = e.composedPath()[0];
    if (e.key !== 'Enter' || el.localName !== 'input' || toggle(el) || e.repeat) return;
    lastEnter = lastSubmitTrigger = Date.now();
    action(`[Enter] in ${describe(el)}`);
  });
  listen('submit', e => {
    if (Date.now() - lastSubmitTrigger > 100) action(`[Submit] form (\`${selector(e.target)}\`)`);
  });

  const page = () => { if (window === top) push({ kind: 'page', t: Date.now(), url: redactUrl(location.href) }); };
  chrome.runtime.onMessage.addListener(msg => { if (msg.type === 'state') { setRecording(msg.recording); if (msg.recording) page(); } });
  page();
  chrome.runtime.sendMessage({ type: 'hello' }).then(r => setRecording(!!r?.recording), () => setRecording(false));
})();
