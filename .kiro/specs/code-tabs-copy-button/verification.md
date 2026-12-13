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

Closed by the second pass (2026-12-13, see below): the third theme, the 2000 ms window, Req 3.3
mid-feedback switching, the theme switch *while showing*, and the accessibility-tree exposure of the
announcement. What is left:

1. **A screen reader actually speaking the outcome.** The second pass read the platform
   accessibility tree — `status` containing `StaticText "Could not copy Go implementation"` — which is
   what VoiceOver consumes, but nobody has heard it. This container cannot drive VoiceOver:
   `osascript` reports `UI elements enabled` = **false** (no assistive-access grant), so the speech
   act needs a person. Procedure in the second pass, *Remaining human step*.
2. **A human glance at the captures.** Three third-theme captures are on disk
   (`/tmp/lcb4-shot-microsoft-idle.png`, `-twitter-copied.png`, `-google-failed.png`); the judgement
   that the copied/failed accents read as green/red without relying on the label is perceptual.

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

## Second pass — the 2000 ms window, Req 3.3, a third theme, and the accessibility tree

- **Feature**: `code-tabs-copy-button` · **Branch**: `LCB-4` · **Date**: 2026-12-13
- **Build under test**: `pnpm build` of the working tree **after** the superseded-activation fix, served
  by `pnpm preview --port 43230 --host 127.0.0.1`
- **Harness**: `agent-browser` (Chrome, `eval` + `snapshot`), a real browser with page-side JavaScript
  available — the opposite trade-off from the Cra pass, which had trusted input but no script. The
  clipboard itself is never asserted here; the writer is stubbed where a specific outcome is needed,
  which is exactly what lets the states be held still long enough to measure.
- **Gates re-run on this tree**: `pnpm lint` → `EXIT=0` (0 errors, 1 pre-existing `vue/no-v-html`
  warning, 1 accepted `document.execCommand` deprecation hint); `pnpm build` → `EXIT=0`, 26 pages.

### Defect found by the validation pass, and its fix

The first pass's review found that a copy still in flight when the reader switches languages resolved
afterwards into `copied` / `failed` — resurrecting a notice `selectTab` had already cleared and
announcing the outcome under the *newly presented* language's name. Reproduced before the fix and
re-checked after it, with `navigator.clipboard.writeText` stubbed to settle after 600 ms and the Java
tab clicked immediately after activation:

| | presented | label after the write resolved | announcement | control name |
| --- | --- | --- | --- | --- |
| Before the fix | Java | `Copied` (Go was copied) | `Copied Java implementation` | `Copy Java implementation to clipboard` |
| After the fix | Java | `Copy` | *(empty)* | `Copy Java implementation to clipboard` |

The fix records `selectedIndex` at activation and returns after the await when it has changed
(`CodeTabs.vue`, `announcement`/`handleCopy`), so the tab switch wins and the resolved outcome is
dropped. Recorded in `design.md` as the superseded-activation guard.

### The 2000 ms window, sampled (supersedes the "no sub-second sampling" limitation)

Success path, in-page timeline (`label` / announcement / elapsed since activation):

| Elapsed | State | Announcement |
| ------- | ----- | ------------ |
| 65 ms | `Copied` | `Copied Java implementation` |
| 969 ms | `Copied` | `Copied Java implementation` |
| 1673 ms | `Copied` | `Copied Java implementation` |
| 2277 ms | `Copy` | *(empty)* |

The notice holds for the whole period and reverts once — Requirement 3.1.

### 4.3 residue — Req 3.3, a showing notice cleared by a language switch

Closure now, inside the window, with the writer forced down both routes so the failure notice is what
is on screen:

| Path | Before the switch | After the switch |
| ---- | ----------------- | ---------------- |
| Click the Java tab at 611 ms | `Copy failed`, `Could not copy Go implementation`, name `Copy Go implementation to clipboard` | `Copy`, no announcement, name `Copy Java implementation to clipboard` (by 735 ms); still idle at 2940 ms, so the old timer left nothing behind |
| `ArrowRight` on the focused Go tab | `Copy failed`, `Could not copy Go implementation` | `Copy`, no announcement, Java presented, focus still on a tab |

Requirement 3.3 is now observed directly rather than inferred, on both the click and the keyboard
path, and the cleared notice does not come back when its original timer would have fired.

### 4.4 residue — theme switch *while a notice is showing*

Starting in `leetcode-dark` with `Copy failed` / `Could not copy Go implementation` on screen, the
theme class on `<html>` was swapped to `microsoft` mid-window: label and announcement unchanged, Go
still presented, computed label colour changed `color(srgb 0.699971 …)` → `color(srgb 0.345153 …)`,
`performance.getEntriesByType('navigation').length` still 1 and a `window` marker survived — same
document, no reload. Requirement 5.2 holds mid-feedback, not only between states.

