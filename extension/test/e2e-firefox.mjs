#!/usr/bin/env node
// Firefox end-to-end smoke test over WebDriver BiDi. Covers the http(s) path,
// which works. Local file:// is NOT covered: Firefox only injects into file://
// pages after the user turns on "Allow access to file URLs" in about:addons,
// and that toggle cannot be automated yet (see extension/README.md).
//
//   node build.mjs
//   FIREFOX_BIN=/path/to/firefox node test/e2e-firefox.mjs
//
// Starts its own headless Firefox on a throwaway profile and stops only that process.

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const extDir = resolve(here, '..', 'dist', 'firefox');
const fixtures = join(here, 'fixtures');
const firefox = process.env.FIREFOX_BIN || 'firefox';
const BIDI_PORT = 9233;

const workDir = mkdtempSync(join(tmpdir(), 'mdpreview-ffe2e-'));
cpSync(fixtures, workDir, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'mdpreview-ffprofile-'));

const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/sample.md') {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(readFileSync(join(workDir, 'sample.md')));
  } else {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const ff = spawn(firefox, ['--headless', '--no-remote', '--profile', profile,
  '--remote-debugging-port', String(BIDI_PORT), 'about:blank'], { stdio: 'ignore' });

let failures = 0;
try {
  await new Promise((r) => setTimeout(r, 7000)); // Firefox start-up
  const ws = new WebSocket(`ws://127.0.0.1:${BIDI_PORT}/session`);
  let id = 0;
  const pending = new Map();
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.rej(new Error(`${m.error}: ${m.message}`)) : p.res(m.result);
    }
  };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  await send('session.new', { capabilities: {} });
  await send('webExtension.install', { extensionData: { type: 'path', path: extDir } });
  const context = (await send('browsingContext.getTree', {})).contexts[0].context;

  const inspect = async () => {
    const r = await send('script.evaluate', {
      expression: `JSON.stringify({
        title: document.title,
        toolbar: !!document.getElementById('mdp-toolbar'),
        h1: (document.querySelector('.markdown-body h1') || {}).textContent || null,
        tables: document.querySelectorAll('.markdown-body table').length,
        codeLines: document.querySelectorAll('.code-line').length,
        fallback: !!document.querySelector('.markdown-body p') && /Could not render/.test(document.body.textContent),
      })`,
      target: { context }, awaitPromise: false, resultOwnership: 'none', serializationOptions: {},
    });
    return JSON.parse(r.result.value);
  };

  const test = async (name, fn) => {
    try { await fn(); console.log(`ok   ${name}`); } catch (err) {
      failures++; console.log(`FAIL ${name}\n     ${err.message.split('\n').join('\n     ')}`);
    }
  };

  await test('renders a remote .md over http with the shared viewer', async () => {
    await send('browsingContext.navigate', { context, url: `${base}/sample.md`, wait: 'complete' });
    let state;
    for (let i = 0; i < 20; i++) {  // first render compiles the wasm, so poll
      state = await inspect();
      if (state.tables > 0 || state.fallback) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    assert.equal(state.fallback, false, 'renderer must not fall back to source');
    assert.equal(state.toolbar, true);
    assert.equal(state.title, 'sample.md — mdpreview');
    assert.equal(state.h1, 'Sample doc');
    assert.equal(state.tables, 1);
    assert.equal(state.codeLines, 3);
  });

  ws.close();
} finally {
  ff.kill('SIGTERM');
  server.close();
}

if (failures) { console.log(`\n${failures} test(s) failed`); process.exit(1); }
console.log('\nfirefox e2e (http) passed');
