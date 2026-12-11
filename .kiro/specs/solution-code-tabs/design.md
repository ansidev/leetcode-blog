# Design Document

## Overview

This feature puts a tabbed code viewer on solution pages. A problem's committed language
implementations — one file per language in the static store owned by `solutions-source-files` — are
resolved into a typed tab array while Astro builds the page, highlighted at build time with Shiki's
CSS-variables theme, and rendered inside a Vue 3 single-file component that is hydrated with
`client:visible`. The component owns only presentation and tab state: an ARIA tab set with roving
`tabindex`, arrow/Home/End key handling, and one visible code panel at a time. Colors arrive as CSS
custom properties declared per theme, so switching the blog theme recolors the viewer through the
cascade without a reload and without touching the selected tab. Nothing is fetched, compiled, or
executed at runtime; every implementation's source is present in the served HTML.

The change is additive: one new type module, one new build-time resolver, one new Vue SFC, one new
token stylesheet, and four wiring edits (Vue integration, ESLint for `.vue`, the `*.vue` type
declaration, and the page that renders posts).

## Goals / Non-Goals

- **Goals**: One tab per implemented language in Go → Java → Python order; exactly one visible
  implementation; keyboard and screen-reader access; syntax-highlighted, theme-aware source that is
  present in the built HTML; graceful absence when implementations are missing, partial, or blank;
  unchanged rendering for posts that do not opt in; `lint:js`, `lint:ts`, and `build` green.
- **Non-Goals**: The store's layout, naming, and seeded content; post scaffolding, the
  content-collection schema, and problem-list data; more than one file per language per problem;
  compiling or running implementations; deep links or remembered language selection; copy, download,
  and "open in new tab" actions; type-checking `.vue` files.

## Boundary Commitments

- **Owns**:
  - The resolution contract that turns a problem identifier into an ordered array of language tabs
    (`src/utils/solutions.ts`, `src/types/solution.ts`).
  - The highlighter configuration and the theme variable namespace the highlighted markup depends on
    (`src/styles/code_tokens.css`).
  - The viewer's markup, tab state, keyboard behavior, ARIA wiring, and theme-aware chrome
    (`src/components/CodeTabs.vue`).
  - The inline authoring entry point that resolves a post's tabs and mounts the viewer where the
    author placed it (`src/components/post/CodeTabs.astro`).
  - The build-time tooling that lets `.vue` participate in the existing gates: Vue integration,
    ESLint flat config for `.vue`, and the ambient `*.vue` declaration.
- **Does not own**:
  - Which solution files exist, what they are named, and what they contain — that contract belongs to
    `solutions-source-files` and is consumed read-only here.
  - Post frontmatter, the content-collection schema, and how articles are authored or scaffolded.
  - The blog's theme definitions, palette values, or the theme-switching mechanism
    (`src/styles/theme*.css`, `src/styles/color_*.css`, `ThemeSelector.astro`).
  - Article typography and the `.prose` rules (`src/styles/style.css`, `tailwind.config.cjs`).
  - Type-checking of `.vue` sources (`vue-tsc` remains excluded — TS 6.x incompatibility).
- **Dependency direction**: `types` → `utils` (build-time) → `pages` (composition root) → `components`
  (presentation). The component imports only the type contract, never `src/utils/solutions.ts`
  (which touches `node:fs`), so no build-time module reaches the client bundle. Styles flow
  downward: `code_tokens.css` is imported by `app.css` and read by the highlighted markup; no source
  file reads build configuration.

## Out of Boundary

- `public/leetcode-solutions/**` — the store's layout, filenames, and seeded content are not modified,
  and no `.java`/`.py` files are committed by this spec.
- `src/content/leetcode-solutions/*.md` frontmatter and the Zod schema in `src/content.config.ts` — the
  schema is unchanged; only the loader glob widens to accept `.mdx` alongside `.md`.
- Rewriting existing `.md` posts into `.mdx` — a post is converted only when its author wants the
  viewer inline, and `.md` posts keep rendering exactly as today.
- `src/styles/theme.css`, `src/styles/color_*.css`, `src/styles/theme_*.css`,
  `theme.config.cjs` — theme definitions are read, not edited.
- `src/styles/style.css`, `tailwind.config.cjs`, `postcss.config.mjs` — article typography is not
  retuned; the viewer isolates itself with `not-prose` instead.
