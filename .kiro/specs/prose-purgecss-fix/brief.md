# Brief: prose-purgecss-fix

Issue: **LCB-1** — `fix(styles): Tailwind Typography prose rules are stripped by PurgeCSS in production build`

## Problem

Readers of published solutions get unstyled post content in the production build. Every Tailwind
Typography rule that targets an element *inside* `.prose` is missing from the emitted CSS, so
headings, paragraphs, lists, blockquotes, inline `<code>`, `<pre>` blocks, and tables render as
browser defaults. Page chrome (header, theme selector, badges, checklist markers) still looks
correct, which makes the breakage read as "the markdown is broken" rather than "the stylesheet is
broken". Anyone landing on a solution page — the site's primary content — sees the defect; it is
invisible on listing pages and in `astro dev`.

The issue also lists `<sup>`/`<sub>` as losing prose styling. Verified during discovery: Tailwind
Typography 0.5 emits no `:where(sup)`/`:where(sub)` rule in either build, so sup/sub never had
dedicated prose styling — they only inherit the surrounding prose text styling. The recorded
acceptance criteria therefore cover tables instead of sup/sub, which is what the emitted rules
actually promise.

## Current State

`astro.config.mjs` runs `purgecss()` (`astro-purgecss@6.0.1` → `purgecss@8.0.0`) before
`compress()`. Tailwind Typography emits each element rule guarded by an escape hatch:
`:not(:where([class~="not-prose"], [class~="not-prose"] *))`. PurgeCSS 8 resolves the `class`
attribute selector inside that `:not(:where(...))` instead of treating the pseudo-class parent as
opaque, finds no element carrying `not-prose`, and classifies the whole selector as unused. No
element in the generated HTML uses `not-prose`, so all 89 typography element rules are removed.
`astro-purgecss` supplies no default safelist for this. The regression arrived with the Astro 6
upgrade, which pulled PurgeCSS 8 in place of 5.x; under 5.x the selectors were retained.

### Reproduced in this worktree (branch `LCB-1`, base `0b34080`, deps installed from lockfile)

Command: `pnpm build`, then measurement over `dist/_astro/AppLayout.<hash>.css`.

| Measurement | With `purgecss()` (current) | Without `purgecss()` | Delta |
| --- | --- | --- | --- |
| `prose :where` occurrences | **0** | **89** | +89 |
| distinct `.prose` selectors | 6 | 91 | +85 |
| `:where(p)` / `:where(pre)` / `:where(code)` / `:where(h1)` / `:where(table)` | 0 each | 1 each | restored |
| CSS file size, raw | 25,665 B | 40,044 B | **+14,379 B** |
| CSS file size, gzip -9 | 4,757 B | 6,733 B | **+1,976 B** |
| class selectors present | 90 | 128 | **0 lost**, 38 regained (all unused in this build) |
| checklist rules `a.new`, `li:has(>a.new)`, `::marker` | present | present | unchanged |
| output still single-line minified | yes | yes | minification is not PurgeCSS's job |

Two findings that correct the issue text:

1. The bundle cost of removal is **~14 KB raw / ~2 KB gzip**, not the "~8 KB" estimated in the
   issue. It is still small relative to correctness, but the spec records real numbers.
2. Removing PurgeCSS loses **zero** class selectors in this build. It is a strict superset:
   the 38 rules it restores are class rules unused by the current HTML, so there is no utility
   regression to trade against, and minification is unaffected.

## Desired Outcome

`pnpm build` emits a stylesheet that contains the typography rules, `/0231-power-of-two/` renders
with real prose typography in light and dark themes, nothing else changes appearance, and lint
still passes. The build loses a dependency that silently corrupts output.

## Approach

**Remove `astro-purgecss`** (and the now-unused dependency) rather than trying to configure it.

- Tailwind v4 generates only used utilities, so the integration's remaining value is purging
  classes this project's HTML never references — worth ~14 KB raw / ~2 KB gzip, at the cost of
  silently dropping selectors it cannot resolve.
- `dynamicAttributes: ['class']` restores only 52 of 89 rules (per the issue's own measurement):
  a partial fix that hides the defect class rather than removing the cause.
- Pinning `purgecss@5` via pnpm `overrides` masks the regression and breaks again on the next
  dependency bump.

Rejected alternatives and their evidence are recorded in the spec's design and research log.

## Scope

- **In**: `astro.config.mjs` (drop the integration), `package.json` + `pnpm-lock.yaml` (drop the
  now-unused dependency), and a recorded before/after CSS size measurement.
- **Out**: content, components, `tailwind.config.cjs`, `postcss.config.mjs`, and the style
  sources — no styling changes are needed once the rules survive the build.

## Boundary Candidates

- Build configuration (`astro.config.mjs`, dependency manifest) — the entire code change.
- Verification — build-output assertions plus a manual light/dark visual check.

## Out of Boundary

- Rewriting the typography theme or moving prose styles into hand-written CSS.
- Replacing `astro-compress` or changing HTML/JS/asset compression.
- Adding a permanent build-time guard test that asserts `prose :where` survives (considered and
  declined in discovery; would need new test infrastructure this repo does not have).
- Changie changelog fragment (declined in discovery; release tooling owns `CHANGELOG.md`).
- Fixing whatever else PurgeCSS may silently drop on other routes — only the single emitted
  stylesheet exists today, and it is measured here.

## Upstream / Downstream

- **Upstream**: Astro 6.4.8 build pipeline, Tailwind v4 via `@tailwindcss/vite` and
  `@tailwindcss/postcss`, `@tailwindcss/typography@0.5.x` plugin registered in `src/styles/app.css`,
  `astro-compress` final asset compression.
- **Downstream**: any future addition of a CSS post-processor must account for this incident; a
  reintroduced purge stage needs a safelist for `not-prose` guards.

## Existing Spec Touchpoints

- **Extends**: none — first spec in this repository (`docs/`/`.kiro/specs/` were empty).
- **Adjacent**: `src/styles/*` and `tailwind.config.cjs` styling conventions; touched only if
  verification shows a rule still missing.

## Constraints

- Astro 6.4.8, pnpm 12, Node 24 (mise-managed); deps install offline from the committed lockfile.
- `.env.local` with `ASTRO_BASE_URL` is required for a build (`astro.config.mjs` exits without it);
  the file is gitignored, so CI/production supply it from the environment.
- Verified evidence above was produced with `pnpm build` in this worktree; the temporary
  `purgecss()` disable used for the comparison was reverted and the worktree is clean.
