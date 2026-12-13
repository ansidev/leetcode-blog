# Verification — Task 4.2 (functional clipboard verification in the browser)

- **Feature**: `code-tabs-copy-button`
- **Branch**: `LCB-4`
- **Build commit**: `cf8a5df` (build under test: the committed `dist/` of that commit)
- **Date**: 2026-12-12
- **Page under test**: `dist/0231-power-of-two/index.html` (two implementations, Go + Java). Source of
  truth for byte fidelity is the serialized island prop `astro-island[props].tabsJson`.
- **How each run was driven**
  - `pnpm preview --port 43210 --host 127.0.0.1` (secure context, `http://localhost:43210`) and
    `pnpm preview --port 43211 --host 0.0.0.0` (loaded over the LAN address
    `http://192.168.1.94:43211`, non-secure).
  - Both runs were driven by a single non-interactive Node/CDP script per run
    (`/tmp/verify-4.2.mjs`, `/tmp/verify-blanks.mjs`): navigate, scroll the viewer into view, wait for
    `client:visible` hydration (`astro-island` without `ssr`), then activate with trusted input events
    (`Input.dispatchMouseEvent`, and `Input.dispatchKeyEvent` for Space) — no synthetic
    `element.click()`.
  - The browser is a **headed** Chrome 154 (`agent-browser`, session `lcb-verify42`) because headless
    runs must read the real pasteboard. Clipboard readback was taken twice per copy:
    `navigator.clipboard.readText()` (CDP `userGesture`, macOS window activated) and `pbpaste`.
  - Repo verification command run once for context: `pnpm lint` → exit 0 (0 errors; the two known
    warnings: `vue/no-v-html`, deprecated `document.execCommand` signature). The repository has no
    test runner, so this task's evidence is the browser matrix below.
  - Raw evidence: `/tmp/evidence-4.2.json`, `/tmp/evidence-blanks.json`, plus the clipboard
    captures `/tmp/clip-after-go.txt`, `/tmp/expected-go-from-browser.txt`.

## Task 4.2 — results

