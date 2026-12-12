# Research & Discovery Log

## Summary

The copy control is a small extension of the LCB-3 tab viewer island. Discovery stayed close to the
existing implementation: the island already holds each tab's unmodified `content`, so no resolver or
data-contract work is needed. The two real unknowns were (a) how the clipboard falls back outside
secure contexts and (b) whether a new `src/utils/*.ts` module would clear the repository's lint and
type gates. Both were checked directly in the worktree before settling the design.

Feature classification: **Simple Addition** on an existing system — quick pattern check in main
context, no sub-agent dispatch, no external research beyond the platform clipboard APIs already known
to the design.

## Research Log

### Tab viewer contract and current markup

- **Source**: `src/components/CodeTabs.vue`, `src/components/post/CodeTabs.astro`,
  `src/types/solution.ts`.
- **Finding**: The island receives `tabsJson` (a serialized `SolutionCodeTab[]`) and `identifier`.
  Each tab already carries `content` (unmodified source) and `highlightedHtml`. The root element is
  `.not-prose code-tabs`; today the root child is the `role="tablist"` element itself, and the panels
  follow it. `selectTab()` only assigns `selectedIndex`.
- **Implication**: The copy control reads `tabs[selectedIndex].content` at activation time and never
  touches the DOM or the resolver. The header has to be restructured so the button is a sibling of
  the tablist, not a child of it.

### ARIA tabs pattern and the non-tab child

- **Source**: The existing tablist already implements roving tabindex (`tabindex` 0 on the selected
  tab, -1 elsewhere) and keyboard handling.
- **Finding**: `role="tablist"` expects `tab` children; adding a `copy` button inside it would break
  the pattern and screen-reader navigation of the tab set.
- **Implication**: Wrap the tablist in a header container and place the button after it. The button
  then also follows the tablist in DOM order, which satisfies the focus-order requirement without a
  `tabindex` override.

### Lint and type coverage of `src/**/*.ts`

- **Source**: `npx eslint src/utils/solutions.ts` (exit 0) and a probe file
  `src/utils/__probe.ts` containing `export interface` and a type annotation (only the quote rule
  fired, no parse error).
- **Finding**: Files under `src/utils/` are linted with TypeScript syntax understood, and
  `tsc --noEmit` covers `src/**`. `eslint.config.js` does not enable `@typescript-eslint/no-deprecated`.
- **Implication**: A new `src/utils/clipboard.ts` clears `pnpm lint` and `pnpm lint:ts`, so the
  clipboard mechanics can live outside the SFC instead of bloating a presentational component.

### Clipboard availability outside secure contexts

- **Source**: Platform API behaviour (`navigator.clipboard` is only exposed in secure contexts);
  repository context (Astro dev/preview over plain HTTP on a LAN address is a realistic way this site
  is viewed while authoring).
- **Finding**: The modern API may be absent (not merely rejecting) and may reject on permission.
  `document.execCommand('copy')` remains the only broadly available alternative and needs a
  selected, non-hidden text field to operate on.
- **Implication**: The writer tries the modern API when present, falls back to a temporary textarea
  on absence *or* rejection, and reports the real outcome. Focus and scroll must be restored because
  the fallback moves focus.

### Icon source

- **Source**: `src/components/Icon.astro` (Bootstrap Icons via `@iconify-json/bi`), and the installed
  package's `icons.json` for `clipboard`, `clipboard-check`, `clipboard-x`.
- **Finding**: The icon font/set is a build-time dependency whose JSON is large; the site's own icon
  component is Astro-only and unusable inside a Vue island.
- **Implication**: Copy the three glyph bodies into the SFC template at implementation time (MIT,
  same icon family as the rest of the chrome). No runtime import, no bundle growth, consistent look.

### Theme tokens available for the control

- **Source**: `src/styles/color_light.css`, `src/styles/color_dark.css`, `src/styles/color_base.css`,
  and the `color-mix()` approach already used in `CodeTabs.vue`.
