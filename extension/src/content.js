// Content script for *.md documents (file://, http:// and https://).
//
// The browser shows a .md file as plain text. We take over that document and
// render it with the same UI as `mdpreview`: toolbar with theme and line-number
// toggles, GitHub styling, syntax highlighting, copy buttons, Mermaid, and
// live reload. Relative links and images resolve against the real file URL,
// so following a link to another .md file just loads it the same way.
(function () {
  'use strict';

  const api = globalThis.browser || globalThis.chrome;

  // Only take over documents the browser shows as plain text. A remote HTML
  // page whose URL happens to end in .md (e.g. GitHub's blob view) is left alone.
  const contentType = (document.contentType || '').split(';')[0].trim().toLowerCase();
  if (contentType && ['text/plain', 'text/markdown', 'text/x-markdown'].indexOf(contentType) === -1) {
    return;
  }
  if (!document.body) return;

  // The manifest matches every http(s) page, because match patterns cannot see
  // query strings (e.g. raw.githubusercontent.com/…/README.md?token=…). Only
  // take over URLs whose path ends in .md.
  if (!/\.md$/i.test(new URL(location.href).pathname)) return;

  const BOM = /^\uFEFF/;
  const url = location.href;
  const isLocal = location.protocol === 'file:';
  const fileName = fileNameFromUrl(url);
  const PREF_THEME = 'mdpreview-theme';
  const PREF_LINES = 'mdpreview-line-numbers';

  const state = {
    markdown: (document.body.textContent || '').replace(BOM, ''),
    dark: false,
    lineNumbers: 'on',
    renderSeq: 0,
  };

  let article = null;
  let contentEl = null;
  let mermaidReady = null;
  let mermaidSeq = 0;

  // ── Page shell ─────────────────────────────────────────────────────────────

  const SHELL = `
<header id="mdp-toolbar">
  <span id="mdp-title"></span>
  <div id="mdp-actions">
    <button id="ln-btn" type="button" title="Toggle line numbers" aria-label="Toggle line numbers">
      <svg viewBox="0 0 16 16"><path d="M5 11.5a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5zm0-4a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5zm0-4a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5zm-3 1V3.5h-.5v-.4h.9V5zm-.5 4h.9v.4h-.5v.4h.5v.4h-.9v-.4h.5v-.4h-.5zm0 4h.9V14h-.5v-1.2h-.4z"/></svg>
    </button>
    <button id="theme-btn" type="button" title="Toggle light / dark theme" aria-label="Toggle theme">
      <svg id="icon-moon" viewBox="0 0 16 16"><path d="M9.598 1.591a.749.749 0 0 1 .785-.175 7 7 0 1 1-8.967 8.967.75.75 0 0 1 .961-.96 5.5 5.5 0 0 0 7.046-7.046.749.749 0 0 1 .175-.786zm1.616 1.945a7 7 0 0 1-7.678 7.678 5.5 5.5 0 1 0 7.678-7.678z"/></svg>
      <svg id="icon-sun" viewBox="0 0 16 16"><path d="M8 12a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0 1a5 5 0 1 0 0-10A5 5 0 0 0 8 13zm-.75-9.25a.75.75 0 0 1 1.5 0v1.5a.75.75 0 0 1-1.5 0v-1.5zm0 9a.75.75 0 0 1 1.5 0v1.5a.75.75 0 0 1-1.5 0v-1.5zM2.166 3.227a.75.75 0 0 1 1.06 0l1.061 1.06a.75.75 0 0 1-1.06 1.061L2.165 4.288a.75.75 0 0 1 0-1.061zm8.508 8.507a.75.75 0 0 1 1.06 0l1.061 1.061a.75.75 0 0 1-1.06 1.06l-1.061-1.06a.75.75 0 0 1 0-1.061zM.75 7.25a.75.75 0 0 1 0 1.5H-.75a.75.75 0 0 1 0-1.5H.75zm14 0a.75.75 0 0 1 0 1.5h-1.5a.75.75 0 0 1 0-1.5h1.5zM3.227 13.834a.75.75 0 0 1 0-1.06l1.06-1.061a.75.75 0 0 1 1.061 1.06l-1.06 1.061a.75.75 0 0 1-1.061 0zm8.507-8.507a.75.75 0 0 1 0-1.061l1.06-1.06a.75.75 0 1 1 1.061 1.06l-1.06 1.061a.75.75 0 0 1-1.061 0z"/></svg>
    </button>
  </div>
</header>
<main id="content"><article class="markdown-body"></article></main>`;

  function mountPage() {
    const meta = document.createElement('meta');
    meta.name = 'viewport';
    meta.content = 'width=device-width, initial-scale=1';
    document.head.appendChild(meta);

    document.title = fileName + ' — mdpreview';
    document.body.textContent = '';
    document.body.insertAdjacentHTML('beforeend', SHELL);

    document.getElementById('mdp-title').textContent = fileName;
    document.getElementById('mdp-title').title = url;
    article = document.querySelector('.markdown-body');
    contentEl = document.getElementById('content');

    document.getElementById('ln-btn').addEventListener('click', toggleLineNumbers);
    document.getElementById('theme-btn').addEventListener('click', toggleTheme);
    applyLineNumbers();
    applyTheme();
  }

  function installGithubStyles(css) {
    ['light', 'dark'].forEach(function (name) {
      const el = document.createElement('style');
      el.id = 'css-' + name;
      el.textContent = css[name];
      document.head.appendChild(el);
    });
    applyTheme();
  }

  // ── Theme and line numbers ─────────────────────────────────────────────────

  function applyTheme() {
    document.documentElement.dataset.theme = state.dark ? 'dark' : 'light';
    const light = document.getElementById('css-light');
    const dark = document.getElementById('css-dark');
    if (light) light.media = state.dark ? 'not all' : 'all';
    if (dark) dark.media = state.dark ? 'all' : 'not all';
  }

  function applyLineNumbers() {
    document.documentElement.dataset.lineNumbers = state.lineNumbers;
  }

  function toggleTheme() {
    state.dark = !state.dark;
    applyTheme();
    savePref(PREF_THEME, state.dark ? 'dark' : 'light');
    render(); // syntax-highlight colours are baked in per theme
  }

  function toggleLineNumbers() {
    state.lineNumbers = state.lineNumbers === 'on' ? 'off' : 'on';
    applyLineNumbers();
    savePref(PREF_LINES, state.lineNumbers);
  }

  // ── Rendering ──────────────────────────────────────────────────────────────

  async function render() {
    const seq = ++state.renderSeq;
    const res = await send({ type: 'render', markdown: state.markdown, dark: state.dark });
    if (seq !== state.renderSeq) return; // a newer render has started
    if (!res || res.error || typeof res.html !== 'string') {
      showRawFallback(res && res.error);
      return;
    }
    setHtml(res.html);
  }

  function setHtml(html) {
    const scroll = contentEl ? contentEl.scrollTop : 0;
    // A <template> is inert: nothing in it loads or runs until it is attached,
    // so we can sanitise before the content reaches the page.
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    sanitize(tpl.content);
    article.replaceChildren(tpl.content);
    addCopyButtons(article);
    if (contentEl) contentEl.scrollTop = scroll;
    renderMermaid(article);
  }

  function showRawFallback(reason) {
    article.textContent = '';
    const note = document.createElement('p');
    note.textContent = 'Could not render this file' + (reason ? ': ' + reason : '') + '. Showing the source.';
    const pre = document.createElement('pre');
    pre.textContent = state.markdown;
    article.append(note, pre);
  }

  // Comrak passes raw HTML through (the CLI does the same, since it only
  // serves the user's own files). Here the document may come from any site,
  // so drop script-capable markup and event handlers before it is inserted.
  const DROP_SELECTOR = 'script,style,iframe,frame,frameset,object,embed,base,meta,link,form,noscript,template';
  const URL_ATTRS = ['href', 'src', 'xlink:href', 'action', 'formaction', 'srcset'];

  function sanitize(root) {
    root.querySelectorAll(DROP_SELECTOR).forEach(function (el) { el.remove(); });
    root.querySelectorAll('*').forEach(function (el) {
      Array.from(el.attributes).forEach(function (attr) {
        const name = attr.name.toLowerCase();
        const value = attr.value.replace(/[\u0000-\u0020]/g, '').toLowerCase();
        const unsafeUrl = URL_ATTRS.indexOf(name) !== -1 &&
          (/^(javascript|vbscript):/.test(value) ||
           (/^data:/.test(value) && !/^data:image\//.test(value)));
        if (name.indexOf('on') === 0 || name === 'srcdoc' || unsafeUrl) {
          el.removeAttribute(attr.name);
        }
      });
    });
  }

  // ── Copy buttons (same behaviour as the CLI viewer) ────────────────────────

  function addCopyButtons(container) {
    container.querySelectorAll('pre').forEach(function (pre) {
      if (pre.classList.contains('mermaid') || pre.querySelector('.copy-btn')) return;

      const btn = document.createElement('button');
      btn.className = 'copy-btn';
      btn.type = 'button';
      btn.textContent = 'Copy';
      btn.setAttribute('aria-label', 'Copy code');
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        const code = pre.querySelector('code');
        const text = (code || pre).innerText.replace(/\n$/, '');
        copyToClipboard(text, btn);
      });
      pre.appendChild(btn);
    });
  }

  function copyToClipboard(text, btn) {
    const done = function () { showCopied(btn); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {});
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (_) { /* clipboard blocked */ }
    document.body.removeChild(ta);
  }

  function showCopied(btn) {
    btn.textContent = 'Copied!';
    btn.classList.add('copied');
    setTimeout(function () {
      btn.textContent = 'Copy';
      btn.classList.remove('copied');
    }, 2000);
  }

  // ── Mermaid (loaded into this isolated world only when a diagram exists) ──

  function ensureMermaid() {
    if (!mermaidReady) {
      mermaidReady = send({ type: 'loadMermaid' }).then(function (res) {
        if (!res || !res.ok || !window.mermaid) throw new Error('mermaid unavailable');
      });
    }
    return mermaidReady;
  }

  function renderMermaid(container) {
    const nodes = Array.from(container.querySelectorAll('pre.mermaid'));
    if (!nodes.length) return;
    ensureMermaid().then(function () {
      window.mermaid.initialize({ startOnLoad: false, theme: state.dark ? 'dark' : 'default' });
      nodes.forEach(function (node) {
        // textContent gives the decoded source; innerHTML would be HTML-escaped.
        const source = node.textContent.trim();
        mermaid.render('mmd-' + (++mermaidSeq), source)
          .then(function (result) {
            node.innerHTML = result.svg;
            if (result.bindFunctions) result.bindFunctions(node);
          })
          .catch(function () { /* keep the source visible */ });
      });
    }).catch(function () { /* keep the source visible */ });
  }

  // ── Live reload: re-read the file and re-render when it changes ───────────

  function watch() {
    setInterval(function () {
      if (document.hidden) return;
      send({ type: 'fetchText', url: url }).then(function (res) {
        if (!res || !res.ok) return;
        const text = res.text.replace(BOM, '');
        if (text === state.markdown) return;
        state.markdown = text;
        render();
      });
    }, isLocal ? 1000 : 10000);
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  function send(message) {
    return Promise.resolve()
      .then(function () { return api.runtime.sendMessage(message); })
      .catch(function () { return null; });
  }

  function readPrefs() {
    const defaults = { 'mdpreview-theme': null, 'mdpreview-line-numbers': 'on' };
    return Promise.resolve()
      .then(function () { return api.storage.local.get(defaults); })
      .catch(function () { return defaults; });
  }

  function savePref(key, value) {
    try {
      const data = {};
      data[key] = value;
      api.storage.local.set(data);
    } catch (_) { /* storage unavailable: preference is per page load only */ }
  }

  function fileNameFromUrl(href) {
    try {
      const parts = new URL(href).pathname.split('/').filter(Boolean);
      return decodeURIComponent(parts[parts.length - 1] || 'document.md');
    } catch (_) {
      return 'document.md';
    }
  }

  // ── Start ──────────────────────────────────────────────────────────────────

  mountPage();

  Promise.all([readPrefs(), send({ type: 'assets' })]).then(function (results) {
    const prefs = results[0];
    const css = results[1];

    const saved = prefs['mdpreview-theme'];
    state.dark = saved ? saved === 'dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
    state.lineNumbers = prefs['mdpreview-line-numbers'] === 'off' ? 'off' : 'on';
    applyLineNumbers();
    applyTheme();

    if (css && css.light && css.dark) installGithubStyles(css);
    return render();
  }).then(watch);
})();
