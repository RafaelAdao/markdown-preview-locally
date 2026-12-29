#!/usr/bin/env node
// Builds unpacked extensions for Chrome and Firefox into extension/dist/.
//
//   1. compiles the Rust renderer (extension/wasm) to WebAssembly
//   2. downloads the pinned Mermaid bundle (cached in extension/.cache/)
//   3. assembles one folder per browser with sources, styles and manifest
//
// Requires: cargo with the wasm32-unknown-unknown target, and Node 18+.
// No npm dependencies.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..');
const dist = join(here, 'dist');
const cache = join(here, '.cache');

// Pinned, and at least two weeks old, so the bundled code is not brand new.
const MERMAID_VERSION = '11.17.2';

const version = readFileSync(join(repo, 'Cargo.toml'), 'utf8').match(/^version = "(.+)"/m)[1];

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (exit ${r.status})`);
}

async function fetchMermaid() {
  mkdirSync(cache, { recursive: true });
  const file = join(cache, `mermaid-${MERMAID_VERSION}.min.js`);
  if (!existsSync(file)) {
    const url = `https://cdn.jsdelivr.net/npm/mermaid@${MERMAID_VERSION}/dist/mermaid.min.js`;
    console.log(`fetching ${url}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`mermaid download failed: HTTP ${res.status}`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return file;
}

// Both browsers need 'wasm-unsafe-eval' to instantiate the renderer. Without it,
// Chrome's service worker and Firefox's event page refuse WebAssembly.instantiate.
const WASM_CSP = "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'";
const manifests = {
  chrome: {
    manifest_version: 3,
    background: { service_worker: 'background.js' },
    content_security_policy: { extension_pages: WASM_CSP },
  },
  firefox: {
    manifest_version: 3,
    background: { scripts: ['background.js'] },
    content_security_policy: { extension_pages: WASM_CSP },
    browser_specific_settings: {
      gecko: { id: 'mdpreview@localhost', strict_min_version: '128.0' },
    },
  },
};

function manifestFor(browser) {
  return {
    name: 'mdpreview',
    version,
    description: 'Renders Markdown files opened in the browser with GitHub styling, live reload and Mermaid diagrams.',
    ...manifests[browser],
    permissions: ['storage', 'scripting'],
    host_permissions: ['file:///*', 'http://*/*', 'https://*/*'],
    content_scripts: [
      {
        // Match patterns cannot see query strings (e.g. ?token=...), so match every
        // http(s) page and let content.js check the pathname ends in .md.
        matches: ['file:///*.md', 'http://*/*', 'https://*/*'],
        js: ['content.js'],
        css: ['styles/viewer.css', 'styles/content.css'],
        run_at: 'document_idle',
      },
    ],
  };
}

async function main() {
  run('cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown'], join(here, 'wasm'));
  const wasmFile = join(here, 'wasm', 'target', 'wasm32-unknown-unknown', 'release', 'mdpreview_wasm.wasm');
  const mermaidFile = await fetchMermaid();

  rmSync(dist, { recursive: true, force: true });

  for (const browser of Object.keys(manifests)) {
    const out = join(dist, browser);
    for (const sub of ['styles', 'vendor', 'wasm']) mkdirSync(join(out, sub), { recursive: true });

    copyFileSync(join(here, 'src', 'background.js'), join(out, 'background.js'));
    copyFileSync(join(here, 'src', 'content.js'), join(out, 'content.js'));
    copyFileSync(join(here, 'src', 'content.css'), join(out, 'styles', 'content.css'));
    copyFileSync(join(repo, 'assets', 'viewer.css'), join(out, 'styles', 'viewer.css'));
    copyFileSync(join(repo, 'assets', 'github-markdown.css'), join(out, 'styles', 'github-markdown.css'));
    copyFileSync(join(repo, 'assets', 'github-markdown-dark.css'), join(out, 'styles', 'github-markdown-dark.css'));
    copyFileSync(wasmFile, join(out, 'wasm', 'mdpreview.wasm'));
    copyFileSync(mermaidFile, join(out, 'vendor', 'mermaid.min.js'));

    writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifestFor(browser), null, 2) + '\n');
    console.log(`built ${browser}: ${out}`);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