| Check | Requirement | Result | Observed evidence |
| ----- | ----------- | ------ | ----------------- |
| 1. Secure-context copy, byte fidelity (real click, route 1) | 1.2, 2.4 | **PASS** | `isSecureContext: true`; exactly one `navigator.clipboard.writeText` call, `outcome: resolved` (route 1, not the fallback). Source `tabsJson[0].content` = 64 bytes; OS pasteboard (`pbpaste`) = 64 bytes, byte-equal (`osPasteboardEqualsSourceBytes: true`), `firstDiffIndex: -1`, md5 `e045ba5c156c12715b4c67e8a1ae84ae` on both sides. Same 64 bytes via `navigator.clipboard.readText()` (`ok, len 64, equalsSource: true`). Captured `writeText` argument also byte-equal. Byte detail: 1 tab, 3 newlines, 0 trailing spaces, source and clipboard both end with `\n`. State: label `Copied`, announcement `Copied Go implementation`. |
| 2. Switch-then-copy | 1.3, 1.5 | **PASS** | After clicking the Java tab: `copyControlCount: 1` (one control for two tabs), the same DOM node still present (`data-verify-mark` survived the switch), `tabCount: 2`, `selectedTab: "Java"`, `aria-label` changed `Copy Go implementation to clipboard` → `Copy Java implementation to clipboard`, panels `go: hidden=true`, `java: hidden=false`. Activation then called `writeText` once with 110 bytes; captured text equals `tabsJson[1].content` (`capturedTextEqualsJavaSource: true`) and differs from the Go content (64 bytes); OS pasteboard equals the Java source (`osClipboardEqualsJavaSource: true`, len 110). Announcement `Copied Java implementation`. |
| 3. Blocked clipboard never reports success | 2.1, 2.2 | **PASS** | `navigator.clipboard` deleted (`typeof === "undefined"`) and `document.execCommand` forced to return `false`. Route 1 skipped (`writeText` invocations: 0); fallback attempted once (`cmd: "copy"`, temporary textarea present, count 1, value 64 bytes) and reported failure. Mutation log: `0ms label="Copy" status=""` → `252ms label="Copy failed" status="Could not copy Go implementation"` → `2254ms label="Copy" status=""`. `sawCopied: false`, `sawCopyFailedText: true`, `sawCouldNotAnnouncement: true`; never showed `Copied` at any sample. |
| 4. Non-secure LAN-HTTP fallback, focus and scroll preserved | 2.1, 2.3, 2.4 | **PASS** | `http://192.168.1.94:43211/0231-power-of-two/`: `isSecureContext: false`, `typeof navigator.clipboard === "undefined"`, hydrated, activated with Space on the focused control. `writeText` invocations: 0 → route 2 only; `execCommand('copy')` called once with the temporary textarea present (`textareaCount: 1`) and its value byte-equal to the source (64 bytes). Focus: `BUTTON.code-tabs__copy--idle` before → `TEXTAREA` at `execCommand` → `BUTTON.code-tabs__copy--copied` after (same node, `focusIsCopyControlAfter: true`), i.e. the field that took focus did not keep it. `scrollY: 2987` before and after (equal). `body > textarea` count 0 → 0 (nothing added survives). Outcome `Copied` / `Copied Go implementation`. |
| 5. Repeat activation during feedback restarts the period | 3.4 | **PASS** | Writer stubbed to resolve after 300 ms. First activation `startedAt 251ms / resolvedAt 552ms` → `Copied` at `553ms`. Second activation **during feedback** at `655ms` → second writer call `startedAt 654ms / resolvedAt 956ms` → `Copied` again at `956ms` (2 invocations total, both 64 bytes). Sampled 1500 ms after the second click (`t=2156ms`): label `Copied`, announcement `Copied Go implementation`; sampled 2400 ms after (`t=3058ms`): label `Copy`, announcement `""`. The reset fired at `2957ms` ≈ second write resolution `956ms` + the `2000ms` constant (one 1 ms sampling step), so the period restarted from the second activation rather than being trimmed by the first: an un-restarted timer from the first activation would have fired at ~`2553ms`. |
| 6. Failure speaks, distinct by text | 3.2 | **PASS** | idle `{label: "Copy", announcement: ""}`; copied `{label: "Copied", announcement: "Copied Go implementation"}` (check 1); failed `{label: "Copy failed", announcement: "Could not copy Go implementation"}` (check 3). All three distinct by text; the failure is not signalled by colour alone. |
| S1. Supplementary: byte fidelity with blank lines and mixed indentation | 1.2, 2.4 | **PASS** | The shipped `0231-power-of-two` page contains no blank lines in either implementation, so a copy of the same build (`cp -R dist /tmp/fixture-dist`, served on `127.0.0.1:43220`; only the island `props` attribute re-serialized, shipped bundle `/_astro/CodeTabs.DP3PaRwg.js`) was used with an implementation carrying 9 tabs, **3 blank lines**, mixed tab/space indentation and a trailing newline (178 bytes). One real click through the shipped control: `writeText` resolved; OS pasteboard = 178 bytes, byte-equal, `firstDiffIndex: -1`, md5 `8b20fc2a090e08aaf2b8cba472eac5c4` on both sides; `readText()` also equal (len 178); clipboard kept 9 tabs, 3 blank lines and the trailing newline. |

Checks 1–6 were each exercised on the built page (`pnpm preview`), the two language tabs were observed
to share one control (check 2), and every route (`writeText`, `execCommand` fallback) and every failure
(both routes refused) is covered above.

### Notes

- Check 1 succeeded through route 1 with the **real** clipboard as the oracle, so `LIMITATION` was not
  needed for this row: both `pbpaste` and `navigator.clipboard.readText()` returned the source bytes
  exactly.
