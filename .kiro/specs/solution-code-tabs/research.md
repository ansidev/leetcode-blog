# Research & Discovery Log

## Summary

Discovery was **light** (feature extension on an existing, well-understood Astro site) plus a full
codebase pass, because the two load-bearing decisions — the highlighting/theme mechanism and the
author opt-in seam — could not be settled from the requirements alone.

Scope investigated: the post rendering pipeline (`src/pages/[slug].astro`, `PostLayout`), the theme
variable system (`src/styles/theme.css`, `color_dark.css`, `color_light.css`, per-theme files), the
tooling gates (`package.json`, `eslint.config.js`, `tsconfig.json`, `src/env.d.ts`), the solution
store produced by `solutions-source-files` (`public/leetcode-solutions/<id>/<id>.<ext>`), and the
Shiki CSS-variables theme contract.

Key findings that shaped the design:

1. Theme switching is a **class on `document.documentElement`** plus a per-theme CSS variable
   override set; this is the only theme signal available and it makes CSS variables the only
   mechanism that satisfies 4.1 + 4.2 without a reload and without shipping a second palette.
2. Astro's `client:*` directives render the component **server-side at build time**, so a
   build-time-highlighted `<pre><code>` satisfies 7.2 (source present in served output) while
   hydration only adds the tab-switching behavior.
3. The solution store is **Go-only today** (7 problems, one `.go` each), and the store's seeded
   content is owned by `solutions-source-files`. Multi-language and empty-file paths therefore
   cannot be exercised by the committed store and need temporary fixtures during verification.
4. Posts are **plain `.md`** (`loader: glob({ pattern: '**/[^_]*.md' })`), so an author cannot
   literally embed a Vue component in a post body without MDX, and the content-collection schema is
   declared out of boundary. The author opt-in seam is therefore under-specified and had to be
   decided (see Design Decisions).

## Research Log

### Post rendering pipeline

- **Source**: `src/pages/[slug].astro`, `src/layouts/PostLayout.astro`, `src/content.config.ts`
- **Finding**: One page renders every solution post via `getStaticPaths()` from
  `getCollection('leetcode-solutions')`; `entry.id` equals the article slug (`0003-longest-...`)
  and equals the solution-store directory name. The article body is rendered by `<Content />` inside
  a `.prose` wrapper that is `max-w-5xl` and `grid`.
- **Implication**: The page frontmatter is the natural composition root for build-time resolution
  (6.1, 6.7), and the component must neutralize inherited prose typography (4.3, 4.4) because it
  renders inside `.prose`.

### Theme variable system

- **Source**: `src/styles/theme.css`, `color_base.css`, `color_dark.css`, `color_light.css`,
  `theme_leetcode_light.css`, `theme_google.css`; `src/components/ThemeSelector.astro`
- **Finding**: Five themes. The dark LeetCode theme is the unclassed default (`:root`). Light themes
  are applied by adding a class to `document.documentElement` (`.leetcode-light`, `.google`,
  `.microsoft`, `.twitter`) and are declared inside `@layer base` in `theme.css`. Utilities
  (`text-style-primary-text`, `border-style-primary-border`, …) reference
  `var(--color-*)` so class-swapping the root re-colors everything without a reload.
  `theme.config.cjs` is **dead config** — it is not imported by any build file; the live variables
  are the `src/styles/color_*.css` files.
- **Implication**: Highlighted token colors must also be CSS variables, declared per theme class, so
  a theme switch is a pure cascade change and Vue state (the selected tab) is untouched (4.1, 4.2).
  Tab chrome can reuse the existing `--color-style-*` utilities; no new chrome variables are needed.

### Shiki CSS-variables theme

- **Source**: https://shiki.style/guide/theme-colors (fetched)
- **Finding**: `createCssVariablesTheme({ name, variablePrefix, variableDefaults, fontStyle })` from
  `shiki/core` produces a theme whose token colors are `var(--shiki-*)`. The published variable set
  is `foreground`, `background`, and `token-{constant,string,comment,keyword,parameter,function,
  string-expression,punctuation,link}`. It is intentionally less granular than a TextMate theme.