- Adding a test runner, a `test` script, or CI test steps — the repository has none and this spec does
  not introduce them.
- `vue-tsc`, SFC type-checking, and any change to the `lint:ts` script's composition.
- Copy-to-clipboard, download, line numbers, line-range linking, deep links, remembered language.

## Allowed Dependencies

| Dependency | Direction | Criticality | Role |
| --- | --- | --- | --- |
| Astro 6.4.8 core (`astro:content`, `render`, `client:visible` SSR) | build → page | P0 | Enumerates solution posts, renders islands server-side at build time |
| `node:fs/promises`, `node:path` | resolver → Node runtime | P0 | Read the solution store during the build |
| Shiki 3 (`shiki`, `shiki/core`) | resolver → build | P0 | Build-time highlighting with `createCssVariablesTheme` |
| `@astrojs/vue` 6.x + `vue` 3.5.x | build → config | P0 | Renders and hydrates the `.vue` island |
| `eslint-plugin-vue` 10.x + `vue-eslint-parser` 10.x | toolchain → lint | P0 | Makes `lint:js` cover `**/*.vue` |
| `@astrojs/mdx` 6.x + the widened content glob | build → config | P0 | Lets authors place the component anywhere in a post body |
| `src/content/leetcode-solutions` collection (`entry.id`) | page → page | P0 | Provides the problem identifier |
| `public/leetcode-solutions/<identifier>/<identifier>.<ext>` | resolver → store | P0 | The read-only data source (owned by `solutions-source-files`) |
| Tailwind v4 + `@tailwindcss/typography` (`not-prose`) | component → styles | P1 | Escape hatch that keeps article typography out of the viewer |
| Existing `--color-style-*` / `--color-site-*` theme variables | component → styles | P1 | Tab chrome colors, per theme, without new variables |

## Revalidation Triggers

- The solution store's path, filename pattern, or extension mapping changes, or a second file per
  language per problem is ever allowed.
- A theme is added, renamed, or its class-on-`documentElement` mechanism changes.
- The Shiki CSS-variables namespace changes (variable renames, prefix change, theme replaced).
- A component-capable markdown loader other than MDX is introduced, or the MDX integration, its
  major version, or the collection glob changes.
- The post rendering entry point stops being `src/pages/[slug].astro`, or `.prose` is replaced as the
  article typography container.
- `vue-tsc` becomes compatible with the pinned TypeScript version, making `.vue` type-checking
  feasible and moving it into the gates.
- `eslint`, `@astrojs/vue`, or Shiki move a major version.

## Architecture

### Existing Architecture Analysis

The site is a static Astro build deployed to Netlify. Solution posts come from the
`leetcode-solutions` content collection (`.md`, and `.mdx` for posts that embed components), are
enumerated by
`getStaticPaths()` in `src/pages/[slug].astro`, rendered with `render(entry)`, and wrapped by
`PostLayout` in a `.prose` container. Theming is a class on `document.documentElement` plus
per-theme CSS variable overrides; utilities resolve colors through `var(--color-*)`. The solution
store is a plain static directory under `public/`. No Vue integration, no test runner, and no `.vue`
files exist today, and `eslint` does not currently match any `.vue` file.

### Architecture Pattern & Boundary Map

Pattern: **build-time data resolution with a purely presentational island** — the resolver runs once
per page at build time and hands the component a plain, serializable array; the island owns only tab
state.

```mermaid
graph TB
    Content[Solution posts collection]
    Store[Solution store files]
    Page[Slug page composition root]
    Resolver[Solutions resolver]
    Highlighter[Shiki highlighter]
    Tokens[Theme token stylesheet]
    Viewer[CodeTabs island]
    Build[Static build output]
    Reader[Reader in the browser]

    Content --> Page
    Page --> Resolver
    Store --> Resolver
    Resolver --> Highlighter
    Resolver --> Page
    Page --> Viewer
    Viewer --> Build
    Tokens --> Viewer
    Build --> Reader
    Reader -->|hydrate on visibility| Viewer
```

Key decisions not visible in the diagram: the resolver never runs in the browser, and the token
stylesheet is the only channel between the theme system and the highlighted markup — the same
orientation lets a theme switch recolor highlighted source with no re-highlight and no Vue state
change.

### Technology Stack