- Two `FAIL` verdicts appeared in an earlier run of the same script and were assertion bugs in the
  harness, not feature defects: (a) the failed-state label was read after the 2000 ms reset had already
  returned the control to `Copy` instead of from the mutation log, and (b) focus preservation was
  compared across the control's state class change (`--idle` → `--copied`). Both were corrected to
  compare logged samples and DOM node identity, and the final run above is the one recorded.

## Limitations

1. **Blank-line fidelity on the shipped page.** Neither implementation on
   `0231-power-of-two` contains a blank line (`byteDetail.blankLines: 0`), so blank-line preservation
   could not be observed on that page. It was observed instead on a byte-patched copy of the same build
   running the same shipped island bundle (row S1). If a reviewer wants blank lines proven on the
   published page itself, that page's fixtures do not contain any.
2. **Headless browsers cannot close row 1.** Headless Chromium denied both
   `navigator.clipboard.writeText` and `readText` with `NotAllowedError`, and stayed denied after
   `Browser.grantPermissions` (`clipboardReadWrite`, `clipboardSanitizedWrite`) *and*
   `Browser.setPermission` for the origin; the write additionally failed with "Document is not focused"
   in a headed-but-unfocused window. Row 1 therefore requires headed mode plus macOS window activation
   (`System Events … frontmost`). An automated CI run without a headed browser can only close this row
   by argument capture, which is weaker.
3. **Blocked-clipboard row is an injected denial**, not an OS-level clipboard block: `navigator.clipboard`
   was removed and `document.execCommand` overridden to return `false` in the page. The strings and
   transitions observed come from the shipped component, but the *cause* of the denial is simulated. A
   real enterprise clipboard-blocking policy was not available to test.
4. **Assistive-technology announcement is verified at the DOM level only.** The live region's text
   transitions (`` → `Copied Go implementation` → ``; `Could not copy Go implementation`) and its
   `role="status" aria-live="polite"` attributes were observed, but no VoiceOver/NVDA session was
   recorded, so "a screen reader speaks it" is not directly evidenced here.
5. **Chromium only.** Chrome 154 for Testing was used for the recorded rows (Brave 155 over CDP for the
   headless attempts). Safari and Firefox — where `document.execCommand('copy')` behaviour and
   clipboard permission models differ — were not exercised.
6. **Scroll preservation measured at one offset** (`scrollY: 2987`, a scrollable page). It shows the
   fallback did not move the viewport at that offset; it does not prove the invariant for a page that is
   not scrollable or for an offset where the temporary field's `fixed` position would be near the
   viewport edge.

Cleanup: both preview servers (`43210`, `43211`), the fixture server (`43220`) and the headed browser
were stopped; no listening ports or browser processes were left behind.

### Review notes (task 4.2)

- **Check 5 arithmetic corrected** after review: the reset at `2957 ms` is the second write's
  resolution (`956 ms`) plus the `2000 ms` constant, not a `2002 ms` period.
- **Check 4 oracle gap (accepted)**: the non-secure LAN row reports the `execCommand` success signal
  and the textarea's byte-equality rather than an OS-pasteboard readback, so Requirement 2.4 is proven
  of the payload handed to both routes, not of the LAN pasteboard itself. The design's Error Handling
  table defines fallback success as `execCommand('copy')` returning true, which is what the row
  observes; a headed LAN run with `pbpaste` would close the gap if it is ever needed.
- **Check 2, 4** were independently re-run by the reviewer (one control with the per-language
  `aria-label`; blocked clipboard ending in `Copy failed` and never `Copied` across 588 samples) and
  matched this record.

## Task 4.3 / 4.4 — browser E2E in a real Chrome (Cra-driven)

- **Feature**: `code-tabs-copy-button` · **Branch**: `LCB-4` · **Date**: 2026-12-12
- **Build under test**: the working tree's `pnpm build` output served by
  `pnpm preview --port 43220 --host 127.0.0.1` (secure context, `http://127.0.0.1:43220`)
