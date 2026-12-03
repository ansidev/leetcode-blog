# Research & Discovery Log

## Summary

Discovery type: **light** (extension / config change to an existing build pipeline). Scope was the
production CSS pipeline: which stage drops the Tailwind Typography rules, what removing that stage
costs, and whether removal loses anything else.

All measurements below were produced in this worktree (branch `LCB-1`, base `0b34080`) with
`pnpm build` on Node 24.22.3 / pnpm 12.25.1, dependencies installed offline from the committed
lockfile, `.env.local` supplying `ASTRO_BASE_URL=http://localhost:4321`. The comparison build
temporarily commented out `purgecss()` in `astro.config.mjs`; that edit was reverted and the
worktree is clean.

## Research Log

### Topic 1 — Where the prose rules disappear

- **Source**: `pnpm build`, then counting over `dist/_astro/AppLayout.<hash>.css`.
- **Finding**: With `purgecss()` in the integration list the stylesheet contains **0** occurrences
  of `prose :where` and 6 distinct `.prose` selectors. Without `purgecss()` it contains **89**
  occurrences and 91 distinct `.prose` selectors.
- **Implication**: The loss is entirely attributable to the PurgeCSS stage, not to Tailwind, Astro
  CSS bundling, or the typography plugin configuration.

### Topic 2 — Which rules return and whether they are the expected ones

- **Source**: per-selector grep over both stylesheets.
- **Finding**: Without PurgeCSS the stylesheet contains `:where(p)`, `:where(pre)`, `:where(code)`,
  `:where(h1)`, `:where(h2)`, `:where(h3)`, `:where(h4)`, `:where(ul)`, `:where(ol)`,
  `:where(blockquote)`, `:where(table)`, `:where(strong)`, `:where(a)` — one rule each — plus the
  `not-prose` escape-hatch guard and the project's checklist markers (`a.new`, `li:has(>a.new)`,
  `::marker`).
- **Finding**: Neither stylesheet contains `:where(sup)` or `:where(sub)`. Tailwind Typography 0.5
  emits no rule for those elements at all, so the issue's claim that `<sup>`/`<sub>` "lose prose
  styling" is inaccurate — they only ever inherited the surrounding prose text styling.
- **Implication**: Acceptance criteria cover the elements the plugin actually emits rules for;
  tables were substituted for sup/sub. Sup/sub need no work.

### Topic 3 — Cost of removal

- **Source**: file size and `gzip -9` over both stylesheets.
- **Finding**: 25,665 B raw / 4,757 B gzip with PurgeCSS; 40,044 B raw / 6,733 B gzip without.
  Delta **+14,379 B raw (+56%) / +1,976 B gzip (+42%)**. Both outputs are single-line minified, so
  `astro-compress` continues to own minification.
- **Implication**: The issue's "~8 KB" estimate understates the raw cost by roughly 6 KB, and the
  figure that reaches readers (gzip) grows by ~2 KB. Still small against unstyled primary content.
  Requirement 4 asks for these numbers to be recorded rather than capped.

### Topic 4 — Regression check for class rules

- **Source**: selector extraction from both stylesheets (declaration-block selectors only), set
  comparison.
- **Finding**: 90 class selectors with PurgeCSS, 128 without. **Lost: 0.** Gained: 38
  (`inline-flex`, `h-full`, `w-full`, `z-50`, `top-0`, `md:px-7`, `xl:px-0`, `badge-outline`, …).
  None of the 38 gained classes appears in a `class="..."` attribute in the built HTML — they are
  rules for classes this site does not use, so PurgeCSS's remaining value is limited to trimming
  rules nobody references.
- **Implication**: Removal is a strict superset for class selectors in this build; Requirement 3.3
  ("retain every class rule the previous build emitted") is satisfiable by construction.

### Topic 5 — Blast radius of the dependency

- **Source**: `grep -rn "purgecss"` across source and config; `netlify.toml`.
- **Finding**: `astro-purgecss` is referenced in exactly two files: `astro.config.mjs` (import +
  integration entry) and `package.json` (dependency). No script, Netlify hook, or source file uses
  it.