| Layer | Choice / Version | Role in Feature | Notes |
| --- | --- | --- | --- |
| Build / data | Astro 6.4.8 page frontmatter, `node:fs/promises` | Resolve and read implementations at build time | Runs only during `astro build`/`dev`; never bundled |
| Highlighting | Shiki 3.x with `createCssVariablesTheme` | Tokenize Go/Java/Python into theme-variable-styled HTML | New direct dependency; Astro already ships Shiki |
| UI | Vue 3.5.x SFC + `@astrojs/vue` 6.x | Tab set, keyboard handling, panels | New framework integration; `client:visible` |
| Styling | Tailwind v4 utilities + per-theme CSS custom properties | Theme-aware chrome and token colors | Reuses existing `--color-style-*` variables; adds `--shiki-*` |
| Content | `@astrojs/mdx` 6.x + `.mdx` posts | Authors embed the viewer exactly where it belongs | `.md` posts remain supported; both extensions share one collection |
| Tooling | ESLint 10 flat config + `eslint-plugin-vue` 10.x | Lint coverage for `.vue` | Only change to the lint pipeline |

## Components and Interfaces

| Component | Layer | Intent | Requirements | Key dependencies | Contracts |
| --- | --- | --- | --- | --- | --- |
| Solution Tabs Types | types | Shared, runtime-free contract between resolver and viewer | 6.2 | none | Type |
| Solutions Resolver | build-time util | Turn a problem identifier into an ordered, highlighted tab array | 1.2, 5.3, 6.1–6.7 | store (P0), Shiki (P0) | Service |
| CodeTabs | component | ARIA tab set, keyboard switching, one visible panel | 1.1, 1.3–1.7, 2.1–2.7, 3.1–3.5, 4.1–4.4, 5.1–5.2, 5.4, 7.1–7.3 | types (P0), Tailwind (P1) | State |
| Code Token Palette | style | `--shiki-*` values per theme class | 3.2, 4.1, 4.2 | theme classes (P1) | State |
| Slug Page Composition | page | Opt-in detection, resolution, island render | 5.4, 6.1, 6.7, 7.2–7.4 | resolver (P0), content collection (P0) | Service |

### Solution Tabs Types

- **Responsibility**: Declare the single contract shared by the build-time resolver and the island,
  with no runtime imports so the component can import it without pulling Node code into the bundle.
- **Interface** (`src/types/solution.ts`):

  ```ts
  export type SupportedLanguage = 'go' | 'java' | 'python'

  export type SolutionFileExtension = 'go' | 'java' | 'py'

  export interface SolutionLanguageDescriptor {
    readonly lang: SupportedLanguage
    readonly label: string
    readonly ext: SolutionFileExtension
  }

  export interface SolutionCodeTab {
    readonly lang: SupportedLanguage
    readonly label: string
    readonly ext: SolutionFileExtension
    readonly content: string
    readonly highlightedHtml: string
  }

  export interface CodeTabsProps {
    /** Tabs serialized as JSON by the Astro entry point before crossing the island boundary. */
    readonly tabsJson: string
    readonly identifier: string
  }
  ```

  `content` is the untransformed source required by 6.2 and 6.5 and is what tests assert against;
  `highlightedHtml` is the build-time rendering of `content`. Both travel together so the served
  markup and the verified contract cannot diverge.

  `CodeTabsProps.tabsJson` is a JSON string rather than a `readonly SolutionCodeTab[]` prop: the
  entry point serializes the array once, so the island never depends on Astro's prop-shape
  serialization and a change to how props cross that boundary cannot break the viewer. The
  `SolutionCodeTab` contract itself is unchanged, and the island parses `tabsJson` with a
  fallback to `[]` on malformed input.
- **Location**: `src/types/solution.ts`

### Solutions Resolver

- **Responsibility**: For one problem identifier, produce the ordered, filtered, highlighted tab
  array — and nothing else. It does not decide whether a page shows the viewer.
