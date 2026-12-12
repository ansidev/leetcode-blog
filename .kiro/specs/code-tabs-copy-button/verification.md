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
