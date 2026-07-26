# Line Numbers Specification

## Problem Statement

Code blocks in the markdown preview show highlighted syntax but no line numbers. When reading
longer code samples or referencing specific lines during review, users have no positional
reference without counting manually.

## Goals

- [ ] Show line numbers in all fenced code blocks inside markdown files
- [ ] Show line numbers when viewing source files directly (non-.md files)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Toggle to hide/show line numbers | User confirmed: always-on preferred; simpler implementation |
| CLI flag `--line-numbers` | User confirmed: always-on |
| Line-number-aware copy (copy range) | Separate feature; line numbers excluded from clipboard via CSS |
| Jump-to-line by clicking number | V3+ idea; out of scope for this feature |

---

## User Stories

### P1: Line numbers in markdown code fences ⭐ MVP

**User Story**: As a developer previewing markdown docs, I want code blocks to show line numbers
so that I can reference specific lines without manually counting.

**Why P1**: Core of the request. Most markdown docs contain code samples.

**Acceptance Criteria**:

1. WHEN a fenced code block is rendered THEN system SHALL display a line number at the start of each line
2. WHEN a line number is present THEN system SHALL style it with muted color matching the active theme
3. WHEN user selects and copies code THEN system SHALL exclude line numbers from clipboard content (`user-select: none`)
4. WHEN the code block has a language label THEN system SHALL keep it visible alongside line numbers

**Independent Test**: Open any markdown file with a fenced code block and verify line numbers appear.

---

### P2: Line numbers in source file view

**User Story**: As a developer browsing source files through the preview, I want line numbers
in the source view so that the experience is consistent with the markdown view.

**Why P2**: Consistency. Source file view (`highlight_code`) is already line-by-line; numbering is trivial.

**Acceptance Criteria**:

1. WHEN a non-.md file is opened THEN system SHALL display a line number at the start of each line
2. WHEN line numbers appear in source view THEN system SHALL style them consistently with code fence line numbers

**Independent Test**: Open a `.rs` or `.toml` file and verify line numbers appear.

---

## Edge Cases

- WHEN a code block has a single line THEN system SHALL show `1` as the only line number
- WHEN a code block has 100+ lines THEN system SHALL right-align numbers consistently
- WHEN a code block has no language tag THEN system SHALL still show line numbers
- WHEN user switches theme THEN line numbers SHALL adapt to the new theme's muted color

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
|----------------|-------|-------|--------|
| LN-01 | P1: markdown code fences | Execute | Verified |
| LN-02 | P1: muted color, theme-aware | Execute | Verified |
| LN-03 | P1: excluded from clipboard | Execute | Verified |
| LN-04 | P1: language label still visible | Execute | Verified |
| LN-05 | P2: source file view | Execute | Verified |
| LN-06 | P2: consistent styling | Execute | Verified |

---

## Implementation Notes (inline design)

**HTML structure** — wrap each line in `<span class="code-line">`:
```html
<code class="language-rust">
<span class="code-line">…highlighted line 1…</span>
<span class="code-line">…highlighted line 2…</span>
</code>
```

**Line number rendering** — CSS counter on `::before` pseudo-element:
- No line number in the DOM; CSS `counter()` generates it
- `user-select: none` ensures copy skips it

**Where to change in `renderer.rs`:**
- `LanguageLabelAdapter::write_highlighted` — do own syntect line-by-line highlighting (reuse `ss()`/`ts()`) and wrap each line in `<span class="code-line">`
- `highlight_code` — same wrapping for source file view

**Where to change in `assets.rs`:**
- Add `.code-line` / `.code-line::before` CSS rules after the existing `.code-block` block

## Success Criteria

- [ ] Fenced code blocks in markdown show line numbers
- [ ] Source file view shows line numbers
- [ ] Line numbers are excluded from copy
- [ ] Styling is consistent with the muted color tokens (`--color-text-muted`)
- [ ] All existing tests still pass