- **Interface** (`src/utils/solutions.ts`):

  ```ts
  export const SUPPORTED_LANGUAGES: readonly SolutionLanguageDescriptor[]

  export async function resolveSolutionTabs(
    identifier: string,
  ): Promise<readonly SolutionCodeTab[]>
  ```

  Contract:
  - Pre: `identifier` is a non-empty article slug (`entry.id`). Post: the result is ordered by
    `SUPPORTED_LANGUAGES` (Go, Java, Python) and contains at most one tab per language (1.2, 1.5, 6.3).
  - Reads `public/leetcode-solutions/<identifier>/` via `node:fs/promises` resolved from
    `process.cwd()` (6.7), exact-matching `<identifier>.<ext>` for `go`, `java`, `py`; every other
    entry is ignored (6.4).
  - Reads each matched file as UTF-8 and passes it through unmodified — no trimming, no
    transformation of `content` (6.5).
  - A file whose text is empty or whitespace-only is treated as unimplemented and omitted (5.3).
  - A missing directory, a read error, or zero matches yields `[]` (5.4, 6.6) plus a single warning;
    it never throws.
  - Highlighting uses one memoized Shiki highlighter (`langs: ['go', 'java', 'python']`,
    `themes: [cssVariablesTheme]`) shared across pages. A highlighting failure throws and fails the
    build (8.3).
- **Location**: `src/utils/solutions.ts`

### CodeTabs

- **Responsibility**: Present the supplied tabs as one ARIA tab set with exactly one visible
  implementation panel, and own nothing but the selected tab index.
- **Interface** (`src/components/CodeTabs.vue`): props `CodeTabsProps`; no emits, no
  slots, no injected state.
  - `tabs.length === 0` renders no DOM at all — no tab list, no placeholder, no reserved space (5.1).
    Because nothing is rendered, no island is emitted and no client script loads.
  - Initial selected index is `0` (1.6). Selection changes only from user interaction (1.3, 1.4);
    no navigation, no history write, no URL change.
  - Tab list: `role="tablist"` with an accessible name; each tab `role="tab"`, an id derived from
    `identifier` + language, `aria-controls` pointing at its panel, `aria-selected`, and a reader-facing
    `label` (1.7, 2.1, 2.2). Roving `tabindex`: selected `0`, others `-1` (2.3).
  - Keyboard: Left/Right cycle selection with wrap-around, Home/End jump to first/last, all with
    automatic activation and focus following the newly selected tab (2.4, 2.5).
  - Selected styling uses a border/underline plus `aria-selected`, not color alone (2.6); focus uses
    `:focus-visible` outline, visually distinct from selection (2.7).
  - Every panel is present in the DOM; inactive panels carry the `hidden` attribute so exactly one is
    visible (1.1) while all source stays in the served output (7.2). Panel is `role="tabpanel"`,
    `aria-labelledby` its tab, `tabindex="0"`, and a horizontal scroll container so wide lines stay
    reachable and overflow does not widen the article (3.3, 3.4).
  - Panel content is `highlightedHtml` rendered verbatim, which is a `<pre><code>` tree whose text
    nodes are the source unchanged (3.1, 3.2, 3.5).
  - Root carries `not-prose`; internal layout does not inherit `.prose` paragraph, inline-code, or
    `pre` rules (4.3, 4.4).
- **Location**: `src/components/CodeTabs.vue`

### Code Token Palette

- **Responsibility**: Supply the `--shiki-*` custom properties the highlighted markup references, per
  theme, so highlighted source follows the active theme through the cascade.
- **Interface** (`src/styles/code_tokens.css`, imported from `src/styles/app.css` after
  `theme.css`): bare custom-property declarations under `:root` (the unclassed dark default) and
  under `html.leetcode-light`, `html.google`, `html.microsoft`, `html.twitter`.
  - Required variables: `--shiki-foreground`, `--shiki-background`, `--shiki-token-comment`,
    `--shiki-token-keyword`, `--shiki-token-string`, `--shiki-token-constant`,
    `--shiki-token-function`, `--shiki-token-punctuation`.
  - Any `--shiki-token-*` left undefined inherits `--shiki-foreground`, which is an accepted
    degradation and not a break.
  - Contrast: every token color and both chrome variables meet at least 4.5:1 against
    `--shiki-background` in its theme, and the background itself stays distinguishable from the
    article surface (4.1).
- **Location**: `src/styles/code_tokens.css`

### Authoring Entry Component

- **Responsibility**: Give authors one inline component that resolves and mounts the viewer at the
  exact position they choose in the article.
