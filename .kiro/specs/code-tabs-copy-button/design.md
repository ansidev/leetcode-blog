# Design Document

## Overview

The design adds one copy control to the existing solution code-tab island. `CodeTabs.vue` gains a
header row that holds the `tablist` and a trailing copy button, a three-state feedback machine
(`idle` → `copied` | `failed` → `idle`), a visually hidden status region for announcements, and the
styles that make the control follow the same `color-mix()` recipe as the tabs. A new
`src/utils/clipboard.ts` module owns every browser clipboard interaction: it tries the modern
asynchronous write, falls back to a temporary textarea when the modern path is missing or rejects,
restores focus and scroll, and reports an honest outcome. No data contract, resolver, or authoring
entry point changes.

## Goals / Non-Goals

- **Goals**: one action copies the presented language's exact source; the copy still works when the
  modern clipboard facility is unavailable; the outcome is visible for about two seconds and announced
  to assistive technology; the control belongs to the viewer in every theme; the repository's gates
  keep passing with no new dependency.
- **Non-Goals**: copying more than the presented language, per-tab controls, download or open-in-tab
  actions, remembered or shared clipboard history, automated browser tests, or any change to how the
  viewer resolves, orders, or highlights implementations.

## Boundary Commitments

- **Owns**: the copy action and its outcome feedback inside the tab viewer; the clipboard
  write-and-fallback mechanism; the control's placement, markup, accessible naming, focus behavior,
  and theme-aware styling.
- **Does not own**: the tab viewer's data contract, tab switching behavior, highlighting, resolution,
  empty-state rendering, hydration strategy, or the article's prose typography.
- **Shared seam to watch**: `CodeTabs.vue` is a single file touched by two concerns (tab rendering and
  the copy action). The seam is drawn inside the file — interaction state and markup for copying stay
  in `script setup`/template, while browser clipboard mechanics never appear there — and must be
  respected by implementation and review.

## Out of Boundary

- `src/components/post/CodeTabs.astro`, `src/utils/solutions.ts`, and `src/types/solution.ts` are not
  modified.
- The `tabsJson`/`identifier` prop shape is unchanged; the island keeps hydrating with
  `client:visible` and keeps rendering nothing when there are no tabs.
- Tab keyboard behaviour (same keys, same focus move), roving tabindex, panel markup, and Shiki
  output are unchanged in effect, but `handleKeydown` now delegates its language change to
  `selectTab` instead of assigning `selectedIndex` directly. `selectTab` becomes the only writer of
  `selectedIndex` and therefore the single place feedback is cleared, so both click and keyboard
  switching honour the same reset.
- Article typography, other components, post content, the solution store, and build tooling are out of
  scope.

## Allowed Dependencies

| Dependency | Direction | Criticality | Use |
| ---------- | --------- | ----------- | --- |
| `vue@^3.5.47` (`ref`, `computed`, `onBeforeUnmount`, `nextTick`) | inbound (existing) | P0 | Component state and lifecycle |
| Browser Clipboard API (`navigator.clipboard.writeText`) | outbound (external) | P0 | Primary copy path |
| `document.execCommand('copy')` with a temporary textarea | outbound (external, deprecated) | P1 | Fallback copy path |
| Theme CSS variables (`--color-style-primary-text`, `--color-site-bg`, `--color-primary`, `--c-leetcode-easy`, `--c-leetcode-hard`) | inbound (existing) | P1 | Theme-aware styling and non-text status accent (glyph and border only; never label text) |
| `@iconify-json/bi` glyph bodies (`clipboard`, `clipboard-check`, `clipboard-x`) | build-time, copied into the template | P2 | Consistent iconography without a runtime import |

Not allowed: any new package (including clipboard and icon libraries), the solution resolver, Node
`fs`, network requests, `localStorage`, or importing the whole icon set into the island bundle.

## Revalidation Triggers

- `CodeTabsProps` or `SolutionCodeTab` changes shape (for example `tabsJson` replaced by real object
  props, or `content` renamed or dropped).
- The tab viewer's markup or ARIA model changes (tablist replaced, panels restructured, roving
  tabindex removed), because the control's focus order and labeling depend on it.
- A theme token used here is renamed or removed, or the site adopts a different theming mechanism.
- The repository gains a test runner or changes its quality gates.
- The supported-browser baseline changes such that the modern clipboard facility may be assumed
  everywhere (making the fallback dead weight) or `document.execCommand` is dropped.