- **Finding (out of scope, recorded for awareness)**: `netlify.toml` pins `NODE_VERSION = "18"`
  while the repository's types target Node 24 and local builds run Node 24. Pre-existing and
  unrelated to this feature; not changed here.

### Topic 6 — Why the other two candidate remedies were rejected

- **Source**: issue LCB-1 evidence, plus Topic 3 measurement.
- **Finding**: `purgecss({ dynamicAttributes: ['class'] })` restores only 52 of 89 rules per the
  issue's reproduction — an incomplete fix that keeps the PurgeCSS stage and its safelist debt.
  Pinning `purgecss@5` via pnpm `overrides` restores behaviour by freezing a transitive dependency
  two majors behind, and silently breaks again on the next Astro bump.
- **Implication**: Removing the integration is the only option that removes the cause instead of the
  symptom.

## Architecture Pattern Evaluation

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Remove `astro-purgecss` integration and dependency | Removes the cause; all 89 rules return; no safelist to maintain; zero class rules lost | +14.4 KB raw / +2.0 KB gzip delivered bytes | **Chosen** |
| Keep PurgeCSS, add `dynamicAttributes: ['class']` | Smaller bundle; minimal config diff | Restores only 52/89 rules; keeps a stage that mis-resolves pseudo-class guards; future typography bumps can re-break | Rejected |
| Pin `purgecss` 5.x via pnpm `overrides` | Restores previous behaviour exactly | Fragile transitive pin; masks root cause; breaks on the next dependency bump | Rejected |
| Hand-write the missing prose CSS | No new bytes from Tailwind utilities beyond what is needed | Duplicates the typography theme already configured in `tailwind.config.cjs`; drifts from upstream | Rejected |

## Design Decisions

- **Remove the purge stage rather than configure it.** The stage's only remaining benefit is
  trimming class rules for classes the HTML never uses; that benefit is smaller than the correctness
  risk it introduces (it already mis-resolves a guard shape the typography plugin emits by design).
- **Remove the dependency too, not just the integration call.** Leaving `astro-purgecss` in
  `package.json` leaves a stage one config line away from returning, with no test to catch it.
- **Keep `astro-compress`.** It owns minification (verified: both builds emit single-line CSS) and is
  unrelated to selector resolution.
- **Record measurements in the change description, not the code.** No build-time guard is added
  (declined in discovery); the numbers live in Requirement 4's record so a reviewer can judge them.
- **Do not touch style sources.** All 89 rules already exist upstream of the purge stage; nothing in
  `src/styles/` or `tailwind.config.cjs` needs to change.

## Risks

- **Bundle growth is delivered to every reader.** Measured +1,976 B gzip on the layout stylesheet.
  Mitigation: recorded explicitly (Requirement 4) and reviewed, not silently accepted.
- **A similar silent loss could recur with any future CSS post-processor.** Mitigation: recorded as
  a revalidation trigger and in the `research.md` log; no automated guard is added by this spec.
- **Local-only verification depends on `.env.local`.** `astro.config.mjs` exits without
  `ASTRO_BASE_URL`; the file is gitignored. Mitigation: the spec's verification steps state the
  requirement, and CI/Netlify already inject the variable.

## Synthesis Outcomes

- **Generalizations**: Requirements 1 and 2 describe the same underlying promise (the build must emit
  what the typography layer generates) from operator and reader viewpoints. One design decision —
  remove the stage that discards generated rules — satisfies both; no separate component is
  warranted.
- **Build vs adopt**: Adopted (removal of a stage) over building a safelist or a custom purge
  replacement. A safelist is a maintained artifact with no owner here, and a hand-rolled CSS minifier
  already exists in the toolchain (`astro-compress`).
- **Simplifications**: No new component, module, script, or test harness. The design collapses to a
  two-line config edit, one manifest edit, one lockfile regeneration, and a measurement record.