- **Interface** (`src/components/post/CodeTabs.astro`): takes `identifier: string`, calls
  `await resolveSolutionTabs(identifier)`, and renders
  `<CodeTabs.vue client:visible tabs-json={tabsJson} identifier={identifier} />` only when at
  least one tab resolved.
  - Authors write `<CodeTabs identifier="0231-power-of-two" />` on its own line in an `.mdx`
    post body; the published page presents the viewer there, between the surrounding article blocks
    (7.3, 7.4).
  - A problem with no implementations renders nothing at that position; the surrounding article is
    untouched (5.1, 5.4).
  - Tabs are resolved once per page at build time and handed to the island as a JSON string, which
    keeps the island independent of Astro's prop shapes (7.1, 7.2).
- **Location**: `src/components/post/CodeTabs.astro`

### Slug Page Composition

- **Responsibility**: Render a solution post; the page no longer decides whether the viewer appears.
- **Interface** (`src/pages/[slug].astro` frontmatter): `getStaticPaths()` and `render()` are
  unchanged. The page renders `<Content />` and the Disqus footer only; the viewer is part of the
  content body because `.mdx` lets authors embed components inline.
  - Posts without the component take exactly today's code path: no resolver call, no island, no
    markup change (7.4).
  - No per-language configuration exists anywhere in the page (7.3).
  - The page performs no network or runtime lookup; tabs arrive as serialized props (7.1, 7.2).
  - `src/content.config.ts` widens its glob to `**/[^_]*.{md,mdx}` so `.mdx` and `.md` posts coexist;
    the schema fields are unchanged.
- **Location**: `src/pages/[slug].astro`, `src/content.config.ts`

## Data Models

Two transient, build-scoped shapes; nothing is persisted.

| Shape | Fields | Invariants |
| --- | --- | --- |
| `SolutionLanguageDescriptor` | `lang`, `label`, `ext` | Fixed order Go → Java → Python; one descriptor per language; the only source of order, extension, and label |
| `SolutionCodeTab` | `lang`, `label`, `ext`, `content`, `highlightedHtml` | `content` non-empty and byte-identical to the stored file; `highlightedHtml` the single permitted rendering of `content`; one tab per `lang` |

`SolutionCodeTab[]` is the serialization boundary between build and browser: it is the only thing
crossing into the island, so it contains no functions, no `Date`, and no filesystem handles.

## System Flows

Build-time resolution for one post that embeds the component:

```mermaid
sequenceDiagram
    participant Mdx as MDX body
    participant Entry as Authoring entry component
    participant Resolver as Solutions resolver
    participant Store as Solution store
    participant Shiki as Shiki highlighter
    participant Viewer as Viewer island
    participant Output as Static output

    Mdx->>Entry: <CodeTabs identifier="…" />
    Entry->>Resolver: resolve tabs for identifier
    Resolver->>Store: read directory
    Store-->>Resolver: filenames
    Resolver->>Store: read matching files
    Store-->>Resolver: source text
    Resolver->>Shiki: highlight each non-blank source
    Shiki-->>Resolver: highlighted html
    Resolver-->>Entry: ordered tab array
    alt array empty
        Entry-->>Output: render nothing at that position
    else array non-empty
        Entry->>Viewer: render island server side with tabs
        Viewer-->>Output: tablist and all panels, first visible, at the author's position
    end
```

Runtime behavior after load: the island hydrates on visibility and changes only local tab state;
theme switches are handled entirely by the cascade, so no viewer code runs and the selected tab
survives (4.2).

## Error Handling

| Failure | Surface | Behavior |
| --- | --- | --- |
| Solution directory missing for an embedding problem | Build log warning | Resolver returns `[]`; page renders the article without the viewer; build succeeds (5.4, 6.6) |
| Directory unreadable (permissions, I/O) | Build log warning | Same as above; the article is never broken by store access (5.4) |
| Implementation file empty or whitespace-only | Silent per file | Language treated as unimplemented and its tab omitted (5.3) |
| Unsupported file in the problem directory (`README.md`, `.txt`, stray source) | Silent per file | Excluded from tabs; no tab, no error (6.4) |
| Directory readable but no supported implementation survives filtering (absent, blank, or unsupported files only) | Build log warning | One aggregate warning, then `[]`; the page renders without the viewer and the build succeeds (5.3, 6.4, 6.6) |
| Two files resolving to the same language | Impossible by construction | Exact filename match `<identifier>.<ext>` admits one candidate per extension |
| Shiki fails to highlight a language or source | Build error | Fails `pnpm build` rather than shipping unhighlighted code; gate 8.3 catches it before deploy |
| Unknown theme class at runtime | Silent | `--shiki-*` fall back to the `:root` dark palette, so code stays legible (4.1) |
| Script unavailable or hydration pending | None | Server-rendered tablist and panels remain readable with the first implementation visible (7.2) |
| The component is used in a `.md` post | Build error | `.md` cannot host components; the author renames the post to `.mdx`, which the error makes obvious (7.4) |
| An `.mdx` post contains raw HTML whose whitespace matters | Build error or collapsed layout | MDX parses raw HTML as JSX; migrate such blocks to fenced `text` code blocks (done for the reference post) or keep the post as `.md` |

