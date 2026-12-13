# Implementation Plan

> Environment note: the lint and build gates below need `ASTRO_BASE_URL` supplied locally through
> `.env.local`, which `dotenv.config.ts` loads and `.gitignore` keeps untracked. `astro.config.mjs`
> exits non-zero without it, so task 1 creates it before anything else runs.

- [x] 1. Set up the local verification environment
  - Create the uncommitted local environment file that supplies `ASTRO_BASE_URL`, so the dev server,
    the preview server, `astro check`, and the production build can all run in this worktree.
  - Confirm the file stays untracked and that no runtime or development dependency is added to the
    manifest.
  - Done when the working tree still reports no tracked change, the type-check gate runs past its
    configuration step instead of exiting on the missing variable, and the production build completes
    for the untouched site.
  - _Boundary: Verification_
  - _Requirements: 6.3, 6.4_

- [x] 2. Add the browser clipboard adapter
  - Add a module outside the component that puts a string on the clipboard, trying the modern
    asynchronous write first and falling back to a temporary text field when the modern route is
    missing or rejects.
  - Make every route restore the element that had focus beforehand, leave the scroll position
    unchanged, remove anything it added, and report a truthful copied-or-failed outcome without ever
    throwing, logging, or storing the copied text.
  - Keep the module dependency-free; its runtime behaviour is exercised end-to-end in 3.2 and 4.2
    rather than in isolation.
  - Done when ESLint and the type-check gate pass on the module, and its route order and outcome
    contract match the design: modern write first, fallback on absence or rejection, failure when
    neither route succeeds.
  - _Boundary: Clipboard writer_
  - _Requirements: 1.2, 1.4, 2.1, 2.2, 2.3, 2.4_

- [x] 3. Add the copy control to the tab header
- [x] 3.1 (P) Add the control and its accessible naming
  - Restructure the viewer's header into a wrapper that holds the tab set and a trailing copy
    button, moving the existing header layout and spacing rules onto that wrapper with no visual
    change to the tabs, and keeping the tab set's own children limited to tabs.
  - Add the control as a native button with no tabindex override, placed after the tab set so a
    single forward Tab from the tab set reaches it; give it an accessible name that states the action
    and the active language, and inline its glyphs from the icon set already in use, hidden from
    assistive technology.
  - Read no source from the rendered panels; the control renders only where the viewer already
    renders. Verify structurally that a problem with no implementations renders no control, and
    observe on the two-language post that exactly one control exists regardless of language count.
  - Done when the control is visible in the header, Tab reaches it immediately after the tab set, and
    its accessible name follows a change of active language.
  - _Boundary: Copy control_
  - _Requirements: 1.1, 1.5, 1.6, 4.1, 4.2, 4.3_

- [x] 3.2 Wire copying and the transient feedback
  - On activation, copy the presented tab's stored source, read at that moment rather than cached, so
    a freshly switched language is the one copied.
  - Drive a three-state feedback (idle, copied, failed) solely from the adapter's reported outcome,
    reverting after about two seconds; cancel any pending reset when the reader switches tabs (by
    click or by arrow/Home/End keys, so the keyboard path routes through the same reset), before a
    new attempt starts, and when the island unmounts, including when a copy is still in flight.
  - Announce the outcome through a visually hidden polite status region without moving focus, and let
    the visible label text differ per state so the meaning does not rest on colour.
  - Done when the component's transitions are observable on their own: an outcome sets the state, the
    label and announcement follow it, the reset fires after the period or on a tab switch, a repeat
    activation copies again and restarts the period from zero, and no stale feedback survives unmount.
    The full browser matrix stays in 4.2 to 4.4.
  - _Boundary: Feedback state machine and clipboard writer seam (explicit integration)_
  - _Depends: 2, 3.1_
  - _Requirements: 1.2, 1.3, 1.4, 3.1, 3.2, 3.3, 3.4, 3.5, 4.4, 4.5_

- [x] 3.3 Style the control for every theme and narrow widths
  - Colour the control through the same theme-token mixing recipe the tabs already use, add a focus
    indicator distinct from the default and confirmed appearances, and take the confirmed and failed
    accents from theme status colours only for the glyph and border — the status colours miss 4.5:1
    against the light theme's surface, so label and status text keep the primary-text mix while the
    text itself carries the meaning.
  - Reserve enough inline size for the longest label so a state change does not reflow the header,
    let the header wrap at narrow widths without clipping or overlap, and keep the control out of the
    code panel's space.
  - Treat the surrounding article as a non-regression check only: the viewer keeps its existing
    isolation, and the prose rules themselves are not changed here.
  - Done when the control is legible in light and dark themes, repaints on a live theme switch,
    shows a visible focus ring, does not shift the header when its label changes, and leaves the
    surrounding article unchanged.
  - _Boundary: Copy control_
  - _Depends: 3.2_
  - _Requirements: 4.5, 4.6, 5.1, 5.2, 5.3, 5.4, 5.5_