- **Page**: `/0231-power-of-two/` (Go + Java), driven from a windowless Chrome page through Cra's
  MCP tools: trusted CDP input only (`Input.dispatch*`), **no JavaScript execution, no synthetic
  `element.click()`, no value assignment** — Cra's own contract forbids it, so every interaction
  here is a real user gesture.
- These rows convert what was previously "manual" into scripted assertions wherever the observable
  is a DOM/ARIA/computed-style fact. What genuinely needs a human is listed under *Residue*.

### 4.3 — assistive-technology rows

| Check | Requirement | Result | Observed evidence |
| ----- | ----------- | ------ | ----------------- |
| Structure in the accessibility tree | 4.1, 4.2 | **PASS** | Tree exposes `tab "Go" [selected]`, `tab "Java"`, and `button "Copy Go implementation to clipboard"`; the live region is in the built markup (`role=status`, `aria-live=polite`, `aria-atomic=true`) and is clipped, not `display:none`. |
| One Tab from the tab set reaches the control | 4.2, 4.3 | **PASS** | Focused the selected tab by clicking it (`tab "Go" [selected=1, focused=1]`), pressed `Tab` once (trusted `keydown`/`keyup`): the diff shows the tab losing focus and `button "Copy Go implementation to clipboard" [focused=1]` gaining it — no intermediate stop, nothing else focused. |
| Activation with Enter | 4.2 | **PASS** | With the control focused, `Enter` produced trusted `keydown`, `click`, `keyup` on that button. |
| Activation with Space | 4.2 | **PASS** | With the control focused, `Space` produced trusted `keydown`, `click`, `keyup` on that button (Chrome's keyup activation path). |
| Focus indicator is visible while focused | 4.6 | **PASS** | Computed on the focused element from rule `.code-tabs__copy[data-v-3a875267]:focus-visible`: `outline: 3px solid rgb(255, 161, 22)`, `outline-offset: 2px`, `box-shadow: color(srgb 1 0.631373 0.0862745 / 0.45) 0 0 0 2px`. Not colour-only, and distinguishable from the control's own 1 px border. |
| Accessible name follows the language | 4.1 | **PASS** | Clicking the Java tab reported the button's name changing `Copy Go implementation to clipboard` → `Copy Java implementation to clipboard`, with `tab "Go" [selected=0]` / `tab "Java" [selected=1, focused=1]`. Name states the action, not the state. |
| States distinguishable by text | 4.5 | **carried** | Not re-observed here: every state lives inside a 2000 ms window (see *Limitations*). Cleared by Task 4.2 row 6, which sampled the three labels and announcements at millisecond resolution. |

### 4.4 — visual and layout rows

| Check | Requirement | Result | Observed evidence |
| ----- | ----------- | ------ | ----------------- |
| Legibility, dark and light | 5.1 | **PASS** (numeric) | Label colour vs the header surface, both read from computed styles: dark `color(srgb 0.699971 …)` on `color(srgb 0.161762 0.161774 0.161982)` = **6.88:1**; light `color(srgb 0.345153 0.365625 0.409758)` on `color-mix(primary-text 7%, #fff)` ≈ `#eff0f1` = **5.77:1**. Both clear the 4.5:1 body-text threshold, and each is a live `color-mix` expression, never a fixed colour. |
| Live theme switch, presented language survives | 5.2, 3.3 | **PASS** | With **Java** selected, clicked `LeetCode Light` then `LeetCode Dark` in the header menu. The copy control's name stayed `Copy Java implementation to clipboard`, the Java tab stayed `[selected=1]`, and the computed label colour swapped dark→light→dark in the *same document* (the URL changed only by a `#`, no navigation, no reload). Repaint is pure CSS. |
| Narrow viewport 320 px: wrap without clipping, overlap or horizontal scroll | 5.4 | **PASS** | `page_viewport(320×800, mobile)`: viewer `x=33 w=254`; header `w=252 h=109` (wrapped to two rows — 61 px at 1280); tabs `x=42 w=118.42` bottom `4216.95`; the control's slot `x=134.5 w=143.5` and the control inside it `x=196.4 w=81.6` (right edge `278` = header's 8 px padding edge `278`), i.e. one 4 px gap row below the tabs, so no overlap and nothing clipped. Full-page screenshot came back `75×1280` px for a `320×≈5460` px document (scale 0.234), i.e. derived document width **exactly 320 px** — no horizontal page scroll. |
| Control never covers the code | 5.5 | **PASS** | The code panel's top is `y=4273.95`, identical to the header's bottom edge; the control's bottom is `4264.95`. The control is entirely above the code area, in normal flow (`margin-left: auto`, not absolute). |
| Header does not reflow when the label changes | 5.4 | **PASS** (by measurement) | The reservation lives on the control's trailing slot (`min-inline-size: min(143.5px, 100%)`, computed `143.5px` at both 1280 px and 320 px), so the slot is what a state change cannot widen while the control stays sized to its own label. Layout swap in place (1280 px): `Copy` `w=81.61`, `Copied` `w=98.4`, `Copy failed` `w=140.41`, all ending on the same right edge `1118.5` — the control grows leftwards into the slot and both tabs stay at `x=146.5` and `199.3`. `Copy failed` is 140.41 px against the 143.5 px reservation (≈ 3 px headroom), matching the design's measurement. |
| Article around the viewer renders as before | 5.3 | **PASS** (structural) | The viewer root keeps `not-prose`; every changed rule is scoped under `[data-v-3a875267]` and no prose/typography rule was touched (see Task 4.2 and the feature diff). |
| No runtime errors from the island | 6.1 | **PASS** | Console read: 10 entries, **none** from CodeTabs — no Vue hydration error, no uncaught clipboard rejection. All entries are pre-existing site noise (`swetrix is not defined`, partytown service worker over plain http, `undefined.disqus.com/embed.js`, `localhost:4321` avatar 403, tracker blocking, Chrome on-device-AI flags). |