### 4.4 residue — the third themes, all three, all three states

Measured per theme and state. Accent = glyph colour / border colour (the label deliberately stays on
the theme's primary-text mix, per design); contrast = label against the composited header surface.

| Theme | `--color-primary` | idle | copied | failed | label contrast |
| ----- | ----------------- | ---- | ------ | ------ | -------------- |
| `leetcode-light` | `#ffa116` | `Copy` | `Copied` | `Copy failed` | **5.75:1** |
| `leetcode-dark` | `#ffa116` | `Copy` | `Copied` | `Copy failed` | **6.97:1** |
| `google` | `#db2028` | `Copy` | `Copied` | `Copy failed` | **5.75:1** |
| `microsoft` | `#0067b8` | `Copy` | `Copied` | `Copy failed` | **5.75:1** |
| `twitter` | `#1d9bf0` | `Copy` | `Copied` | `Copy failed` | **5.75:1** |

- Accents are state-driven, not theme-driven, and identical in every theme: copied glyph `#058278`
  (light family) / `#48c4b7` (dark) with border `#00ae9a`; failed glyph `#b62647` / `#fd6885` with
  border `#ff2f54`. The label colour never moves, so text carries the outcome and colour only accents.
- `google`, `microsoft` and `twitter` are light-family themes: each only overrides `--color-primary`,
  so their site surface and primary-text tokens are `color_light.css`'s — that is why their contrast is
  exactly `leetcode-light`'s 5.75:1 rather than a separate number. `--color-primary` is still read and
  does change per theme (it drives the focus ring), which proves the class swap took effect.
- Geometry is identical across all five themes and all three states: header height **61 px**, slot
  **143.5 px**, control widths `81.61` / `98.41` / `140.41` px inside that reservation, no overflow
  past the slot, control entirely inside the header and entirely above the code panel.
- Dark contrast here is 6.97:1 against the first pass's 6.88:1. Same label `#b3b2b3`; the difference is
  how the semi-transparent header surface was composited onto its ancestors (this pass walks the
  ancestor chain, the Cra pass read a single computed colour). Both clear 4.5:1 several times over.

### 4.3 residue — the accessibility tree, not the DOM

`snapshot` (full ARIA tree, page in the failure state) — the region the first pass could only describe
structurally is present with its text:

```
- tablist "Code implementations for 0231-power-of-two"
  - tab "Go" [selected, ref=e39]
  - tab "Java" [ref=e40]
- button "Copy Go implementation to clipboard" [ref=e27]
  - StaticText "Copy failed"
- status
  - StaticText "Could not copy Go implementation"
- tabpanel "Go" [ref=e28] focusable [tabindex]
  - generic [ref=e41] focusable [tabindex]
    - code
      - StaticText "func isPowerOfTwo(n int) bool {…}"
```

- `role="status"` maps to an AX `status` node and its text is exposed as `StaticText`, so the
  announcement reaches assistive technology — the visually-hidden technique (`clip` + `clip-path` +
  1 px) does not remove it from the tree. When idle, the `status` node is present but empty.
- The visible state text is in the tree too (`StaticText "Copy failed"` inside the button), so the
  states are distinguishable by text there as well as visually (Requirement 4.5).
- The tablist keeps its name, `tab "Go" [selected]`, and `tabpanel "Go"` — the LCB-3 ARIA model is
  intact under the copy feature.
- The tree is read with a non-interactive snapshot: `snapshot -i` filters to actionable nodes and
  therefore omits the `status` region, which is why the first interactive-only read missed it.

### Remaining human step (the only thing this pass could not close)

Hearing VoiceOver speak the announcement. This container reports `osascript` →
`UI elements enabled` = **false`, so no assistive-access grant exists and VoiceOver cannot be driven
or observed programmatically. The one-minute procedure, on a machine with VoiceOver on:

1. `pnpm preview --port 43230`, open `http://127.0.0.1:43230/0231-power-of-two/`, scroll the viewer
   into view, press `⌘F5` to start VoiceOver.
2. `Tab` to the control (one stop from the selected tab), then `Ctrl+⌥+Space` to activate it.
3. Confirm VoiceOver speaks the button's name (`Copy Go implementation to clipboard`), then the
   outcome (`Copied Go implementation` or `Could not copy Go implementation`) within ~2 s, and that
   focus stays on the control throughout.
4. Repeat with the Java tab selected to confirm the spoken name follows the language.

### Evidence artefacts

- `/tmp/lcb4-shot-microsoft-idle.png` — `microsoft`, idle (`Copy`).
- `/tmp/lcb4-shot-twitter-copied.png` — `twitter`, success (`Copied`, teal accent).
- `/tmp/lcb4-shot-google-failed.png` — `google`, failure (`Copy failed`, red accent).
- `/tmp/lcb4-ax2.txt` — the full ARIA tree quoted above.

Cleanup: the browser tab was released, the stubbed writer and `execCommand` restored, the theme
returned to `leetcode-dark`, and the preview server on `:43230` stopped.

### Follow-up fix — VoiceOver cursor rectangle desync (owner-reported)

The owner's VoiceOver run passed the tab-order and announcement rows but reported the VO cursor
border not adopting to the button after `VO+Space`. Root cause, proven on the pre-fix build with a
held-state fixture (the built chunk's `COPY_FEEDBACK_MS` raised to 600 s so geometry could be read
mid-state): the trailing-slot refactor (`93110a0`) moved the reserved inline size to the slot and left
the button content-width. Measured border boxes: idle `x=1036.89 w=81.61` → copied `x=1020.09 w=98.41` —
the box grew 16.8 px leftwards on activation, and the failure label extrapolates to 140.4 px (+58.8 px).
`:focus-visible` still matched, so the ring was painted around a box that had resized under VO's
already-drawn rectangle.

**Fix** (`src/components/CodeTabs.vue`): the control now fills the slot (`inline-size: 100%`, slot keeps
`min-inline-size: min(10.25em, 100%)`), so its border box is constant across states. Verified on the
same held-state fixture after rebuilding:

| state | pre-fix | post-fix |
| ----- | ------- | -------- |
| idle | `x=1036.89, w=81.61` | `x=975, w=143.5` |
| copied | `x=1020.09, w=98.41` | `x=975, w=143.5` |
| failed | (extrapolated 140.4 px) | `x=975, w=143.5` |

Failure row driven through a fixture whose write resolves `failed`; screenshot shows `Copy failed`
inside the unchanged border. At a 320 px mobile viewport the control still wraps to its own row
(`x=134.5 w=143.5`, right edge at the header padding edge), nothing clipped, and the slot shrinks
below its reservation on narrower viewers. `pnpm lint` and `pnpm build` both exit 0.

**Retail check for the owner:** on the rebuilt page, `VO+Space` the copy button — the VO rectangle
should now sit on the button border through `Copied` and the 2 s reset. The DOM/geometry contract
above is closed; the spoken confirmation already passed and is unaffected by CSS.

### Follow-up — narrower control sized to "Copied" (owner request)

The owner asked for the control width decreased to fit "Copied" and its icon. The slot reservation
dropped from `min(10.25em, 100%)` (143.5 px, sized to "Copy failed") to `min(7.25em, 100%)`
(101.5 px at 14 px; "Copied" + icon + padding + border need 98.41 px). Verified on the rebuilt page
with the same held-state fixture (feedback timer raised to 600 s; failure row via a fixture whose
write resolves `failed`):

| state | box (was 143.5 px in all states) | fits |
| ----- | -------------------------------- | ---- |
| idle (`Copy`) | `x=1017 w=101.5` | yes |
| copied (`Copied` + check icon) | `x=1017 w=101.5` — unchanged | yes, snug (screenshot) |
| failed (`Copy failed`) | `x=978.09 w=140.41` — grows leftwards past the reservation | yes, unclipped (screenshot) |

At a 320 px mobile viewport the failed control measures `x=137.59 w=140.41`, right edge flush with
the header padding edge on its own wrapped row, nothing clipped (screenshot). Idle -> copied — the
transition behind the VoiceOver rectangle report — keeps a constant border box; only the transient
failure state is wider than the reservation. `pnpm lint` and `pnpm build` both exit 0.

## Human VoiceOver confirmation — task 4.3 closed (owner-reported, final build)

- **Date:** 2026-12-13 · **Build:** final tree (`build` and `preview` on `:43230`, page HTTP 200),
  after the fill-slot, Copied-sized reservation, and centering fixes.
- **Procedure:** the one-minute procedure from *Remaining human step* above, run by the owner with
  VoiceOver (`⌘F5`) on the served page, for both presented languages.
- **Result, Go:** heard the control's name correct (*"Copy Go implementation to clipboard"*),
  then the spoken outcome **"Copied Go implementation"**; the VO rectangle stayed on the button,
  and focus stayed on the control.
- **Result, Java:** heard **"Copied Java implementation"** with the name correct
  (*"Copy Java implementation to clipboard"*).
- **Retail re-check (rectangle-desync fix):** PASS on the Go run — the owner reported the VO
  rectangle stayed on the button after activation, the observation the geometry contract could
  not make on its own. (The Java report covered the heard outcome and name.)

This closes Residue item 1 and the *Remaining human step*: the Req 4.4 announcement is now
directly observed by hearing, not inferred from the accessibility tree, and task 4.3 is complete.
Residue item 2 (a human glance at the third-theme captures for accent perception) was not
performed and is not blocking: colour is never the sole carrier of outcome (Reqs 3.2, 4.5), and
all theme/contrast rows are closed numerically above.
