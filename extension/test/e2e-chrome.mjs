#!/usr/bin/env node
// End-to-end test: loads the built Chrome extension into Chromium and checks
// the behaviour a user sees when opening .md files.
//
//   node build.mjs
//   PLAYWRIGHT_MODULE=/path/to/node_modules/playwright/index.mjs \
//     node test/e2e-chrome.mjs
//
// Playwright is not a dependency of the repo. Install it wherever convenient
// (npm i playwright && npx playwright install chromium) and point
// PLAYWRIGHT_MODULE at it, or leave the variable unset if it is resolvable.

import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const extDir = resolve(here, '..', 'dist', 'chrome');
const fixtures = join(here, 'fixtures');
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

// Work on a copy so live-reload tests can edit files freely.
const workDir = mkdtempSync(join(tmpdir(), 'mdpreview-e2e-'));
cpSync(fixtures, workDir, { recursive: true });

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'mdpreview-profile-')), {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`],
});

let failures = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    failures++;
    console.log(`FAIL ${name}\n     ${err.message.split('\n').join('\n     ')}`);
  }
}

try {
  // Chrome does not expose "Allow access to file URLs" to unpacked extensions
  // by default; enable it the same way the chrome://extensions toggle does.
  let [worker] = ctx.serviceWorkers();
  if (!worker) worker = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
  const extId = worker.url().split('/')[2];
  const settings = await ctx.newPage();
  await settings.goto('chrome://extensions/');
  await settings.evaluate((id) =>
    chrome.developerPrivate.updateExtensionConfiguration({ extensionId: id, fileAccess: true }), extId);
  await settings.close();

  const fileUrl = (name) => pathToFileURL(join(workDir, name)).href;
  const openPage = async (url) => {
    const page = await ctx.newPage();
    await page.goto(url);
    return page;
  };

  await test('renders a local .md file with the shared viewer', async () => {
    const page = await openPage(fileUrl('sample.md'));
    await page.waitForSelector('.markdown-body table', { timeout: 10000 });
    assert.equal(await page.textContent('#mdp-title'), 'sample.md');
    assert.equal(await page.title(), 'sample.md — mdpreview');
    assert.ok((await page.$$('.code-line')).length > 0, 'code is syntax-highlighted line by line');
    assert.ok((await page.$$('.copy-btn')).length > 0, 'code blocks get copy buttons');
    assert.equal(await page.$eval('.markdown-body h1', (h) => h.textContent), 'Sample doc');
    await page.close();
  });

  await test('renders Mermaid diagrams', async () => {
    const page = await openPage(fileUrl('sample.md'));
    await page.waitForSelector('pre.mermaid svg', { timeout: 20000 });
    await page.close();
  });

  await test('sanitises raw HTML from the document', async () => {
    const page = await openPage(fileUrl('sample.md'));
    await page.waitForSelector('.markdown-body table', { timeout: 10000 });
    await page.waitForTimeout(500);
    assert.notEqual(await page.title(), 'PWNED', 'onerror handler must not run');
    const leftovers = await page.evaluate(() => ({
      scripts: document.querySelectorAll('.markdown-body script').length,
      onerror: document.querySelectorAll('.markdown-body [onerror]').length,
      jsHref: document.querySelectorAll('.markdown-body a[href^="javascript"]').length,
    }));
    assert.deepEqual(leftovers, { scripts: 0, onerror: 0, jsHref: 0 });
    assert.equal(await page.evaluate(() => window.__xss_script), undefined);
    await page.close();
  });

  await test('theme toggle switches colours and is remembered', async () => {
    const page = await openPage(fileUrl('sample.md'));
    await page.waitForSelector('.markdown-body table', { timeout: 10000 });
    assert.equal(await page.getAttribute('html', 'data-theme'), 'light');
    await page.click('#theme-btn');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.waitForSelector('.markdown-body .pl-k, .markdown-body .code-line span', { timeout: 5000 });
    await page.reload();
    await page.waitForSelector('.markdown-body table', { timeout: 10000 });
    assert.equal(await page.getAttribute('html', 'data-theme'), 'dark', 'preference persists across loads');
    await page.click('#theme-btn');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    await page.close();
  });

  await test('line-number toggle hides numbers and is remembered', async () => {
    const page = await openPage(fileUrl('sample.md'));
    await page.waitForSelector('.code-line', { timeout: 10000 });
    await page.click('#ln-btn');
    assert.equal(await page.getAttribute('html', 'data-line-numbers'), 'off');
    await page.reload();
    await page.waitForSelector('.code-line', { timeout: 10000 });
    assert.equal(await page.getAttribute('html', 'data-line-numbers'), 'off');
    await page.click('#ln-btn');
    await page.close();
  });

  await test('relative links open the other .md file in the viewer', async () => {
    const page = await openPage(fileUrl('sample.md'));
    await page.waitForSelector('.markdown-body table', { timeout: 10000 });
    await Promise.all([
      page.waitForURL(/sub\/other\.md$/),
      page.click('a[href="sub/other.md"]'),
    ]);
    await page.waitForSelector('#mdp-toolbar');
    assert.equal(await page.textContent('#mdp-title'), 'other.md');
    assert.equal(await page.$eval('.markdown-body h1', (h) => h.textContent), 'Other page');
    await page.close();
  });

  await test('relative images resolve against the file', async () => {
    const page = await openPage(fileUrl('sample.md'));
    await page.waitForSelector('.markdown-body img[alt="pic"]', { timeout: 10000 });
    const ok = await page.$eval('.markdown-body img[alt="pic"]', (img) => img.complete && img.naturalWidth > 0);
    assert.ok(ok, 'pic.png should load');
    await page.close();
  });

  await test('live reload re-renders when the file changes', async () => {
    const page = await openPage(fileUrl('sample.md'));
    await page.waitForSelector('.markdown-body h1', { timeout: 10000 });
    const path = join(workDir, 'sample.md');
    writeFileSync(path, readFileSync(path, 'utf8').replace('# Sample doc', '# Edited live'));
    await page.waitForFunction(() => document.querySelector('.markdown-body h1')?.textContent === 'Edited live',
      null, { timeout: 8000 });
    await page.close();
  });

  await test('does not take over HTML pages whose URL ends in .md', async () => {
    const server = createServer((req, res) => {
      if (req.url === '/page.md') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end('<html><body><h1 id="real">Real HTML page</h1></body></html>');
      } else if (req.url === '/sample.md' || req.url.startsWith('/sample.md?')) {
        res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
        res.end(readFileSync(join(workDir, 'sample.md')));
      } else {
        res.writeHead(404).end();
      }
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      const html = await openPage(`${base}/page.md`);
      await html.waitForSelector('#real', { timeout: 10000 });
      await html.waitForTimeout(300);
      assert.equal(await html.$('#mdp-toolbar'), null, 'HTML page must be left alone');
      await html.close();

      const remote = await openPage(`${base}/sample.md`);
      await remote.waitForSelector('.markdown-body table', { timeout: 10000 });
      assert.equal(await remote.textContent('#mdp-title'), 'sample.md');
      await remote.close();

      // Raw GitHub links carry a query string (e.g. ?token=…). The match pattern
      // ignores it, so the content script must still run for .md paths.
      const tokenized = await openPage(`${base}/sample.md?token=not-a-real-token`);
      await tokenized.waitForSelector('.markdown-body table', { timeout: 10000 });
      assert.equal(await tokenized.textContent('#mdp-title'), 'sample.md');
      await tokenized.close();
    } finally {
      server.close();
    }
  });
} finally {
  await ctx.close();
}

if (failures) {
  console.log(`\n${failures} test(s) failed`);
  process.exit(1);
}
console.log('\nall e2e tests passed');
