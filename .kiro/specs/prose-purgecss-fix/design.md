# Design Document

## Overview

The production stylesheet is produced by a pipeline in which one stage (`astro-purgecss`) discards
stylesheets rules it cannot resolve, including every Tailwind Typography rule guarded by the
`not-prose` escape hatch. This design removes that stage and the dependency behind it, leaving
Astro's CSS bundling, Tailwind's generation, and `astro-compress`'s minification untouched.

The whole change is one build-configuration edit, one dependency-manifest edit, one lockfile
regeneration, and a recorded before/after size measurement. No runtime code, style source, or
component changes.

## Goals / Non-Goals

- **Goals**: 89 prose-scoped rules present in the production stylesheet; solution pages typeset in
  both themes; zero class-rule loss; lint and type-check green; size delta recorded.
- **Non-Goals**: adding a regression guard, changing the typography theme, changing non-CSS asset
  compression, or auditing builds other than the single production layout stylesheet.

## Boundary Commitments

- **Owns**:
  - The list of post-processing integrations applied to the production CSS asset
    (`astro.config.mjs`).
  - The dependency set that supplies those integrations (`package.json`, `pnpm-lock.yaml`).
  - The recorded before/after size measurement for the emitted stylesheet.
- **Does not own**:
  - Which rules Tailwind and its typography plugin generate (`src/styles/app.css`,
    `tailwind.config.cjs`, `postcss.config.mjs`).
  - CSS bundling and asset naming (Astro core).
  - Minification and non-CSS asset compression (`astro-compress`).
- **Dependency direction**: build configuration may reference toolchain packages; no source file may
  import or depend on build configuration. `src/**` is upstream-agnostic of `astro.config.mjs`.

## Out of Boundary

- `src/styles/**`, `tailwind.config.cjs`, `postcss.config.mjs` — no styling edits; the rules already
  exist before the removed stage runs.
- Content, layouts, and components — the defect is a stylesheet-emission problem, not a markup
  problem.
- `astro-compress` configuration, HTML/JS/image compression, and emitted assets other than the
  stylesheet's content and size.
- `netlify.toml`'s `NODE_VERSION = "18"` pin, a pre-existing mismatch with the local Node 24 toolchain
  recorded in `research.md` but not owned by this spec.
- Any automated build-output guard, changelog fragment, or replacement purge tool.

## Allowed Dependencies

| Dependency | Direction | Role |
| --- | --- | --- |
| Astro 6.4.8 core | toolchain → config | Bundles the output, bundles the CSS asset |
| `@tailwindcss/vite` / `@tailwindcss/postcss` / `@tailwindcss/typography` | toolchain → config | Generate the rules that must survive |
| `astro-compress` | toolchain → config | Final minification; must remain in the integration list |
| pnpm 12 | toolchain | Regenerates `pnpm-lock.yaml` when the dependency is dropped |

Removing `astro-purgecss` must not cascade into any of the above.

## Revalidation Triggers

- Any CSS post-processor is reintroduced into the integration list (PurgeCSS, cssnano with
  `discardUnused`, or a custom plugin): this design must be re-reviewed, and any such stage needs a
  safelist covering the `not-prose` guard shape.
- `@tailwindcss/typography` changes the escape-hatch guard emitted on prose rules.
- An Astro major bump changes CSS bundling or splitting, invalidating the single-stylesheet
  assumption the measurement is taken against.
- Requirement 3.3's "no class rule lost" guarantee is re-measured whenever the HTML class surface
  grows substantially (a purge stage would then have real value and its removal should be
  reconsidered).

## Architecture

### Build Pipeline (after this change)

```mermaid
flowchart LR
    A[src/styles/*.css<br/>+ tailwind.config.cjs] --> B[Tailwind v4<br/>generates utilities + prose rules]
    B --> C[Astro CSS bundling<br/>AppLayout.hash.css]
    C --> D[astro-compress<br/>minify]
    D --> E[dist/_astro/*.css<br/>89 prose :where rules]
```

