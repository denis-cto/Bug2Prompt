// MAIN world: observes fetch, XHR, history and JS errors. Never changes page behaviour.
(() => {
  let active = true; // capture until content.js says otherwise, so early requests are not lost
  let seq = 0;
  const frame = Math.random().toString(36).slice(2, 8);
  const MAX = 200000;
  const emit = e => { if (active) try { document.dispatchEvent(new CustomEvent('__b2p', { detail: JSON.stringify({ t: Date.now(), ...e }) })); } catch {} };
  document.addEventListener('__b2p_ctl', e => { active = e.detail === 'on'; });

  const skip = url => !/^https?:/.test(url) || /\.(png|jpe?g|gif|webp|svg|ico|css|js|map|woff2?|ttf|mp4)([?#]|$)/i.test(url);
  const textual = type => !type || (/json|text|xml|urlencoded|graphql/i.test(type) && !/event-stream|ndjson/i.test(type));
  const describe = b => {
    if (b == null) return '';
    if (typeof b === 'string') return b.slice(0, MAX);
    if (b instanceof URLSearchParams) return b.toString();
    if (b instanceof FormData) return JSON.stringify(Object.fromEntries([...b].map(([k, v]) => [k, typeof v === 'string' ? v : `[file ${v.size} bytes]`])));
    if (b instanceof Blob) return `[blob ${b.type} ${b.size} bytes]`;
    if (b.byteLength != null) return `[binary ${b.byteLength} bytes]`;
    return '[unreadable body]';
  };
  async function readCapped(response) {
    if (!response.body) return '';
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let text = '';
    while (text.length < MAX) {
      const { done, value } = await reader.read();
      if (done) return text;
      text += decoder.decode(value, { stream: true });
    }
    reader.cancel().catch(() => {});
    return text + '...[truncated]';
  }

  const nativeFetch = window.fetch;
  window.fetch = function (input, init) {
    let id, start;
    try {
      const req = input instanceof Request ? input : null;
      const url = new URL(req ? req.url : String(input), document.baseURI).href;
      if (active && !skip(url)) {
        id = `${frame}-${++seq}`; start = Date.now();
        const headers = Object.fromEntries(new Headers(init?.headers || req?.headers || {}));
        const reqType = headers['content-type'] || (typeof init?.body === 'string' && /^\s*[[{]/.test(init.body) ? 'json' : '');
        emit({ kind: 'req', id, t: start, method: (init?.method || req?.method || 'GET').toUpperCase(), url, reqHeaders: headers, reqType, reqBody: describe(init?.body) });
        if (req && init?.body == null && req.body && textual(headers['content-type']))
          req.clone().text().then(body => emit({ kind: 'req', id, reqBody: body.slice(0, MAX) }), () => {});
      }
    } catch {}
    const result = Reflect.apply(nativeFetch, this, arguments);
    if (!id) return result;
    return result.then(res => {
      try {
        const resType = res.headers.get('content-type') || '';
        const end = { kind: 'req', id, status: res.status, statusText: res.statusText, resType, duration: Date.now() - start };
        emit(end);
        if (textual(resType)) readCapped(res.clone()).then(resBody => emit({ ...end, resBody }), () => {});
        else emit({ ...end, resBody: `[${resType} body not captured]` });
      } catch {}
      return res;
    }, err => {
      emit({ kind: 'req', id, error: `${err?.name}: ${err?.message}`, duration: Date.now() - start });
      throw err;
    });
  };

  const meta = new WeakMap();
  const proto = XMLHttpRequest.prototype;
  const { open, send, setRequestHeader } = proto;
  proto.open = function (method, url) {
    const out = open.apply(this, arguments);
    try { meta.set(this, { method: String(method).toUpperCase(), url: new URL(url, document.baseURI).href, headers: {} }); } catch {}
    return out;
  };
  proto.setRequestHeader = function (name, value) {
    const out = setRequestHeader.apply(this, arguments);
    const m = meta.get(this);
    if (m) m.headers[String(name).toLowerCase()] = String(value);
    return out;
  };
  proto.send = function (body) {
    try {
      const m = meta.get(this);
      if (active && m && !skip(m.url)) {
        const id = `${frame}-${++seq}`, start = Date.now(), done = new AbortController();
        let error;
        emit({ kind: 'req', id, t: start, method: m.method, url: m.url, reqHeaders: m.headers, reqType: m.headers['content-type'], reqBody: describe(body) });
        for (const type of ['error', 'abort', 'timeout'])
          this.addEventListener(type, () => { error = type === 'error' ? 'network or CORS error' : type; }, { signal: done.signal });
        this.addEventListener('loadend', () => {
          done.abort();
          try {
            const resType = this.getResponseHeader('content-type') || '';
            const kind = this.responseType;
            const resBody = kind === '' || kind === 'text' ? this.responseText.slice(0, MAX)
              : kind === 'json' ? JSON.stringify(this.response).slice(0, MAX) : `[${kind} body not captured]`;
            emit({ kind: 'req', id, status: this.status || undefined, statusText: this.statusText, resType, resBody, error, duration: Date.now() - start });
          } catch {}
        }, { signal: done.signal });
      }
    } catch {}
    return send.apply(this, arguments);
  };

  const nav = () => { if (window === top) emit({ kind: 'page', url: location.href }); };
  for (const name of ['pushState', 'replaceState']) {
    const native = history[name];
    history[name] = function () { const out = native.apply(this, arguments); nav(); return out; };
  }
  addEventListener('popstate', nav);
  addEventListener('hashchange', nav);

  const report = text => emit({ kind: 'error', text: String(text).slice(0, 1000) });
  const short = e => (e?.stack ? e.stack.split('\n').slice(0, 4).join('\n') : typeof e === 'object' ? JSON.stringify(e) : String(e));
  addEventListener('error', e => { if (e.message) report(`${e.message} at ${e.filename}:${e.lineno}`); });
  addEventListener('unhandledrejection', e => { try { report('Unhandled rejection: ' + short(e.reason)); } catch {} });
  const nativeError = console.error;
  console.error = function (...args) { try { report('console.error: ' + args.map(short).join(' ')); } catch {} return nativeError.apply(this, args); };
})();
