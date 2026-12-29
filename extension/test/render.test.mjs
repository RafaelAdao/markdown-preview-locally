// Unit test for the WebAssembly renderer used by the extension.
// Run: node --test extension/test/render.test.mjs   (after node build.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const wasmPath = join(here, '..', 'dist', 'chrome', 'wasm', 'mdpreview.wasm');
const { exports: ex } = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(wasmPath)), {});

// Same ABI the background script uses.
function render(markdown, dark = false) {
  const input = new TextEncoder().encode(markdown);
  const inPtr = ex.md_alloc(input.length);
  new Uint8Array(ex.memory.buffer, inPtr, input.length).set(input);
  const packed = ex.md_render(inPtr, input.length, dark ? 1 : 0);
  const outPtr = Number(packed >> 32n);
  const outLen = Number(packed & 0xffffffffn);
  const html = new TextDecoder().decode(new Uint8Array(ex.memory.buffer, outPtr, outLen));
  ex.md_free(outPtr, outLen);
  ex.md_free(inPtr, input.length);
  return html;
}

test('renders GFM tables and task lists', () => {
  const html = render('| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done');
  assert.match(html, /<table>/);
  assert.match(html, /type="checkbox"/);
});

test('highlights code line by line for line numbers', () => {
  const html = render('```rust\nfn a() {}\nfn b() {}\n```');
  assert.equal((html.match(/class="code-line"/g) || []).length, 2);
  assert.match(html, /code-lang-label/);
});

test('turns mermaid fences into <pre class="mermaid">', () => {
  assert.match(render('```mermaid\ngraph TD\nA-->B\n```'), /<pre class="mermaid">/);
});

test('theme changes the highlighting colours', () => {
  const light = render('```rust\nfn a() {}\n```', false);
  const dark = render('```rust\nfn a() {}\n```', true);
  assert.notEqual(light, dark);
});

test('empty input and repeated calls work', () => {
  assert.equal(render(''), '');
  assert.match(render('# one'), /<h1>one<\/h1>/);
  assert.match(render('# two'), /<h1>two<\/h1>/);
});