- **Finding**: `--color-style-primary-text`, `--color-site-bg`, and `--color-primary` exist in every
  theme; `--c-leetcode-easy` and `--c-leetcode-hard` are theme-scoped status colors already used for
  difficulty badges. The site has no neutral border/text token, which is why the existing styles mix
  against the text token.
- **Implication**: The control reuses the same mixing recipe as the tabs, with the two status colors
  as optional accent for confirmed and failed states. The label text, not the color, carries meaning.

### Quality gates and environment prerequisites

- **Source**: `package.json` scripts, `astro.config.mjs`, `dotenv.config.ts`, the LCB-3 spec's
  environment note, and a clean worktree with no `node_modules` and no `.env.local`.
- **Finding**: `pnpm lint` = `eslint .` + `astro check` + `tsc --noEmit`; `astro.config.mjs` exits
  non-zero unless `ASTRO_BASE_URL` is set, which `dotenv.config.ts` reads from an uncommitted
  `.env.local`. Dependencies install from the existing lockfile (`pnpm install --frozen-lockfile`,
  ~4s). There is no test runner.
- **Implication**: Verification requires a local `.env.local` (never committed) and a browser pass;
  no new tooling is introduced (Requirements 6.4, 6.5).

## Architecture Pattern Evaluation

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Clipboard logic inline in `CodeTabs.vue` | One file changed; no new module | Mixes presentational rendering, feedback state, and browser fallback in a component that is already ~230 lines | rejected |
| Clipboard logic in `src/utils/clipboard.ts`, feedback state in the SFC | Browser APIs isolated and type-checked by `tsc`; SFC keeps rendering and state; mirrors existing `src/utils/solutions.ts` convention | One additional file | chosen |
| Generic composable (`useClipboard`) | Reusable across future components | Only one consumer today; speculative abstraction with no second use case | rejected |
| Third-party clipboard library | Handles edge cases | New runtime dependency, violates Requirement 6.4 | rejected |

## Design Decisions

- **Single control in the header, outside the tablist**: satisfies Requirement 1.5 (one control) and
  4.3 (focus order) without breaking the ARIA tabs pattern.
- **Copy the active tab's raw `content`**: byte-identical to the stored file (1.2) and immune to the
  token-splitting of `highlightedHtml`.
- **Modern API first, textarea fallback on absence *or* rejection**: 2.1 and 2.2 both hold; the writer
  always reports the true outcome so the UI can never claim a false success.
- **Feedback as a three-state machine with one timer handle**: clearing in `selectTab`, before a new
  attempt, and on unmount covers 3.1–3.5 with a single mechanism.
- **Stable accessible name plus a dedicated status region**: `aria-label` names the action and the
  active language; the visible label and a visually hidden `role="status"` region carry the outcome,
  so screen readers hear the result without the button being renamed (4.1, 4.4).
- **Reserved inline size for the longest label**: prevents the header from reflowing when the label
  swaps, which otherwise reads as a layout jump and can shift the tabs sideways (5.4).
- **Icon bodies inlined from the existing icon set**: consistent chrome with zero bundle cost.

## Risks

- **Deprecated fallback**: if `document.execCommand` disappears, non-secure contexts lose copying. The
  design confines it to one module and the UI reports failure rather than pretending, so the failure
  is honest and localized.
- **Feedback timer ownership**: a stray timer can leave "Copied" on screen; mitigated by a single
  handle cleared in three places.
- **No `.vue` type checking**: SFC mistakes reach the browser unchecked. Mitigated by keeping the
  risky browser work in the `.ts` module and by the manual verification matrix.
- **iOS Safari fallback limits**: selecting a temporary textarea can be unreliable on old iOS
  versions, so the fallback may report failure there; acceptable because the failure is announced and
  the modern API covers current iOS.

## Synthesis Outcomes

- **Generalizations**: the existing `color-mix()` styling recipe and the `.not-prose` isolation are
  reused rather than re-derived; no new styling system, tokens, or spacing scale.
- **Build vs adopt**: build the ~40-line clipboard writer; no library, no composable.
- **Simplifications**: no copy-all, no per-tab controls, no icon dependency, no automatic clipboard
  history, no new tests infrastructure. The feature is one modified SFC plus one new utility module.