The removed stage sat between bundling and compression:

```mermaid
flowchart LR
    A[Astro CSS bundling] --> X{{astro-purgecss<br/>REMOVED}} --> B[astro-compress]
```

Rationale and measurements for the removal: `research.md` Topics 1–6.

## Components and Interfaces

### BuildConfiguration

- **Responsibility**: Declare which integrations post-process the build output.
- **Contract**: `integrations` array contains `partytown`, `sitemap`, `compress` — and no stylesheet
  purging stage. The `astro-purgecss` import is absent.
- **Location**: `astro.config.mjs`

### DependencyManifest

- **Responsibility**: Declare the packages the build may use.
- **Contract**: `dependencies` does not contain `astro-purgecss`; the lockfile resolves without it;
  `pnpm install --frozen-lockfile` succeeds.
- **Location**: `package.json`, `pnpm-lock.yaml`

### MeasurementRecord

- **Responsibility**: Carry the before/after evidence that Requirement 4 demands, and the pre-change
  baseline the verification tasks compare against.
- **Contract**: A reviewer can read, for both builds, the raw and gzip byte counts of
  `dist/_astro/AppLayout.<hash>.css` produced by the same `pnpm build` invocation and measurement
  method. The baseline is captured **before** the build configuration changes: archived stylesheet
  artifact, its class-selector set, its raw/gzip byte counts, and the build's warning output. Once
  the configuration changes, the pre-change build can no longer be reproduced from the working
  tree, so the baseline must exist as an artifact (outside the repository) or as recorded content
  in `research.md` before task work starts. Baseline figures are captured in `research.md` Topic 3
  and Topic 4; the change description repeats them with the post-change measurement.
- **Location**: change description / PR body, backed by `research.md` plus a local archived artifact

## Data Models

None. This feature introduces no persistent or shared data shape.

## Error Handling

- **Build fails after removal** → the removed dependency is not the cause of a build error; inspect
  the first failing stage (Tailwind plugin resolution, then compress) before reintroducing anything.
- **A prose rule is still missing after removal** → do not re-add PurgeCSS; the loss is then upstream
  in Tailwind generation, which is out of this spec's boundary and requires returning to design.
- **A class rule is lost after removal** → this contradicts the verified superset measurement; treat
  it as a spec gap and stop rather than patching with a safelist.
- **`pnpm install` refuses the lockfile** → regenerate the lockfile with the package manager rather
  than hand-editing it.

## File Structure Plan

| File | Action | Responsibility |
| --- | --- | --- |
| `astro.config.mjs` | modify | Drop the `astro-purgecss` import and its `purgecss()` entry from `integrations` |
| `package.json` | modify | Remove the `astro-purgecss` dependency entry |
| `pnpm-lock.yaml` | modify | Regenerate so the removed dependency and its transitive tree disappear |
| `.kiro/specs/prose-purgecss-fix/{brief,requirements,design,research,tasks}.md`, `spec.json` | created | Spec artifacts (this document set) |
| `.kiro/settings/templates/specs/*` | created | Kiro spec templates scaffolded so future specs run without a missing-template warning |

No file under `src/` or any other configuration file is modified.

## Testing Strategy

- **Unit**: not applicable — the repository has no unit-test harness, and the change contains no
  logic. Adding a harness is explicitly out of boundary.
- **Build assertion (integration)**: after `pnpm build`, assert on the emitted
  `dist/_astro/AppLayout.*.css`:
  - `grep -c 'prose :where'` ≥ 89 (Requirement 1.1, 1.2);
  - `:where(p)`, `:where(pre)`, `:where(code)`, `:where(h1)`, `:where(h2)`, `:where(h3)`,
    `:where(h4)`, `:where(ul)`, `:where(ol)`, `:where(blockquote)`, `:where(table)` each present
    (Requirement 1.1);
  - the `not-prose` guard string still present (Requirement 1.3);
  - the asset remains a single-line minified file (Requirement 1.4);
  - `a.new`, `li:has(>a.new)`, `::marker` still present (Requirement 3.2);
  - class-selector set is a superset of the pre-change build's set (Requirement 3.3);
  - raw and gzip byte counts recorded (Requirement 4).