## Architecture

### Existing Architecture Analysis

The viewer is a client-hydrated Vue island (`client:visible`) whose only input is a serialized tab
array produced at build time by `resolveSolutionTabs`. It is presentational: no I/O, no persistence,
no network. Styling is scoped CSS inside the SFC plus `color-mix()` over theme tokens, isolated from
prose with `.not-prose`. The copy feature keeps that profile: it adds browser-local behaviour only,
and the one new module is a pure browser adapter with no imports of its own.

### Architecture Pattern & Boundary Map

Pattern: **presentational component + narrow browser adapter**. The SFC owns interaction and
presentation; the adapter owns the unreliable platform API. Dependency direction:
`CodeTabs.vue` → `clipboard.ts` → browser APIs. Nothing imports upward.

```mermaid
graph TB
    AstroEntry[CodeTabs.astro] -->|tabsJson and identifier| Island[CodeTabs.vue]
    Island -->|selected tab content| Writer[clipboard ts]
    Writer -->|writeText| Modern[Clipboard API]
    Writer -->|temporary textarea| Legacy[execCommand copy]
    Writer -->|copied or failed| Island
    Island -->|label and status text| Reader[Reader UI]
```

### Technology Stack

- **Frontend**: Astro 6.4.8 static build, Vue 3.5 island, TypeScript 6 strict (SFC not type-checked
  in this repo — unchanged accepted constraint), Tailwind v4 utilities plus scoped SFC CSS.
- **Browser platform**: Clipboard API (secure contexts) with `execCommand` fallback; `role="status"`
  live region.
- **No new dependencies**: nothing added to `package.json`; glyph data is copied from the already
  installed icon set at authoring time.

## Components and Interfaces

| Component | Domain | Intent | Requirements | Dependencies |
| --------- | ------ | ------ | ------------ | ------------ |
| Copy control (inside `CodeTabs.vue`) | Viewer interaction | Place, label, drive, and style the copy action and its feedback | 1.1–1.6, 3.1–3.5, 4.1–4.6, 5.1–5.5 | Clipboard writer, theme tokens, icon glyphs |
| Clipboard writer (`src/utils/clipboard.ts`) | Browser adapter | Perform a copy by the best available route and report the truth | 1.2, 1.4, 2.1–2.4 | Clipboard API, `execCommand` |
| Feedback state machine (inside `CodeTabs.vue`) | Viewer interaction | Own the transient outcome state and its single reset timer | 3.1–3.5, 4.4–4.5 | Copy control markup, status region |

### Clipboard writer

- **Responsibility**: put a string on the clipboard by the best route available and report whether it
  actually happened, without disturbing the page.