## File Structure Plan

| File | Action | Responsibility |
| --- | --- | --- |
| `src/types/solution.ts` | create | Runtime-free contract: language union, descriptor, tab, props types |
| `src/utils/solutions.ts` | create | Build-time resolver: language table, store read, filter/order, blank skip, Shiki highlighting |
| `src/components/CodeTabs.vue` | create | Presentational ARIA tab set with keyboard switching and one visible panel |
| `src/components/post/CodeTabs.astro` | create | Authoring entry point: resolve tabs at build time, mount the island where the author placed it |
| `src/styles/code_tokens.css` | create | `--shiki-*` token palette per theme class |
| `src/styles/base.css` | modify | Import `code_tokens.css` after `theme.css` |
| `src/pages/[slug].astro` | modify | Drop the sentinel branch; render content and post footer only |
| `src/content.config.ts` | modify | Widen the loader glob to `**/[^_]*.{md,mdx}` |
| `src/content/leetcode-solutions/0231-power-of-two.mdx` | rename + modify | Reference inline embedding; ASCII diagrams become fenced `text` blocks |
| `src/cmd/leetcode.ts` + `src/leetcode/templates/leetcode.mdx.mustache` | modify + rename | `lc:new` emits `.mdx` |
| `src/env.d.ts` | modify | Ambient `declare module '*.vue'` default export |
| `astro.config.mjs` | modify | Register `@astrojs/vue` and `@astrojs/mdx` in `integrations` |
| `package.json` | modify | Add `@astrojs/vue`, `@astrojs/mdx`, `vue`, `shiki`, `eslint-plugin-vue`, `vue-eslint-parser` |
| `pnpm-lock.yaml` | modify | Lockfile regeneration for the new dependencies |
| `eslint.config.js` | modify | Flat config block for `**/*.vue` with `vue-eslint-parser` + the TypeScript parser |

### Remediation outside the feature boundary (type/config only)

The type-check gate (8.2) surfaced a pre-existing build-tooling defect unrelated to this feature:
`tsconfig.json` overrode Astro's preset with `module`/`moduleResolution: "NodeNext"`, which cannot
resolve the `@/*` alias (`ts(2307)`) and masked five latent type errors. The repairs below carry no
runtime behaviour change and land in their own tooling commit, separate from the feature commits.

| File | Change | Why |
| --- | --- | --- |
| `tsconfig.json` | drop the `module`/`moduleResolution` overrides | Restores the Astro preset (`ESNext`/`Bundler`) so `@/*` resolves |
| `src/components/post/PostList.astro` | type `Props.posts` as `CollectionEntry<'leetcode-solutions'>[]` | `CollectionEntry<any>` collapses to `unknown[]` |
| `src/pages/[slug].astro` | declare `Props` as `{ entry: CollectionEntry<'leetcode-solutions'> }` | Astro passes a props object, not the entry itself |
| `src/pages/images/[slug].png.ts` | null-safe `site`, `params.slug`, and the `Response` body | Latent type errors unmasked by the tsconfig fix; OG images still build |

## Testing Strategy

The repository has no test runner and no `test` script, and adding one is out of boundary. Verification
therefore uses the existing gates plus fixture-driven and build-output checks. Each item states what is
verified and why it matters.

- **Unit** (resolver, exercised with `pnpm exec tsx` against temporary directories — no committed test
  infrastructure):
  - Ordered, subset rendering: a directory with only `.java` and `.py` yields exactly `[java, python]`
    in that order — proves 1.2, 5.2, 6.3 without needing a committed two-language problem.
  - Blank exclusion: a whitespace-only `.py` is omitted while `.go` remains — proves 5.3.
  - Unsupported filtering: a `README.md` and `<identifier>.txt` in the problem directory are ignored —
    proves 6.4.
  - Byte fidelity: `content` equals the file read as UTF-8, including tabs and trailing newline —
    proves 3.1 and 6.5 at the source of truth.
  - Absent directory, and a directory with zero supported files, both return `[]` without throwing
    and log exactly one warning — proves 5.4 and 6.6.
