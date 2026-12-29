# mdpreview browser extension

Opens `.md` files in the browser with the same look and behaviour as the
`mdpreview` CLI: GitHub styling, syntax highlighting with line numbers, copy
buttons, Mermaid diagrams, light/dark theme, and live reload.

The rendering is not a reimplementation. `wasm/` compiles the CLI's own
`src/renderer.rs` to WebAssembly, so the extension and the CLI produce
byte-identical HTML for the same input.

## Status

| Browser | Status |
|---|---|
| Chrome (MV3) | Working. Covered by the end-to-end test below. |
| Firefox (MV3) | Working for `http(s)://` `.md` files. Local `file://` files need a manual step and are not verified. See [Firefox](#firefox). |

## Evidence

Chrome, rendering `test/fixtures/sample.md` (table, task list, highlighted code
with line numbers, Mermaid diagram, relative image, and an XSS payload that is
stripped):

| Light | Dark |
|---|---|
| ![Chrome light](docs/screenshots/chrome-light.png) | ![Chrome dark](docs/screenshots/chrome-dark.png) |

Test results at this commit:

| Suite | Command | Result |
|---|---|---|
| Rust (CLI) | `cargo test` | 22 + 1 passed |
| WASM renderer | `node --test test/render.test.mjs` | 5 passed |
| Chrome end-to-end | `node test/e2e-chrome.mjs` | 9 passed |
| Firefox end-to-end (http) | `node test/e2e-firefox.mjs` | 1 passed |

Renderer parity: for `README.md`, `code-examples.md` and `docs/api.md` of
`test-docs/`, the WASM output matches the CLI server's `/render` output byte for
byte.

## Install (Chrome)

```sh
cd extension
node build.mjs            # needs cargo + the wasm32-unknown-unknown target
```

1. Open `chrome://extensions`, turn on **Developer mode**.
2. **Load unpacked** → select `extension/dist/chrome`.
3. For local files, open the extension's **Details** and turn on
   **Allow access to file URLs**. Chrome does not inject into `file://` pages
   without it.

Open any `.md` file (`file:///…/README.md`, or a remote one such as
`https://…/README.md`) and it renders.

Prerequisites: `rustup target add wasm32-unknown-unknown`, and Node 18+. The
build has no npm dependencies. It downloads Mermaid once, pinned to
`MERMAID_VERSION` in `build.mjs`, and caches it in `.cache/`.

## What it does

- Takes over a document only when its path ends in `.md` and the browser shows it
  as plain text. Query strings are ignored, so raw links such as
  `raw.githubusercontent.com/…/README.md?token=…` work. A remote HTML page whose
  path ends in `.md` (for example GitHub's file view) is left alone.
- The first render in a fresh browser session is slower, because the WebAssembly
  renderer (about 2.5 MB) is compiled on first use.
- Toolbar with a line-number toggle and a theme toggle. Both preferences are saved
  in `chrome.storage.local`, shared across sites.
- Relative links and images resolve against the real file URL. Clicking a link to
  another `.md` file loads it the same way.
- Raw HTML in the document is sanitised before it reaches the page: scripts,
  `on*` handlers, `javascript:` URLs and `<style>` are removed. The CLI does not
  do this because it only serves the user's own files, but the extension can open
  files from any site.
- Mermaid is only loaded into the page when the document contains a diagram.
- Live reload polls the file: every second for `file://`, every 10 seconds for
  `http(s)://`. It pauses while the tab is in the background.

## Differences from the CLI

- **No sidebar.** A browser can open one file at a time and cannot list its
  directory, so the file tree is not available.
- **No directory-wide live reload.** Only the open file is watched.
- Live reload on remote files depends on the server answering the same request
  again. Files behind a login may not update.

## Tests

```sh
node --test test/render.test.mjs      # wasm renderer: output and ABI
```

End-to-end (Chromium via Playwright, not a repo dependency). Playwright needs
Node 20+.

```sh
npm i playwright && npx playwright install chromium   # anywhere on the machine
PLAYWRIGHT_MODULE=/path/to/node_modules/playwright/index.mjs \
  node test/e2e-chrome.mjs
```

The e2e test loads `dist/chrome` into a real Chromium, enables file access the
same way the settings toggle does, and checks rendering, sanitisation, theme and
line-number persistence, relative links, images, live reload, and that HTML
pages ending in `.md` are left alone.

## Layout

```
src/background.js   WASM renderer, asset loading, file re-read, Mermaid injection
src/content.js      page shell, toolbar, sanitiser, copy buttons, live reload
src/content.css     page layout (theme tokens and code styles: ../assets/viewer.css)
wasm/               Rust crate: #[path] includes ../../src/renderer.rs, C-ABI exports
build.mjs           builds dist/chrome and dist/firefox
test/               render.test.mjs (node), e2e-chrome.mjs (Playwright), fixtures/
```

## Firefox

Build: `node build.mjs` also writes `dist/firefox` (Manifest V3, `background.scripts`).
Install as a temporary add-on: `about:debugging` → **This Firefox** → **Load Temporary Add-on…** → `dist/firefox/manifest.json`.
Temporary add-ons are removed when Firefox restarts.

| Case | Status |
|---|---|
| `http(s)://…/README.md`, including URLs with a query string | Works (`test/e2e-firefox.mjs`) |
| `file:///…/README.md` | Not verified. See below. |

**Local files.** Firefox only injects into `file://` pages once "Allow access
to file URLs" is turned on for the extension (`about:addons` → the extension →
Permissions). Firefox reports local `.md` files as `text/markdown`, which the
content script accepts. In automated tests, granting the origin
`file:///*` through `ExtensionPermissions` did not turn the toggle on: the
policy's `fileSchemeAllowed` stayed `false`. Whether the toggle itself works
was not confirmed, so check it by hand: enable the toggle, reload the file, and
look for the toolbar.

**Two Firefox specifics found while testing.**

- The manifest needs `content_security_policy: { extension_pages: "…'wasm-unsafe-eval'…" }`.
  Without it Firefox refuses `WebAssembly.instantiate`, and the page falls back to
  showing the raw source with the message "call to WebAssembly.instantiate() blocked by CSP".
  The string form of the key is rejected, so the object form is required.
- Firefox allows only one WebDriver BiDi session at a time, so `test/e2e-firefox.mjs`
  starts its own browser.

**Running the Firefox test:**

```sh
FIREFOX_BIN=/path/to/firefox node test/e2e-firefox.mjs
```

**Open items:**

1. Confirm the "Allow access to file URLs" toggle works by hand, or find the setting
   the toggle writes so the test can cover `file://`.
2. Run the rest of the Chrome e2e checks (theme, line numbers, relative links,
   live reload, sanitisation) on Firefox.
3. Replace the placeholder `browser_specific_settings.gecko.id`
   (`mdpreview@localhost`) before publishing on AMO.
