# Brief: solution-code-tabs

## Problem
Authors write LeetCode solution write-ups as markdown articles. The actual source implementations live in a committed static store (`public/leetcode-solutions/<identifier>/<identifier>.<ext>`) created by LCB-2. There is no component to render those implementations as switchable tabs within an article, so readers cannot compare language implementations side-by-side.

## Current State
- Astro 6.4.8 blog with Tailwind v4, TypeScript, ESLint 10 flat config, `@astrojs/check`.
- Solution source files exist at `public/leetcode-solutions/<id>/<id>.go` (7 seeded problems, Go only).
- No Vue integration exists (`@astrojs/vue`, `vue` not in deps).
- Post pages rendered by `src/pages/[slug].astro` using `PostLayout` with a `.prose` content area.
- Components are `.astro` (no `.vue` SFCs yet).
- No `eslint-plugin-vue` config; `tsc --noEmit` + `astro check` do not type-check `.vue` files.
- TypeScript 6.x is incompatible with current `vue-tsc` (requires TS < 6.1).

## Desired Outcome
A Vue 3 SFC component (`SolutionCodeTabs.vue`) that:
- Accepts a `tabs` prop: pre-resolved array of language tabs (`[{ lang, label, ext, content }]`) in fixed order Go → Java → Python.
- Renders accessible tabs (ARIA `tablist`/`tab`/`tabpanel`, keyboard navigation).
- Highlights source code with Shiki/Prism inside `<pre><code>`.
- Uses theme-aware styling via Tailwind v4 + CSS variables from `theme.css`.
- Hydrates with `client:visible` for interactive tab switching.
- Gracefully handles empty `tabs` (renders nothing).
- Authors place `<SolutionCodeTabs identifier="…" />` on its own line **where the tabs should appear** inside an `.mdx` post body.

## Approach
**Chosen: build-time fs scan wrapped in an Astro entry component + dumb Vue SFC, with MDX for inline placement.**

- `src/components/post/SolutionCodeTabs.astro` is the authoring entry point. It resolves the problem's implementations at build time (`await resolveSolutionTabs(identifier)`) and renders `<SolutionCodeTabs.vue client:visible …>`.
- `SolutionCodeTabs.vue` is purely presentational — receives the resolved tabs, renders panels + highlighted code. No glob logic, no filesystem access.
- Post bodies are `.mdx`, so the component can be placed anywhere in the article. `@astrojs/mdx@6.0.3` is added and the content-collection glob widens to `**/[^_]*.{md,mdx}`; existing `.md` posts keep rendering unchanged.
- `pnpm lc:new` emits `.mdx` so new posts get inline component capability by default.
- Add `@astrojs/vue@6.0.1` integration to `astro.config.mjs` and `vue@3.5.47` to `package.json`.
- Add `eslint-plugin-vue@10.13.0` + `vue-eslint-parser@10.5.1` flat config for `**/*.vue` so `pnpm lint` passes.
- Add `declare module '*.vue'` to `src/env.d.ts` for TS imports. Accept that `astro check` and `tsc --noEmit` skip `.vue` (by design / TS version incompatibility); `lint:ts` passes.
- For Shiki highlighting: add `shiki` and theme the tokens through CSS variables in `src/styles/code_tokens.css`.

Rejected alternative (Approach B): mirror solution files to `src/solutions/` and use `import.meta.glob` inside the Vue SFC. Adds file duplication/sync complexity, makes the SFC non-presentational, and Vite cannot glob `public/` directly.

Rejected alternative (Approach C): an HTML-comment sentinel (`<!-- solution-code-tabs -->`) detected in the page frontmatter. It can only render the island *after* the whole article body, so an author's placement is never honoured; it was replaced by MDX in this revision.

## Scope
**In:**
- `astro.config.mjs` — add `@astrojs/vue` and `@astrojs/mdx` integrations.
- `package.json` — add `@astrojs/vue@6.0.1`, `@astrojs/mdx@6.0.3`, `vue@3.5.47`, `eslint-plugin-vue@10.13.0`, `vue-eslint-parser@10.5.1`, `shiki`.
- `src/content.config.ts` — widen the glob to `**/[^_]*.{md,mdx}`.
- `src/cmd/leetcode.ts` + `src/leetcode/templates/leetcode.mdx.mustache` — `lc:new` emits `.mdx`.
- `src/env.d.ts` — add `.vue` module declaration.
- `eslint.config.js` — add flat config entry for `**/*.vue` extending `pluginVue.configs['flat/recommended']`.
- `src/components/SolutionCodeTabs.vue` — new Vue 3 SFC (presentational, props-driven).
- `src/components/post/SolutionCodeTabs.astro` — authoring entry point that resolves tabs and mounts the island.
- `src/utils/solutions.ts` — build-time resolver for `public/leetcode-solutions/<id>/`.
- `src/styles/code_tokens.css` — Shiki token palette per theme class.
- `src/pages/[slug].astro` — remove the sentinel branch; post pages render only their content.
- `src/content/leetcode-solutions/0231-power-of-two.mdx` — reference inline embedding; its ASCII diagrams migrate from raw `<pre>` HTML to fenced `text` blocks because MDX parses raw HTML as JSX and collapses the whitespace those diagrams depend on.

**Out:**
- Changes to `public/leetcode-solutions/` layout (LCB-2 owns that).
- Changes to `problem_set.json` or the content-collection schema fields.
- Auto-insertion of the component on every post page (authors place it explicitly).
- Migrating existing `.md` posts to `.mdx` (only posts that want inline tabs are converted; both extensions render).
- Full `.vue` type checking via `vue-tsc` (blocked by TS 6.x incompatibility).

## Boundary Candidates
- **SolutionCodeTabs.vue**: Presentational tab rendering + code highlighting.
- **Build-time data resolver** (in `[slug].astro` or `src/utils/solutions.ts`): Filesystem scan + prop shaping.
- **ESLint + TS config for .vue**: Project-wide tooling changes.
- **Astro Vue integration**: Framework-level addition.

## Out of Boundary
- The solution file store structure and seeding (LCB-2).
- Post scaffolding (`lc:new`), content collection, frontmatter schema.
- Syntax highlighter choice (Shiki vs Prism) — but Shiki is preferred for Astro ecosystem.
- Automatic per-post inclusion logic (authors opt-in).
- Multi-file tabs per language (one file per language per problem).

## Upstream / Downstream
- **Upstream**: LCB-2's `public/leetcode-solutions/<id>/<id>.<ext>` store; Astro 6 + Vue 3 + Shiki compatibility.
- **Downstream**: Post authors who manually include `<SolutionCodeTabs>`; future MDX migration for inline component usage.

## Existing Spec Touchpoints
- **Extends**: None (new feature).
- **Adjacent**: LCB-2 (`solutions-source-files`) — reads its output directory. LCB-1 (`prose-purgecss-fix`) — component must render inside `.prose` without breaking typography.

## Constraints
- Supported languages: Go (`.go`), Java (`.java`), Python (`.py`). Tab order fixed: Go → Java → Python.
- Static hosting (Netlify): files remain plain assets; Vue component hydrates client-side only.
- `pnpm lint` and `pnpm lint:ts` must pass after changes.
- TypeScript 6.x + `vue-tsc` incompatibility accepted — no SFC type checking in CI.
- Manual insertion model: component exported for use in pages/components; not auto-rendered.