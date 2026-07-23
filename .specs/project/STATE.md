# Project State

## Decisions

| Date | Decision | Reason |
|------|----------|--------|
| 2026-07-22 | Explicit `--port` fails hard when busy (no fallback) | User pinned that port; silent fallback would surprise |
| 2026-07-22 | Short flag `-p` alongside `--port` | Common CLI convention |
| 2026-06-21 | Use `axum 0.6.x` not 0.7.x | MSRV: current Rust is 1.67.1; axum 0.7 requires 1.75+ |
| 2026-06-21 | Use `comrak` over `pulldown-cmark` | comrak has native GFM extensions (tables, task lists, autolinks, strikethrough) matching GitHub's cmark-gfm |
| 2026-06-21 | Server-side syntax highlighting (syntect) | No client-side JS required; keeps the binary self-contained |
| 2026-06-21 | Embed GitHub Primer CSS as string literal | Zero external deps at runtime; no npm or CDN |
| 2026-06-21 | Directory navigation scope (v1) | User confirmed: wants all .md files in a directory with sidebar, not just single file |

## Blockers

_None_

## Lessons Learned

_None yet_

## Deferred Ideas

- Mermaid diagram rendering (would need a JS runtime or WASM)
- Search across files (full-text index with tantivy?)
- Line number click-to-highlight / jump-to-line (user confirmed out of scope for now)
- Line number click-to-highlight / jump-to-line (out of scope)
- `MDPREVIEW_PORT` env var / config-file default port (out of custom-port v1)
- Bind host `0.0.0.0` / LAN access (separate from custom-port)

## Preferences

_None recorded_

## Active Feature

- **custom-port** — Done 2026-07-22 (`.specs/features/custom-port/spec.md`)
  - `--port`/`-p` binds exact port; busy → hard fail; default 3000–3009 unchanged
