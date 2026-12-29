# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-28

### Added

- Browser extension (Chrome, Manifest V3) that renders `.md` files opened in the browser — local (`file://`) or remote (`http(s)://`) — with the same renderer, styling, toolbar, line numbers, copy buttons, Mermaid and live reload as `mdpreview`. The renderer is the CLI's own Rust code compiled to WebAssembly. See `extension/README.md`.
- The viewer CSS now lives in `assets/viewer.css`, shared by the CLI server and the extension.
- Firefox build of the browser extension (`extension/dist/firefox`). Remote `.md` files over `http(s)://` render. Local `file://` files need "Allow access to file URLs" turned on by hand; that path is not verified yet.
- Browser extension renders `.md` URLs that carry a query string, such as raw GitHub links with `?token=…`.

## [1.0.1] - 2026-07-26

### Added

- Relative images in markdown (e.g. `![demo](assets/demo.gif)`) are now served and rendered correctly inside the previewer
- Custom port via `--port` / `-p` — pin an exact listen port; fails clearly if that port is busy (default auto-select 3000–3009 unchanged)
- Line numbers on all fenced code blocks and source file views, with a sidebar toggle to show/hide them (preference saved across sessions)

## [1.0.0] - 2026-06-21

### Added

- Mermaid diagram rendering — fenced code blocks tagged `mermaid` are rendered as interactive diagrams via Mermaid.js; diagrams update on live reload and respect the active light/dark theme
- Language label on code blocks — the language name is displayed at the top-left of each fenced code block (e.g. `rust`, `bash`, `json`); blocks without a language tag show no label
- URL-based navigation — the active file is reflected in the browser URL as `?path=docs/api.md`; pressing F5 or sharing the URL restores the exact file you were viewing; browser back/forward buttons navigate file history

### Fixed

- Relative links in rendered markdown (e.g. `[doc](docs/file.md)`) now open the target file inside the previewer instead of causing a full browser navigation
- Navigating to a file inside a directory via an inline link now expands that directory in the sidebar
- Mermaid diagrams with blank lines (e.g. sequence diagrams) no longer break — switched container from `<div>` to `<pre>` so CommonMark does not end the HTML block at the first blank line

## [0.1.0] - 2026-06-21

### Added

- GitHub-flavored markdown rendering via `comrak` (tables, task lists, strikethrough, footnotes, autolinks)
- Server-side syntax highlighting for fenced code blocks using `syntect` with the InspiredGitHub theme
- WebSocket-based live reload — edits appear in the browser within ~1 second of saving
- File tree sidebar listing all `.md` files and directories; click any entry to navigate
- Non-markdown file support — source files are syntax-highlighted, images are displayed, binaries show size info
- Copy button on hover for all code blocks
- Light / dark theme toggle with preference saved across sessions
- Auto-open browser on server startup
- Automatic port selection — starts on 3000, falls back to 3001–3009 if the port is busy
- Single-file mode — `mdpreview README.md` previews a single file directly
- Zero-config operation — `mdpreview` with no arguments previews the current directory

[Unreleased]: https://github.com/RafaelAdao/markdown-preview-locally/compare/v1.0.1...HEAD
[1.0.1]: https://github.com/RafaelAdao/markdown-preview-locally/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/RafaelAdao/markdown-preview-locally/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/RafaelAdao/markdown-preview-locally/releases/tag/v0.1.0
