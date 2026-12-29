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
| Firefox (MV3) | **TODO.** A build is produced, but the extension does not take over `.md` documents yet. See [Firefox](#firefox-todo). |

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

## Firefox (TODO)

Firefox is not finished. What was tested, with Firefox 161:

- The extension installs as a temporary add-on over WebDriver BiDi
  (`webExtension.install`).
- Opening a `.md` over `http://` does not run the content script. Firefox
  shows its own JSON-style view instead, so the document is not taken over.
- Opening a `file://` `.md` does not run it either. The "allow file access" permission
  was not granted in that run. The grant attempt (`ExtensionPermissions.add`
  over Marionette, origin `file:///*`) ran into an error, so the result is
  unconfirmed.

Open items:

1. Confirm which content type Firefox assigns to `.md` (`text/markdown` vs
   `text/plain`) and whether it displays or downloads it. The content script
   only runs on plain-text documents.
2. Get the file-access grant working for tests (Marionette, or a profile
   preference).
3. Run the same behaviour checks as the Chrome e2e suite.
4. Replace the placeholder `browser_specific_settings.gecko.id`
   (`mdpreview@localhost`) before publishing on AMO.
