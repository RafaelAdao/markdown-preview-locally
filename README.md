# mdpreview

A local markdown previewer that renders files exactly like GitHub — served in your browser with live reload.

![mdpreview demo](assets/demo.gif)

See [CHANGELOG.md](CHANGELOG.md) for release history · [ROADMAP](.specs/project/ROADMAP.md) for what's planned.

## Features

- **GitHub-flavored markdown** — tables, task lists, strikethrough, footnotes, autolinks
- **Syntax highlighting** — code fences highlighted server-side via syntect
- **Live reload** — edits in your editor appear instantly in the browser via WebSocket
- **File tree sidebar** — browse all files and directories; click any file to view it
- **Non-markdown files** — source code is syntax-highlighted, images are displayed, binaries show size info
- **Copy button** — hover over any code block to copy its contents to clipboard
- **Light / dark theme** — toggle with the moon/sun button; preference is saved across sessions
- **Auto-open** — browser opens automatically on startup

## Browser extension

`extension/` has a Chrome and Firefox extension that renders `.md` files opened in the browser with this same renderer (compiled to WebAssembly). Remote `.md` files work in both; local files need "Allow access to file URLs" turned on. See [extension/README.md](extension/README.md).

![Browser extension rendering a .md file](extension/docs/screenshots/chrome-light.png)

## Install

Requires [Rust](https://www.rust-lang.org/tools/install) (1.70+).

```sh
git clone <this-repo>
cd markdown-preview-locally
cargo install --path .
```

## Install with an AI assistant

Copy one of the prompts below into an AI coding assistant (Claude Code, Cursor, etc.) running on the machine where you want to install. The assistant runs the steps and reports what it did.

### Only the CLI (`mdpreview`)

```text
Install the mdpreview CLI on this machine from https://github.com/RafaelAdao/markdown-preview-locally.

1. Check that `cargo` (Rust 1.70+) and `git` are available. If not, stop and tell me how to install them; do not install toolchains without asking.
2. Clone the repository into a temporary directory, not into my current project.
3. Run `cargo install --path .` from that clone.
4. Check it works: `mdpreview --help`, then `cargo test` in the clone.
5. Do not commit, push, or change any files in my projects. Report the installed binary path and the test result.
```

### Only the browser extension

```text
Build the mdpreview browser extension (Chrome, and Firefox as a temporary add-on) from https://github.com/RafaelAdao/markdown-preview-locally.

1. Check that `cargo` and `node` (18+) are available, and that the `wasm32-unknown-unknown` Rust target is installed (`rustup target add wasm32-unknown-unknown` if missing). If something is missing, stop and tell me; do not install without asking.
2. Clone the repository into a temporary directory.
3. In `extension/`, run `node build.mjs`. This builds `extension/dist/chrome` and `extension/dist/firefox`. It downloads Mermaid once from cdn.jsdelivr.net.
4. Run `node --test test/render.test.mjs` in `extension/`. It must pass.
5. Tell me how to load it:
   - Chrome: `chrome://extensions` → Developer mode → Load unpacked → `extension/dist/chrome`. For local `.md` files, also turn on "Allow access to file URLs" in the extension's details.
   - Firefox: `about:debugging` → This Firefox → Load Temporary Add-on → `extension/dist/firefox/manifest.json`. Remote `.md` files work; local files are not verified there.
6. Do not commit, push, or change any files in my projects. Report the build output paths and the test result.
```

### Both (CLI and extension)

```text
Install the mdpreview CLI and build the browser extension from https://github.com/RafaelAdao/markdown-preview-locally.

Do the steps of both "Only the CLI" and "Only the browser extension" above, in one clone in a temporary directory. Do not commit, push, or change any files in my projects. Report: the installed `mdpreview` path, the extension build paths, and the results of `cargo test` and `node --test test/render.test.mjs`.
```

## Usage

```sh
# Preview the current directory
mdpreview

# Preview a specific directory
mdpreview path/to/project

# Preview a single file
mdpreview README.md

# Use a specific port
mdpreview --port 8080
mdpreview -p 8080 path/to/project
```

By default the server starts on port 3000 (falls back to 3001–3009 if busy). With `--port` / `-p`, it binds that exact port and exits with an error if the port is unavailable. The browser opens automatically on startup.

## Keyboard / UI

| Action | How |
|---|---|
| Browse files | Click any entry in the left sidebar |
| Toggle theme | Moon / sun button at the top of the sidebar |
| Copy code | Hover over a code block → click **Copy** |
| Collapse directory | Click the directory label |
| Stop server | `Ctrl+C` |

## Stack

| Crate | Role |
|---|---|
| `axum 0.8` | HTTP server + WebSocket |
| `comrak 0.39` | GitHub Flavored Markdown parser |
| `syntect 5` | Server-side syntax highlighting |
| `notify 7` | File system watcher |
| `clap 4` | CLI argument parsing |
| `tokio 1` | Async runtime |

## Development

```sh
cargo run              # dev build, auto-reloads on file changes
cargo test             # run unit tests
cargo build --release  # optimised binary → target/release/mdpreview
```