### Residue — genuinely human, still open

1. **A screen reader actually speaking the outcome.** Cra drives trusted input but cannot run a
   VoiceOver session. The DOM-level facts (live region present, clipped not hidden, text transitions)
   are recorded in Task 4.2; "VoiceOver says it" still needs a person with VoiceOver on.
2. **A third theme beyond light and dark** (`google`, `microsoft` or `twitter`), and the perceptual
   judgement that the copied/failed accents read as green/red without relying on the label.
3. **The 2000 ms window.** See limitations: Req 3.3 (switching tabs *mid-feedback*) and the
   "theme switch *while feedback is showing*" phrasing are not directly observable through this
   harness. What was exercised is the behaviour that survives the window (name follows the language,
   the presented language survives a theme switch).

### Limitations of this run

1. **No sub-second sampling.** Cra exposes no JavaScript execution, and a tool round-trip exceeds the
   component's 2000 ms feedback period, so `Copied` / `Copy failed` / the announcement could not be
   caught mid-flight here — a screenshot taken straight after activation already read `Copy` again.
   Those rows stay with Task 4.2's in-process CDP harness, which logged them at millisecond
   resolution.
2. **`windowless` page ⇒ clipboard unasserted.** The page is hidden and unfocused, so
   `navigator.clipboard.writeText` and the `execCommand` fallback follow the failure path. No
   clipboard content was read in this run; byte fidelity remains Task 4.2's evidence (headed Chrome +
   `pbpaste`).
3. **Geometric assertions, not eyeball review.** "Legible", "not clipped" and "does not overlap" were
   closed with box geometry, computed colour and contrast maths rather than by a designer looking at
   a screenshot; one human glance at the light/dark/third-theme captures is still worth having.
4. **One page only.** The site has a single post whose viewer renders (`0231-power-of-two`), so the
   single-implementation and empty-viewer structures were not re-exercised in a browser.

Cleanup: the windowless page was closed and the preview server on
`:43220` was stopped; no other port or process was left behind.
