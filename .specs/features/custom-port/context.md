# Custom Port Context

**Gathered:** 2026-07-22
**Spec:** `.specs/features/custom-port/spec.md`
**Status:** Ready for design/execute

---

## Feature Boundary

CLI flag to pin the HTTP listen port. Does not change bind host, auto-range, or add config files.

---

## Decisions

| Area | Decision | Reason |
|------|----------|--------|
| Busy explicit port | Fail immediately with clear error | User asked for that port; silent fallback would surprise |
| Flag names | `--port` and short `-p` | Common CLI convention |
| No-flag default | Keep auto-select 3000–3009 | Preserve zero-config behavior |
| Env var / config | Out of scope | Flag per invocation is enough |

---

## Agent Discretion

- Exact error message wording
- Whether port type is `u16` with clap `value_parser` range `1..=65535` (recommended)