- [x] 4. Verification
- [x] 4.1 Static gates and production build
  - Run the lint gate, the type-check gate, and the production build; confirm the dependency manifest
    is unchanged by the feature.
  - Done when all three commands exit zero and the built page for the two-language problem contains
    both the control's accessible name (`Copy Go implementation to clipboard`) and the escaping-safe
    Go fragment `isPowerOfTwo(n int) bool`, matched in the serialized island payload rather than in
    the highlighted markup where tokens split the text.
  - _Boundary: Verification_
  - _Depends: 3.3_
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [x] 4.2 Functional clipboard verification in the browser
  - Exercise the secure-context copy for byte fidelity including indentation and blank lines, then
    the switch-then-copy path, then a blocked clipboard that must never report success, then the
    non-secure LAN-HTTP fallback with focus and scroll preserved, then a repeat activation during
    feedback that copies again and restarts the period from zero.
  - Done when every route and every failure is exercised on the preview or built page, the two
    language tabs are observed to share one control, and the results are recorded.
  - _Boundary: Verification_
  - _Depends: 4.1_
  - _Requirements: 1.2, 1.3, 1.5, 2.1, 2.2, 2.3, 2.4, 3.2, 3.4_

- [x] 4.3 Assistive-technology verification
  - Check the keyboard path from the tab set to the control, activation with Enter and Space, and the
    visibility of the focus indicator; then check with a screen reader that the control's name states
    the action and language, that the outcome is announced without focus moving, and that the states
    are distinguishable by text.
  - **Progress (Cra-driven Chrome E2E, recorded in verification.md):** keyboard path (one Tab from the
    tab set), Enter activation, Space activation, focus indicator computed while focused, and the
    per-language accessible name are **done**.
  - **Progress (accessibility-tree session, recorded in verification.md, second pass):** the platform
    ARIA tree exposes `status` → `StaticText "Could not copy Go implementation"` and
    `StaticText "Copy failed"` inside the named button, so the announcement and the state text reach
    assistive technology — not only the DOM. `snapshot -i` omits the region because it filters to
    actionable nodes, which is what hid it from the first read. The states were also re-observed
    mid-window (65 / 969 / 1673 / 2277 ms).
  - **Closed (human, 2026-12-13):** the owner ran VoiceOver on the final build and confirmed, for Go,
    the spoken control name, the spoken `Copied Go implementation` outcome, focus staying on the
    control, and the VO rectangle staying on the button (retail re-check for the rectangle-desync
    fix); for Java, the spoken name and `Copied Java implementation`. Recorded under *Human
    VoiceOver confirmation* in verification.md.
  - Done when each assistive check is exercised and recorded.
  - _Boundary: Verification_
  - _Depends: 4.1_
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

- [x] 4.4 Visual and layout verification
  - Check legibility in light and dark plus one further theme, a live theme switch while feedback is
    showing (the presented language must survive), and a narrow viewport where tabs and control wrap
    without clipping, overlap, or horizontal page scroll.
  - Check that the header does not reflow when the label changes, that the control never covers the
    code, and that the article around the viewer renders as before.
  - **Progress (Cra-driven Chrome E2E, recorded in verification.md):** legibility in light (5.77:1) and
    dark (6.88:1), live theme switch with the presented language surviving, 320 px viewport wrapping
    with no clipping/overlap/horizontal scroll, no header reflow, control never over the code, and the
    surrounding prose untouched are **done**.
  - **Progress (second pass, recorded in verification.md):** all three further themes
    (`google`/`microsoft`/`twitter`) measured across all three states — label contrast 5.75:1 on the
    light-family themes and 6.97:1 on `leetcode-dark`, state accents on glyph and border only, header
    height 61 px / slot 143.5 px / control widths 81.61–140.41 px unchanged in every theme; a theme
    switch *while the failure notice is showing* keeps label, announcement and presented language with
    no reload; and three captures are on disk for review. Req 3.3 mid-feedback switching was also
    observed directly on the click and keyboard paths, which is what the 2000 ms window was blocking.
  - **Open (human, optional):** a perceptual glance at the three captures; every listed check itself is
    exercised.
  - Done when each visual check is exercised and recorded, with no automated runner introduced.
  - _Boundary: Verification_
  - _Depends: 4.1_
  - _Requirements: 3.1, 3.3, 5.1, 5.2, 5.3, 5.4, 5.5, 6.5_

## Implementation Notes

- The built HTML is minified with unquoted attribute values (`role=tablist`, `role=status`,
  `aria-live=polite`), so grep the built page for the unquoted form when checking 4.1.
- The two state-conditional labels (`Copied`, `Copy failed`) live in the island chunk under
  `dist/_astro/CodeTabs.*.js`, not in the server-rendered HTML; only the idle `Copy` is in the page.
- `@iconify-json/bi` glyph bodies are copied into the SFC verbatim; the icon JSON must never be
  imported into the island (it would pull the whole set into the client bundle).
- `client:visible` means the island hydrates only after scroll, so any browser check must scroll the
  viewer into view before asserting interactivity.
- Automated browsers deny `navigator.clipboard.writeText` (NotAllowedError) and
  `execCommand('copy')` returns false, so a headless run reports `Copy failed` by design; success is
  verified by stubbing the adapter's write or by a real user gesture.
- A copy can resolve *after* the reader switched language: `handleCopy` records `selectedIndex` at
  activation and returns when it has changed. Without that guard the resolved outcome resurrects a
  notice `selectTab` cleared and announces it under the newly presented language (the adapted
  announcement text is derived from `activeTab`). Reproduced and re-checked in verification.md.
