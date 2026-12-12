# Brief: code-tabs-copy-button

## Problem
A reader who has just found the right language implementation in the solution code tabs still has to
select it by hand — dragging across preformatted code that wraps on narrow screens, dropping
indentation, and on a phone fighting the selection handles — before it can be pasted into an editor.
The article already holds the exact stored source; there is no way to take it in one action.

## Current State
- LCB-3 shipped `src/components/CodeTabs.vue`: a presentational Vue 3 island rendering an ARIA
  `tablist` of languages (Go → Java → Python), one visible panel at a time, Shiki-highlighted
  source, keyboard support (Left/Right/Home/End), and theme-aware styling built with `color-mix()`
  over the theme's text/background tokens. It hydrates with `client:visible`.
- `src/components/post/CodeTabs.astro` resolves a problem's implementations at build time and passes
  the island `tabsJson` (a JSON string) plus `identifier`.
- `SolutionCodeTab` in `src/types/solution.ts` already carries both the raw `content` and the
  `highlightedHtml`, so the exact source is available in the component without reading the DOM.
- The component offers no copy, download, or "open in new tab" action; the `solution-code-tabs`
  spec explicitly excludes copy-to-clipboard (its Out of Scope).
- The repository has no test runner. Its gates are `pnpm lint` (ESLint, `astro check`,
  `tsc --noEmit`) and `pnpm build` (which needs `ASTRO_BASE_URL` supplied from an uncommitted
  `.env.local`).

## Desired Outcome
One copy control in the tab viewer that puts the active language's exact stored source on the
reader's clipboard, confirms the action transiently, and is usable by keyboard and screen reader in
every theme — without changing the tab contract, the island's data flow, or the surrounding article
typography.

## Approach
**Chosen: one copy control in the tab header row, outside the `tablist`, reading raw `content` from the already-present props.**

- The header becomes a row with the `role="tablist"` element and the copy control as siblings, so the
  tablist keeps only `tab` children (ARIA tabs pattern) while the control stays pinned to the header's
  trailing edge and wraps with the header at narrow widths.
- Copy uses `navigator.clipboard.writeText` when the API exists and the page is a secure context, and
  falls back to a temporary textarea plus `document.execCommand('copy')` when it does not or when the
  promise rejects.
- Feedback swaps the control's visible label to a short confirmation (and to a failure message when
  the copy cannot be performed) for about two seconds, mirrored into a `role="status"` live region;
  the pending reset is cleared when the reader switches tabs or the island unmounts.
- Styling reuses the same `color-mix()`-over-theme-token technique the tabs already use, so light and
  dark themes both get a legible control and a live theme switch repaints it without a reload.

Rejected alternatives:
- **One control per tab** — multiplies focus stops and only the active language is ever copied.
- **One control inside each panel** — duplicates the control per panel and overlays the code.
- **Reading the rendered DOM instead of props** — highlighted markup fragments text into token spans,
  so the copied text would not be byte-identical to the stored source; `content` already is.

## Scope
- **In**:
  - The copy control's markup, placement, and states in `src/components/CodeTabs.vue`.
  - The clipboard write path and its non-secure-context / rejected-write fallback.
  - Transient success and failure feedback, its timing, its reset on tab switch, and its accessible
    announcement.
  - Theme-aware styling of the control within the existing header.
  - Extracting the clipboard mechanics into a small helper module if that keeps the SFC readable
    (settled in design).
- **Out**:
  - Any change to `CodeTabsProps`, `SolutionCodeTab`, or the build-time resolver contract.
  - Copying a non-active language, copying every language at once, download, "open in new tab", line
    numbers, or line-range links.
  - New dependencies, including clipboard libraries and a test framework; the gates stay lint, build,
    and manual browser verification.
  - Article, scaffolding, content-collection, or solution-store changes.
  - Other components' behavior, including the theme selector and the header/footer.

## Boundary Candidates
- **Clipboard mechanism** — the single place that talks to the browser clipboard and owns the
  fallback decision.
- **Feedback state and announcement** — the timer, the label swap, the live-region text, and the
  resets on tab switch and unmount.
- **Control placement and styling** — the header row's action slot, focus ring, and theme tokens.

## Out of Boundary
- Tab switching, tab ordering, highlighting, and tab resolution (owned by `solution-code-tabs`).
- The solution store's layout and naming (owned by `solutions-source-files`).
- Prose typography rules for the article body (owned by `prose-purgecss-fix`); the tab viewer keeps
  its existing `.not-prose` isolation.

## Upstream / Downstream
- **Upstream**: the `CodeTabs.vue` island and its `tabsJson`/`identifier` props from LCB-3, which
  already carry each tab's raw source.
- **Downstream**: any later per-language action (download, open in new tab, line-range link) that
  should share the header row's action slot, and any future second consumer of the copy control.

## Existing Spec Touchpoints
- **Extends**: none.
- **Adjacent**: `solution-code-tabs` (LCB-3) — this feature adds a control to the component that spec
  owns while leaving its switching, highlighting, and resolution behavior untouched; that spec's
  Out of Scope entry for copy-to-clipboard is what this spec takes over.

## Constraints
- The island stays presentational and props-driven: no build-time work, filesystem access, or
  network call is added for the copy control.
- `navigator.clipboard` exists only in secure contexts, so a non-secure-context path must work (dev
  and preview over plain HTTP on a LAN address is a realistic case).
- The control must be reachable and operable by keyboard, must name its action, and must not rely on
  color alone to signal success or failure.
- Only existing theme tokens and CSS variables may be used; no light-theme-only hard-coded colors.
- `pnpm lint` and `pnpm build` must pass; the build requires `ASTRO_BASE_URL` from `.env.local`,
  which stays uncommitted.
- No new runtime or development dependency.
