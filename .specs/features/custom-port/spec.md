# Custom Port Specification

## Problem Statement

`mdpreview` always auto-selects a port in the 3000–3009 range. Users who need a
fixed URL (bookmarks, scripts, Docker port maps, or avoiding collisions with other
local tools) cannot pin a specific port.

## Goals

- [x] Allow `mdpreview --port <N>` / `-p <N>` to bind exactly that port
- [x] Preserve zero-config default: no flag → auto-select 3000–3009 as today
- [x] Fail clearly when an explicitly requested port is unavailable

## Out of Scope

| Feature | Reason |
|---------|--------|
| Environment variable (`MDPREVIEW_PORT`) | CLI flag is enough for v1 of this feature |
| Binding host (`0.0.0.0` / LAN access) | Separate concern; still binds `127.0.0.1` |
| Config file for default port | Zero-config product; flag per invocation |
| Changing the default auto-range | Keep 3000–3009 unchanged |

---

## User Stories

### P1: Pin port via CLI flag ⭐ MVP

**User Story**: As a developer, I want to run `mdpreview --port 8080` (or `-p 8080`)
so that the preview always opens at a known URL.

**Why P1**: This is the entire feature — without it there is nothing to ship.

**Acceptance Criteria**:

1. WHEN user runs `mdpreview --port 8080` THEN system SHALL bind to `127.0.0.1:8080` and print that URL
2. WHEN user runs `mdpreview -p 8080` THEN system SHALL behave identically to `--port 8080`
3. WHEN the specified port is free THEN system SHALL open the browser at `http://localhost:<port>`
4. WHEN the specified port is already in use THEN system SHALL exit with a non-zero status and print an error naming the port (no fallback)
5. WHEN user runs `mdpreview` without `--port`/`-p` THEN system SHALL keep auto-selecting the first free port in 3000–3009

**Independent Test**: Run `mdpreview -p 8765 .` → browser opens at `http://localhost:8765`; run a second instance with the same `-p` → clear error, process exits.

---

### P2: Reject invalid port values

**User Story**: As a developer, I want invalid port arguments rejected at parse time
so that I get a useful message instead of a bind failure.

**Why P2**: Small clap validation; improves UX but the happy path works without it
if we rely on OS bind errors. Still worth including in the same change.

**Acceptance Criteria**:

1. WHEN user passes a non-numeric port (e.g. `--port abc`) THEN system SHALL exit with clap's parse error (non-zero)
2. WHEN user passes port `0` THEN system SHALL reject it (port must be 1–65535) with a clear error

**Independent Test**: `mdpreview --port abc` and `mdpreview --port 0` both fail before any server starts.

---

## Edge Cases

- WHEN port is privileged (`1`–`1023`) and bind fails for permission THEN system SHALL exit with an error naming the port (same path as "in use")
- WHEN auto-select range 3000–3009 is exhausted (no `--port`) THEN system SHALL keep current behavior: error and exit
- WHEN `--port` is combined with a path argument THEN system SHALL accept both (`mdpreview -p 8080 ./docs`)

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| PORT-01 | P1: Bind exact port from `--port`/`-p` | Execute | Verified |
| PORT-02 | P1: Fail hard when requested port busy | Execute | Verified |
| PORT-03 | P1: Default auto-select 3000–3009 unchanged | Execute | Verified |
| PORT-04 | P2: Reject non-numeric / invalid port values | Execute | Verified |

**Coverage:** 4 total, 4 verified

---

## Success Criteria

- [x] `mdpreview -p 8080` serves at `http://localhost:8080`
- [x] Busy explicit port → clear error, no silent fallback
- [x] No-flag invocation still uses 3000–3009 auto-select
- [x] `--help` documents `--port` / `-p`