- **Implication**: One Shiki call per implementation at build time yields HTML that is theme-agnostic;
  only the variable declarations differ per theme. Granularity covers 3.2's required distinctions
  (comments, strings, keywords) plus constants and functions for Go/Java/Python.
- **Rejected variant**: `colorReplacements` over a real theme (e.g. `github-dark`) — requires
  enumerating and maintaining each source theme's hex palette.

### Dependency compatibility

- **Source**: https://starwind.dev/docs/frameworks/astro-vue, https://www.npmjs.com/package/@astrojs/vue
- **Finding**: `@astrojs/vue` majors track Astro majors: `^6.x` is the Astro 6 line (`^7.x` is a later
  Astro line). `@astrojs/vue` v6 depends on `vue ^3.5` and `@vue/compiler-sfc ^3.5`.
- **Implication**: Add `@astrojs/vue` on the 6.x line and `vue` on the 3.5 line; no other Astro
  integration changes are needed.

### Tooling gates

- **Source**: `package.json` scripts, `eslint.config.js`, `tsconfig.json`, `src/env.d.ts`,
  `.github/workflows/deploy_to_netlify.yaml` (`lint-script: "lint:js"`), `.taskfiles/task_site.yaml`
- **Finding**: `lint` = `lint:js` (`eslint .`) + `lint:ts` (`astro check && tsc --noEmit`). CI runs
  `lint:js`; the Netlify build runs `pnpm run build`. There is **no test runner** (no vitest/jest) and
  no test script. `eslint.config.js` has blocks for `**/*.astro`, `*.ts` (root-level only), `*.mjs`,
  and a global block with no `files` key. Flat config only lints extensions that some block's `files`
  matches, so `.vue` files are currently invisible to ESLint. `tsconfig.json` extends
  `astro/tsconfigs/strictest` with `verbatimModuleSyntax: true` and `NodeNext` resolution.
- **Implication**: A `**/*.vue` flat-config block is required for 8.1. `tsc` cannot parse `.vue`, so
  8.2 is met by an ambient `*.vue` module declaration (component props untyped — the accepted
  constraint) and `astro check` remaining green. Because there is no test runner, verification must
  use the existing gates plus fixture-driven and build-output checks (see Testing Strategy).

### Solution store contract

- **Source**: `public/leetcode-solutions/`, `.kiro/specs/solutions-source-files/design.md`,
  `.kiro/specs/solutions-source-files/research.md`
- **Finding**: Layout is `public/leetcode-solutions/<identifier>/<identifier>.<ext>` with `identifier`
  equal to the article slug; language extensions are `.go`, `.java`, `.py`. Seven problems are seeded,
  each with exactly one `.go` file. No `.java`/`.py` files exist. The store's content is owned by
  `solutions-source-files`.
- **Implication**: The resolver must exact-match `<identifier>.<ext>` and ignore every other file
  (6.4), and multi-language verification needs temporary fixtures that are not committed (Risk R1).

### Author opt-in surfaces

- **Source**: `src/content.config.ts`, `src/pages/[slug].astro`, `.kiro/specs/solution-code-tabs/brief.md`
- **Finding**: Collection loader is `glob({ pattern: '**/[^_]*.md' })`; posts are markdown only and no
  MDX integration is installed. Astro markdown cannot host framework components. The Zod schema is a
  non-strict object, so an undeclared frontmatter key is silently dropped — a frontmatter flag would
  require a schema edit, which the boundary excludes. Requirements 4.3, 7.3, and 7.4 nevertheless
  require a per-post, author-controlled, non-automatic inclusion signal.
- **Implication**: The only schema-free, non-automatic, author-writable signal is the post body. See
  Design Decisions for the chosen sentinel and the rejected alternatives.