- **Integration** (build-output assertions against `dist/`):
  - A page that embeds the component contains `role="tablist"`, one `role="tab"` per implementation,
    `role="tabpanel"` per implementation, `aria-selected="true"` on exactly the first, and `hidden` on
    every other panel — proves 1.1, 1.6, 2.1, 2.2, 7.2.
  - The same page's HTML contains the implementation source text (a distinctive line from the stored
    file) as text, not as an escaped JSON payload — proves 7.2 and 6.1.
  - A page that embeds the component presents `role="tablist"` **between the article blocks that
    surround the component in the source**, and a post that does not embed it has no tablist — proves
    7.3 and 7.4.
  - A post without the component produces HTML with no `role="tablist"` and no island script
    reference, and its markup matches the pre-change build — proves 7.4.
  - `pnpm lint:js`, `pnpm lint:ts`, and `pnpm build` all exit zero — proves 8.1, 8.2, 8.3.
- **Manual / Visual** (human-observable, not automatable here):
  - Left/Right/Home/End move selection and focus across three fixture languages; Tab leaves the tab set
    and does not stop on every tab — proves 2.3, 2.4, 2.5.
  - Cycle every theme with the switcher while a non-first tab is selected: chrome and tokens recolor,
    the selected tab survives, and no reload occurs — proves 4.1, 4.2.
  - Article paragraph spacing, inline-code padding, and the surrounding `pre` blocks look identical on
    a page that embeds the component and one that does not — proves 4.3, 4.4.
  - A fixture line wider than the panel scrolls inside the panel only; the article never scrolls
    horizontally — proves 3.3, 3.4.
  - Screen reader announces one labelled tab list, each tab by language name, and the panel it
    controls; the selected tab is distinguishable without color, and the focus ring differs from the
    selected styling — proves 2.1, 2.2, 2.6, 2.7.
  - Devtools with JavaScript disabled: the first implementation is readable — proves 7.2.
  - `prefers-reduced-motion` and zoom to 200% preserve readability of tabs and code — supporting check
    for 2.6 and 4.1.

## Requirements Traceability

| Requirement | Component / Decision |
| --- | --- |
| 1.1 | CodeTabs — all panels rendered, inactive `hidden` |
| 1.2 | Solutions Resolver — `SUPPORTED_LANGUAGES` order |
| 1.3 | CodeTabs — selection swaps which panel is `hidden` |
| 1.4 | CodeTabs — state-only selection, no navigation or reload |
| 1.5 | Solutions Resolver — exact `<identifier>.<ext>` match admits one file per language |
| 1.6 | CodeTabs — initial selected index `0` |
| 1.7 | CodeTabs + Solutions Resolver — `label` from the descriptor table, rendered on each tab |
| 2.1 | CodeTabs — `role="tablist"` with accessible name; `role="tab"` per language |
| 2.2 | CodeTabs — `aria-controls` / `aria-labelledby` pair derived from `identifier` + language |
| 2.3 | CodeTabs — roving `tabindex`, selected tab is the single tab-list stop |
| 2.4 | CodeTabs — Left/Right/Home/End handlers with automatic activation |
| 2.5 | CodeTabs — one selection path shared by pointer and keyboard |
| 2.6 | CodeTabs — border/underline plus `aria-selected`, never color alone |
| 2.7 | CodeTabs — distinct `:focus-visible` outline |
| 3.1 | Solutions Resolver passes source unmodified; CodeTabs renders it as text nodes |
| 3.2 | Solutions Resolver — Shiki `createCssVariablesTheme` for go/java/python |
| 3.3 | CodeTabs — panel is a horizontal scroll container with `tabindex="0"` |
| 3.4 | CodeTabs — overflow contained by the panel, not the article |
| 3.5 | Solutions Resolver produces `<pre><code>`; CodeTabs renders it verbatim |
| 4.1 | Code Token Palette — `--shiki-*` per theme; tab chrome via existing `--color-style-*` |
| 4.2 | Code Token Palette + class-on-root theming — recolors by cascade, no state reset |
| 4.3 | CodeTabs — `not-prose` root, no prose rules consumed |
| 4.4 | CodeTabs — internal layout does not inherit prose paragraph/inline-code/`pre` rules |
| 5.1 | CodeTabs — empty `tabs` renders no DOM and no island |
| 5.2 | Solutions Resolver — tabs only for languages whose exact file exists |
| 5.3 | Solutions Resolver — empty or whitespace-only source is dropped |
| 5.4 | Authoring Entry Component + Solutions Resolver — `[]` suppresses the viewer, article renders |
| 6.1 | Authoring Entry Component — resolver runs at build, full source handed to the island |
| 6.2 | Solution Tabs Types — `lang`, `label`, `ext`, `content` on every tab |
| 6.3 | Solutions Resolver — order from `SUPPORTED_LANGUAGES`, unimplemented omitted |
| 6.4 | Solutions Resolver — exact-match filter excludes every other file |
| 6.5 | Solutions Resolver — UTF-8 read passed through unmodified into `content` |
| 6.6 | Solutions Resolver — no directory or no matches returns `[]`; build still completes |
| 6.7 | Authoring Entry Component — directory derived from the `identifier` prop |
| 7.1 | Composition root + build-time resolution — no server or backend request at runtime |
| 7.2 | CodeTabs SSR + `client:visible` — every panel's source in the served HTML |
| 7.3 | Authoring Entry Component — one component call, all languages resolved automatically |
| 7.4 | Authoring Entry Component in MDX — the viewer appears only where the author placed it |
| 7.5 | MDX inline embedding — published output keeps the author's placement relative to surrounding content |
| 8.1 | ESLint flat config for `**/*.vue` + `Code Token Palette` stylesheet |
| 8.2 | `src/env.d.ts` ambient `*.vue` declaration keeps `astro check` and `tsc --noEmit` green |
| 8.3 | Solutions Resolver build-time failures surface at `pnpm build`; island published on pages that embed it |

