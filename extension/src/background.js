// Background script (service worker on Chrome, event page on Firefox).
//
// Owns everything that needs extension privileges or the WebAssembly renderer:
//   render     → Markdown → HTML, using the same Rust renderer as the CLI
//   assets     → GitHub Primer CSS (light + dark) as text
//   fetchText  → re-read the open document for live reload
//   loadMermaid→ inject the bundled Mermaid into the requesting tab

const api = globalThis.browser || globalThis.chrome;

// ── WebAssembly renderer ─────────────────────────────────────────────────────

let wasm = null;      // exports of the instance, once loaded
let wasmLoad = null;  // promise, so concurrent callers share one load

function loadWasm() {
  if (wasm) return Promise.resolve(wasm);
  if (!wasmLoad) {
    wasmLoad = fetch(api.runtime.getURL('wasm/mdpreview.wasm'))
      .then(function (res) { return res.arrayBuffer(); })
      .then(function (bytes) { return WebAssembly.instantiate(bytes, {}); })
      .then(function (result) { wasm = result.instance.exports; return wasm; })
      .catch(function (err) { wasmLoad = null; throw err; });
  }
  return wasmLoad;
}

// ABI documented in extension/wasm/src/lib.rs.
function renderMarkdown(markdown, dark) {
  const ex = wasm;
  const input = new TextEncoder().encode(markdown);
  const inPtr = ex.md_alloc(input.length);
  try {
    new Uint8Array(ex.memory.buffer, inPtr, input.length).set(input);
    const packed = ex.md_render(inPtr, input.length, dark ? 1 : 0);
    const outPtr = Number(packed >> 32n);
    const outLen = Number(packed & 0xffffffffn);
    try {
      return new TextDecoder().decode(new Uint8Array(ex.memory.buffer, outPtr, outLen));
    } finally {
      ex.md_free(outPtr, outLen);
    }
  } finally {
    ex.md_free(inPtr, input.length);
  }
}

// ── Static assets ────────────────────────────────────────────────────────────

let cssCache = null;

function loadAssets() {
  if (!cssCache) {
    const read = function (path) {
      return fetch(api.runtime.getURL(path)).then(function (r) { return r.text(); });
    };
    cssCache = Promise.all([
      read('styles/github-markdown.css'),
      read('styles/github-markdown-dark.css'),
    ]).then(function (css) { return { light: css[0], dark: css[1] }; });
  }
  return cssCache;
}

// ── Messages ─────────────────────────────────────────────────────────────────

async function handle(msg, sender) {
  switch (msg && msg.type) {
    case 'render': {
      await loadWasm();
      return { html: renderMarkdown(String(msg.markdown), !!msg.dark) };
    }

    case 'assets':
      return loadAssets();

    case 'fetchText': {
      // Only re-read the URL the sending tab is showing, never an arbitrary one.
      if (!sender.url || stripHash(sender.url) !== stripHash(String(msg.url))) {
        return { ok: false };
      }
      const res = await fetch(msg.url, { cache: 'no-store' });
      if (!res.ok) return { ok: false };
      return { ok: true, text: await res.text() };
    }

    case 'loadMermaid': {
      if (!sender.tab) return { ok: false };
      await api.scripting.executeScript({
        target: { tabId: sender.tab.id, frameIds: [sender.frameId || 0] },
        files: ['vendor/mermaid.min.js'],
      });
      return { ok: true };
    }

    default:
      return { error: 'unknown message type' };
  }
}

function stripHash(href) {
  return href.split('#')[0];
}

api.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  handle(msg, sender).then(sendResponse, function (err) {
    sendResponse({ error: String((err && err.message) || err) });
  });
  return true; // keep the channel open for the async response
});