## Architecture Pattern Evaluation

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Build-time resolution in page frontmatter + presentational Vue SFC (brief's approach) | Data resolved once at build; component has no fs/glob logic; islands stay tiny; SSR HTML satisfies 7.2 | Vue integration + ESLint/TS tooling must be added | chosen |
| `import.meta.glob` inside the Vue SFC over a mirrored `src/solutions/` tree | Component is self-contained | Vite cannot glob `public/`; requires duplicating the store; components acquire fs/sync responsibility | rejected (brief Approach B) |
| Client-side fetch of `/leetcode-solutions/<id>/<id>.<ext>` at hydration | No build-time fs access | Violates 7.1/7.2 (runtime request, source absent from served HTML); breaks with scripts off | rejected |
| Astro `<Code>` component + `set:html` in an `.astro` component, no Vue | No new framework integration | Cannot implement roving-tabindex keyboard switching without bespoke inline JS; loses the component contract the brief and future MDX usage require | rejected |
| Shiki highlighting at hydration time in the Vue SFC | Single place for highlighting | Ships Shiki + grammars to the browser; duplicate raw/highlighted markup; large island payload | rejected |
| `createCssVariablesTheme` for highlighting | Theme-agnostic HTML; theme switch is a cascade change; no client cost; one Shiki call | Less granular than a full TextMate theme; needs per-theme variable declarations | chosen |
| `colorReplacements` over a concrete theme | Full TextMate granularity | Must enumerate and maintain each theme's hex palette; per-theme drift | rejected |
| `@shikijs/astro` / Astro `<Code>` for highlighting | Zero custom code | Only available inside `.astro`, not inside the Vue SFC; would force the panel markup out of the component | rejected |

## Design Decisions

- **Composition root is the page, not the component.** `src/pages/[slug].astro` resolves each
  problem's implementations; `SolutionCodeTabs.vue` is purely presentational. Keeps 6.1/6.7 in build
  code and the island free of filesystem access.
- **Highlighting happens at build time and is carried as derived data.** The resolver returns the
  untransformed contract (`lang`, `label`, `ext`, `content`) plus `highlightedHtml`; the component
  renders the derived HTML only. No highlighter is shipped to the browser.
- **One language descriptor table is the single source of truth for order, extension, and label.**
  Presentation order (1.2, 6.3), the extension mapping (6.4), and reader-facing labels (1.7) all read
  from it, so they cannot drift.
- **All panels render, inactive ones are `hidden`.** Required for 7.2 (every presented
  implementation's source is in the served output) while still satisfying 1.1 (exactly one visible).
- **Author opt-in seam: a body sentinel comment.** The author writes `<!-- solution-code-tabs -->` on
  its own line in the post body; the page detects it in the raw `entry.body` and renders the island
  after the rendered article. This is the only signal that is author-controlled, non-automatic, and
  requires no content-collection schema or loader change. Consequences, accepted and recorded:
  the viewer renders *after* the article rather than at the exact sentinel line, and the sentinel
  survives into the output as an inert HTML comment.
  Rejected alternatives: a frontmatter boolean (needs a schema edit — out of boundary), MDX
  component usage (needs loader + integration change — out of boundary and explicitly deferred by the
  brief), and auto-insertion whenever implementations exist (forbidden by 7.4 and contradicted by
  4.3's premise that non-embedding solution pages exist).
- **`not-prose` on the component root** rather than scoped prose resets: it is Tailwind Typography's
  supported escape hatch, and `prose-purgecss-fix` already guarantees those rules survive the build.
- **Highlight failures fail the build.** Missing/blank/unreadable implementations degrade to "no
  tabs" (5.3, 5.4, 6.6), but a Shiki error is a configuration defect and must surface at 8.3 rather
  than render unhighlighted code silently.
- **Ids are derived from `identifier` + language, not `useId()`.** Deterministic across SSR and
  hydration, so there is no id-mismatch risk, and uniqueness is guaranteed by the one-viewer-per-page
  contract.
- **Tabpanel is a focus stop; the tab list is one stop.** 2.3's "single stop" applies to the tab set
  (roving tabindex). The panel carries `tabindex="0"` per the WAI-ARIA tabs pattern so keyboard users
  can scroll a horizontally overflowing line (3.3).

## Risks

- **R1 — Committed store is Go-only**: multi-language ordering (1.2), subset rendering (5.2), and
  tab switching (1.3) cannot be observed on the shipped site. Mitigation: verify with temporary,
  uncommitted `.java`/`.py` fixtures against a real problem directory; seeding further languages is a
  `solutions-source-files` follow-up, not this spec's.
- **R2 — `.vue` is outside both type-checkers**: `tsc` cannot parse SFCs and `vue-tsc` is blocked by
  the TS 6.x incompatibility. Mitigation: accept the recorded constraint; keep the component's logic
  small and its contract in `src/types/solution.ts` so type drift is bounded to the template.
- **R3 — `eslint-plugin-vue` `flat/recommended` may be noisy** on a first `.vue` file. Mitigation:
  fall back to `flat/essential` and record the downgrade if `lint:js` cannot be made green in one pass.
- **R4 — Hiding inactive panels with `hidden` keeps them out of the accessibility tree**: a reader
  cannot read another language until switching. This is inherent to 1.1's "exactly one visible".
- **R5 — Sentinel drift**: because the marker is a comment, an author can mistype it and get no
  viewer with no error. Mitigation: document the exact marker in the component's file comment and in
  the README-level authoring note produced by the task set.

## Synthesis Outcomes

- **Generalizations**: The three "which languages exist?" concerns — tab order (1.2), build order
  (6.3), and extension filtering (6.4) — collapse into one ordered language descriptor table consulted
  by a single filter-and-order pass. The four "missing data" concerns (5.1, 5.2, 5.3, 6.6) collapse
  into one invariant: the resolver returns a possibly-empty ordered array and the component renders
  nothing for an empty array.
- **Build vs adopt**: Adopt `@astrojs/vue` (official integration) and Shiki (Astro's own highlighter,
  already in the build graph) instead of a bespoke highlighter or a vanilla-JS tab widget. Build only
  the glue: one resolver module and one presentational SFC.
- **Simplifications**: No highlighter module of its own (one resolver file holds the single Shiki
  call); no `vue-tsc` in the gates; no client-side fetching, caching, or copy/download affordances; no
  directive parser (a substring check on `entry.body` is the entire opt-in mechanism); one shared
  type module instead of duplicating the contract between the resolver and the component.

## Revision 2026-12-11 — the opt-in seam moved from a sentinel comment to MDX

The sentinel seam recorded above was built first and then rejected on evidence, not preference.

- **Why it failed**: the sentinel could only ever answer "does this post show the viewer?". The island
  was mounted after `<Content />` because Astro exposes no rendered-HTML string for a content entry
  (`renderEntry()` returns `{ Content, headings, remarkPluginFrontmatter }`, and the glob loader renders
  through a deferred virtual module), so an author's placement inside the body could not be honoured.
  Moving the comment changed nothing, which is exactly what an author would report as a bug.
- **Alternatives re-checked**: splitting the rendered HTML is unavailable (above); re-rendering body
  fragments through `createMarkdownProcessor` duplicates the collection's remark/rehype/Shiki pipeline
  and drifts silently. MDX is the only native path to inline components.
- **Cost measured**: converting the reference post (`0231-power-of-two`) exposed MDX's JSX parsing of
  raw HTML — `<pre>` diagrams gained `<p>` wrappers, lost leading indentation, had blank lines consumed,
  and had `...` turned into `…`. Text-diff of the built output confirmed 8 of 14 preformatted blocks
  changed. Those six diagram blocks were migrated to fenced `text` code blocks with Unicode
  super/subscripts; the rebuilt page now matches the pre-conversion text block-for-block.
- **Consequences**: `.md` posts remain fully supported and untouched; only a post that wants the viewer
  inline becomes `.mdx`, and `lc:new` emits `.mdx` so new posts start there. The trade-off is that
  MDX is stricter than markdown — a stray `<` or `{` in prose is a build error, and HTML whose
  whitespace matters must be written as a fenced block.