- **Quality gates**: `pnpm lint` (Requirement 5.1) and `pnpm lint:ts` (Requirement 5.2) pass; the
  build completes without new warnings (Requirement 5.3).
- **Manual / visual**: `pnpm preview`, open `/0231-power-of-two/` (contains inline `<code>`, `<sup>`,
  `<pre>`) in light and dark theme, confirming heading scale, paragraph spacing, list markers,
  inline-code background/padding/radius, and the `#0d1117` code-block background (Requirement 2.1–2.6).
  Open a listing page and the home page to confirm Requirement 3.1 and 3.4.

## Requirements Traceability

| Requirement | Satisfied by |
| --- | --- |
| 1.1 | BuildConfiguration — removal of the purging stage; verified by per-selector build assertion |
| 1.2 | BuildConfiguration — measured 89 occurrences after removal |
| 1.3 | BuildConfiguration — typography's generated guard reaches the output unmodified |
| 1.4 | Allowed Dependencies — `astro-compress` remains the minifier; single-asset bundling unchanged |
| 2.1 | BuildConfiguration — `:where(h1)`–`:where(h4)` rules reach the browser |
| 2.2 | BuildConfiguration — `:where(p)`, `:where(ul)`, `:where(ol)` rules reach the browser |
| 2.3 | BuildConfiguration — `:where(code)` rule plus `tailwind.config.cjs` code tokens now apply |
| 2.4 | BuildConfiguration — `:where(pre)` rule plus `--tw-prose-pre-bg: #0d1117` now applies |
| 2.5 | BuildConfiguration — `:where(table)` rule reaches the browser |
| 2.6 | BuildConfiguration — prose rules use `var(--color-style-*)` tokens, so both themes resolve |
| 3.1 | Out of Boundary — header, theme selector, and badges live outside the removed stage's effect |
| 3.2 | Testing Strategy — checklist marker selectors asserted present after the change |
| 3.3 | Research Topic 4 — class-selector superset verified (0 lost, 38 regained) |
| 3.4 | MeasurementRecord + Testing Strategy — listing and home pages checked in preview |
| 4.1 | MeasurementRecord — raw and gzip figures restated in the change description |
| 4.2 | MeasurementRecord — both sides produced by `pnpm build` and the same counting method |
| 4.3 | MeasurementRecord — figures are review input; no threshold in the design or gates |
| 5.1 | Testing Strategy — `pnpm lint` gate |
| 5.2 | Testing Strategy — `pnpm lint:ts` gate |
| 5.3 | Testing Strategy — clean build-output check for new warnings |

## Risks and Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Delivered CSS grows by ~2 KB gzip | Slower first paint for every reader | Requirement 4 records exact figures; reviewed rather than assumed |
| A future post-processor silently drops rules again | Recurrence of this defect | Recorded as a revalidation trigger and in `research.md`; candidates must safelist `not-prose` |
| Lockfile regeneration pulls unrelated updates | Noisy diff, hidden dependency changes | Regenerate with the package manager and confirm the diff removes only `astro-purgecss` and its transitive deps |
| Local build cannot run without `.env.local` | Verification unavailable in a fresh clone | `ASTRO_BASE_URL` documented in the verification steps; CI/Netlify inject it |
| Reviewer cannot judge the size cost | Removal accepted on faith | Baseline and post-change numbers both recorded in `research.md` and the change description |

## Rollout

Single commit on branch `LCB-1`: config edit, manifest edit, regenerated lockfile. No migration, no
feature flag, no staged rollout — the change is stateless and takes effect on the next deploy. Rollback
is reverting the commit, which restores the previous (defective) emission.