## Risks and Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| The committed store is Go-only, so switching, ordering, and subset behavior are never exercised on the shipped site | 1.2, 1.3, 5.2 could regress unnoticed | Verify with temporary uncommitted `.java`/`.py` fixtures; seeding further languages is a `solutions-source-files` follow-up |
| `.vue` is outside both type-checkers (TS 6.x vs `vue-tsc`) | Prop or template drift is caught only at runtime | Keep all logic in the typed resolver; the SFC is a thin template over a typed prop; the constraint is recorded and scoped out |
| The authoring signal is an inline component in `.mdx` (replacing the earlier body-sentinel) | An author must convert a post to `.mdx` before embedding | One-line rename for the author; `lc:new` emits `.mdx` so new posts need no action |
| MDX parses raw HTML as JSX, collapsing whitespace and turning `...` into `…` | Diagram-heavy posts lose layout if converted blindly | The reference post's diagrams were migrated to fenced `text` blocks with Unicode super/subscripts and verified text-identical; `.md` stays available for HTML-heavy posts |
| MDX is stricter than markdown (stray `<` or `{` in prose) | A converted post can fail the build | The failure is loud at build time and names the file; the author escapes the character or keeps the post as `.md` |
| `eslint-plugin-vue` `flat/recommended` is noisy on the first `.vue` file | 8.1 cannot be met in one pass | Drop to `flat/essential` and record the downgrade in `research.md` if needed |
| Shiki CSS-variables theme is less granular than a TextMate theme | Some distinctions (types vs keywords) collapse | 3.2 requires only comments, strings, and keywords; palettes are tuned per language family in `code_tokens.css` |
| Inactive panels are `hidden`, so screen-reader users hear only the selected implementation | Reduced at-a-glance comparison for AT users | Inherent to 1.1; tab semantics remain the documented navigation path |
| Adding the Vue integration shifts Astro's island runtime into the build | Slight build-time and payload growth | Only one island exists per page that embeds the viewer, hydrated on visibility; verify no other page gains a script reference |
| `not-prose` relies on typography-plugin rules surviving the build | 4.3/4.4 regress if a purge stage returns | `prose-purgecss-fix` removed that stage; the revalidation trigger names any reintroduction |

## Open Questions

- Should a second implementation language be seeded (a `solutions-source-files` change) so multi-tab
  behavior is observable on the published site rather than only against fixtures?
- Should the six remaining `.md` posts be migrated to `.mdx` proactively, or left as-is until an
  author wants the viewer inline in one of them? Current answer: leave them; both extensions render.