- **Interface**:

  ```ts
  export type CopyOutcome = 'copied' | 'failed'

  export async function copyTextToClipboard(text: string): Promise<CopyOutcome>
  ```

  - **Pre**: `text` is the exact source to copy (the active tab's `content`).
  - **Post**: resolves `'copied'` only if a copy route reported success; resolves `'failed'` for every
    other case (both routes unavailable, rejected, or returning false). Never rejects/throws.
  - **Invariants**: the element that had focus before the call has it afterwards; scroll position is
    unchanged; no element added by the call survives it; no network, storage, or logging of the
    copied text.
  - **Route order**: modern async write when `navigator.clipboard.writeText` is a function → on
    rejection, continue to the fallback; otherwise the temporary-textarea `execCommand('copy')` route.
- **Location**: `src/utils/clipboard.ts` (new).

### Copy control

- **Responsibility**: one button in the viewer's header that copies the presented implementation and
  shows the transient outcome.
- **Interface** (component-internal, no exported API):
  - Reads `tabs[selectedIndex].content` at activation time — never a cached copy, so a tab switch is
    always honoured.
  - `aria-label` names action and language: `` `Copy ${activeTab.label} implementation to clipboard` ``
    — stable for the active language, unaffected by feedback state.
  - Visible label by state: `Copy` (idle), `Copied` (copied), `Copy failed` (failed).
  - Glyph by state: `clipboard`, `clipboard-check`, `clipboard-x` bodies inlined, `aria-hidden="true"`.
  - `type="button"`; no `tabindex` override, so it follows the tablist in DOM/focus order.
  - Inline size reserved for the longest label, carried by the trailing slot that holds the control so the
    header does not reflow on the idle -> copied transition. The control fills the slot
    (`inline-size: 100%`) rather than hugging its label, and the slot reservation is sized to the
    `Copied` state (7.25em = 101.5 px at the control's 14 px font; `Copied` + icon need 98.41 px), so
    the border box is constant across idle and copied — the transition the owner reported with
    VoiceOver, whose cursor rectangle was left drawn around the pre-activation box when the button
    was sized to its own label (`Copy` 81.6 px -> `Copied` 98.4 px). `Copy failed` (140.41 px) is
    wider than the reservation and grows into the header for its 2 s; its automatic minimum size
    keeps the label unclipped at desktop and 320 px widths alike.
- **Location**: `src/components/CodeTabs.vue` (modified) — header element, template button, styles.

### Feedback state machine

- **Responsibility**: own `CopyStatus` and the single pending reset, expose the announcement text, and
  guarantee no stale feedback survives a tab switch or unmount.
- **Interface**:
  - `type CopyStatus = 'idle' | 'copied' | 'failed'`
  - `COPY_FEEDBACK_MS = 2000`
  - `handleCopy(): Promise<void>` — clears any pending reset, copies the active tab, sets the state
    from the outcome, starts a new reset.
  - `clearFeedback(): void` — cancels the pending reset and returns to `idle`; called from
    `selectTab`, from the start of `handleCopy`, and from `onBeforeUnmount`.
  - `announcement: string` — `''` when idle, `Copied Go implementation` / `Could not copy Go
    implementation` on outcome, rendered into a visually hidden `role="status"` `aria-live="polite"`
    `aria-atomic="true"` region placed after the header.
  - `selectTab(index): void` — the only writer of `selectedIndex`; clears feedback first. Called by
    the tab click handler and by `handleKeydown`, which no longer assigns `selectedIndex` itself.
  - **Disposed guard**: `handleCopy` awaits the writer, so a copy can still be in flight when the
    island unmounts. A `disposed` flag set by `onBeforeUnmount` is checked after the await, and the
    continuation returns without setting `CopyStatus` or starting a timer once it is set. This keeps
    the "no stale feedback after unmount" guarantee true for in-flight copies, not only for a timer
    that was already pending.
  - **Superseded-activation guard**: `handleCopy` also records `selectedIndex` at activation and
    compares it after the await. A tab switch during the in-flight window means the outcome belongs
    to a language that is no longer presented, so the continuation returns without setting
    `CopyStatus` or starting a timer. Without it the resolved outcome would resurrect a notice that
    `selectTab` had already cleared, and — because the announcement text is derived from `activeTab`
    — it would name the newly presented language while the previously presented one was copied.
- **Location**: `src/components/CodeTabs.vue` (modified) — `script setup`.

## Data Models

No persistent or shared data shapes are introduced. The only new shapes are local UI state:

| Shape | Values | Lifetime |
| ----- | ------ | -------- |
| `CopyStatus` | `idle`, `copied`, `failed` | Component instance; reset by timer, tab switch, or unmount |
| `CopyOutcome` | `copied`, `failed` | Return value of one writer call |

`CodeTabsProps` and `SolutionCodeTab` are consumed unchanged.

## System Flows

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> copied: activate and writer reports copied
    idle --> failed: activate and writer reports failed
    copied --> copied: activate again restarts the period
    failed --> failed: activate again restarts the period
    copied --> idle: two seconds elapse or tab switch
    failed --> idle: two seconds elapse or tab switch
    copied --> [*]: unmount clears the timer
    failed --> [*]: unmount clears the timer
```

Key decisions: the state machine is driven only by the writer's outcome (no optimistic success), and
every transition to `idle` cancels the timer rather than leaving it to fire later. A copy whose
language is no longer presented never re-enters `copied` or `failed`: the tab switch wins, and the
resolved outcome is dropped.

## Error Handling

| Condition | Detection | Response |
| --------- | --------- | -------- |
| Modern clipboard facility absent (insecure context, older browser) | `navigator.clipboard?.writeText` is not a function | Attempt the textarea fallback |
| Modern write rejected (permission, document not focused) | promise rejection | Attempt the textarea fallback |
| Fallback unavailable or refuses | `execCommand` throws or returns `false` | Resolve `'failed'`; the control shows `Copy failed` and announces `Could not copy …` |
| Writer unexpectedly throws | `try/catch` inside the writer and around the call in `handleCopy` | Resolve `'failed'`; feedback still reverts after the period |
| Active tab missing (defensive, e.g. empty tabs) | `activeTab` undefined | No copy, no state change |
| Language switched mid-flight | `selectedIndex` differs from the value recorded at activation | Discard the outcome; no `CopyStatus` change, no timer, no announcement |
| Reader leaves mid-feedback | component unmount | Pending timer cancelled; `disposed` flag blocks an in-flight continuation; no announcement after unmount |
| Tab switched mid-feedback | `selectTab` (click or keyboard) | Feedback cleared and timer cancelled before the new state |

No error is logged with the copied text, and no failure is silent: every failure surfaces as the
`Copy failed` label plus the live-region announcement.

## File Structure Plan

| File | Action | Responsibility |
| ---- | ------ | -------------- |
| `src/utils/clipboard.ts` | create | Clipboard adapter: modern write, textarea fallback, focus/scroll preservation, truthful `CopyOutcome` |
| `src/components/CodeTabs.vue` | modify | Header row restructure, copy control markup and ARIA, feedback state machine, control styles, feedback reset in `selectTab`, unmount cleanup |
| `.kiro/specs/code-tabs-copy-button/brief.md` | create (done in discovery) | Problem, scope, approach record |
| `.kiro/specs/code-tabs-copy-button/requirements.md` | create (done) | Approved acceptance criteria |
| `.kiro/specs/code-tabs-copy-button/design.md` | create | This document |
| `.kiro/specs/code-tabs-copy-button/tasks.md` | create | Implementation plan |

Untouched by design intent: `src/components/post/CodeTabs.astro`, `src/utils/solutions.ts`,
`src/types/solution.ts`, `package.json`, `eslint.config.js`, `.kiro/specs/solution-code-tabs/*`.

## Testing Strategy

There is no test runner in the repository (Requirement 6.5), so verification is gates plus a manual
browser matrix. Tasks must record the evidence for each row.

- **Static gates**: `pnpm lint:js` (ESLint, including the `.vue` block) and `pnpm lint:ts`
  (`astro check` + `tsc --noEmit`, which type-checks `src/utils/clipboard.ts` but not the SFC).
  Requires a local uncommitted `.env.local` with `ASTRO_BASE_URL` for the Astro-driven commands.
- **Build gate**: `pnpm build` completes and the built `0231-power-of-two` page contains the control
  and the source payload.
- **Manual / Visual** (each maps to a requirement row in traceability):
  - Secure-context copy on the built/preview page: exact source lands on the clipboard, indentation
    and blank lines intact (1.2, 1.4).
  - Tab switch then copy: the newly presented language's source is copied (1.3, 1.5).
  - Feedback: `Copied` appears and reverts within ~2 s; activating again restarts the period (3.1,
    3.4); switching tabs mid-feedback clears it (3.3).
  - Failure: block the clipboard (deny permission or delete `navigator.clipboard` in DevTools) and
    confirm `Copy failed` plus the announcement, with no false success (2.1, 2.2, 3.2).
  - Non-secure context: load the preview over a LAN HTTP address and confirm the fallback still copies
    and does not move focus or scroll (2.1, 2.3, 2.4).
  - Keyboard: Tab from the page reaches the tablist then the control, Enter/Space activates it, focus
    ring is visible (4.2, 4.3, 4.6).
  - Screen reader (VoiceOver): control name includes action and language; outcome announced without
    focus moving (4.1, 4.4, 4.5).
  - Themes: `leetcode-light`, `leetcode-dark` (and one more theme) render a legible control; switching
    theme mid-feedback repaints without reload and keeps the selected language (5.1, 5.2).
  - Layout: article typography unchanged around the viewer; narrow viewport wraps tabs and control
    without clipping, overlap, or horizontal page scroll; control never covers code (5.3, 5.4, 5.5).

## Requirements Traceability

| Requirement | Component / Decision |
| ----------- | -------------------- |
| 1.1 | Copy control in the header row, present whenever tabs render |
| 1.2 | Writer copies `activeTab.content` unchanged; no DOM scraping |
| 1.3 | Copy reads `selectedIndex` at activation; `selectTab` is the only writer of `selectedIndex` and clears feedback |
| 1.4 | Only `content` is passed to the writer |
| 1.5 | One control regardless of language count (header, not per tab/panel) |
| 1.6 | Control lives inside the `v-if="tabs.length > 0"` subtree |
| 2.1 | Writer route order: modern API then textarea fallback |
| 2.2 | Writer resolves `failed` unless a route reported success; no optimistic UI |
| 2.3 | Fallback restores prior focus, uses fixed off-screen positioning, no scroll change |
| 2.4 | Same `content` string is used for both routes |
| 3.1 | `copied` state + `COPY_FEEDBACK_MS` reset timer |
| 3.2 | `failed` state with distinct label and announcement |
| 3.3 | `selectTab` calls `clearFeedback`; keyboard navigation delegates to `selectTab`, so arrow/Home/End switches clear it too |
| 3.4 | `handleCopy` clears the pending reset before starting a new one |
| 3.5 | `onBeforeUnmount` cancels the pending timer and sets `disposed`, so an in-flight copy cannot re-arm feedback after unmount |
| 4.1 | `aria-label` includes action and active language label |
| 4.2 | Native `<button type="button">`, no tabindex override |
| 4.3 | Button placed after the tablist in the header's DOM order |
| 4.4 | Visually hidden `role="status"` region; focus never moved on outcome |
| 4.5 | Visible label text differs per state (`Copy` / `Copied` / `Copy failed`) |
| 4.6 | `:focus-visible` outline using `--color-primary`, distinct from selected styling |
| 5.1 | `color-mix()` over theme tokens for text, surface, and border; `--c-leetcode-easy`/`--c-leetcode-hard` are used only as glyph and border accents because they do not reach 4.5:1 against `--color-site-bg` (2.8:1 and 3.6:1 in the light theme), so label and status text stay on the primary-text mix |
| 5.2 | Tokens resolve live; no fixed colors, no hydration dependency on theme |
| 5.3 | Viewer keeps `.not-prose`; control styles are scoped and use no prose utilities |
| 5.4 | Header flex-wrap plus reserved inline size; no absolute positioning |
| 5.5 | Panels keep their own block; the control sits in the header, not over code |
| 6.1 | `pnpm lint` gate in tasks |
| 6.2 | `tsc --noEmit` covers the new module; SFC covered by ESLint |
| 6.3 | `pnpm build` gate plus built-page check |
| 6.4 | No entries added to `package.json` |
| 6.5 | Verification is gates + manual matrix; no runner added |

## Risks and Mitigations

| Risk | Impact | Mitigation |
| ---- | ------ | ---------- |
| Modern clipboard missing on the deployed host (insecure context) | Copy would silently do nothing | Fallback route plus explicit `Copy failed`; manual LAN-HTTP check in tasks |
| `execCommand` deprecated and eventually removed | Fallback stops working | Confined to one module; failure is announced; revalidated when browser baseline changes |
| Fallback steals focus or scrolls the page | Reader loses their place | Save/restore focused element, fixed off-screen textarea, `preventScroll` where available — explicit Requirement 2.3 check |
| Stray feedback timer | Stale `Copied` label persists | Single timer handle cleared in `selectTab`, `handleCopy`, `onBeforeUnmount`; a `disposed` flag stops a copy that resolves after unmount from starting a new one |
| Status accent used as label text | Unreadable confirmation in the light theme | Accent tokens restricted to glyph and border; label text keeps the `color-mix()` primary-text recipe |
| Header reflow on label swap | Visible jump, tabs shift | Reserved minimum inline size for the longest label |
| SFC has no type checking | Runtime type slips through gates | Browser work lives in the type-checked `.ts` module; manual matrix covers SFC behaviour |
| Duplicate or missing announcement | Noisy or silent screen-reader feedback | One status region, text written only on outcome, name stays stable |
| Vue/ESLint rule friction on `role="status"` or ARIA attributes | Lint gate failure | Implementation validates `pnpm lint:js`; attribute choices adjusted within the same pattern if a rule objects |

## Open Questions

- None blocking. Two accepted limitations recorded for review: the textarea fallback may report
  failure on very old iOS Safari, and the control's label set is English-only, matching the rest of
  the viewer's UI strings.
