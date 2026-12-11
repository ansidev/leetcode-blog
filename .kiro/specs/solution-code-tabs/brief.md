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
- Authors manually include the component in their posts (future MDX) or pages.

## Approach
**Chosen: Build-time fs scan in Astro page frontmatter + dumb Vue SFC.**

- In `src/pages/[slug].astro` frontmatter (or a shared utility): use Node `fs/promises` to scan `public/leetcode-solutions/${entry.id}/` for `.go`, `.java`, `.py` files. Read each file as raw string. Build `tabs` array in fixed order Go → Java → Python. Pass to `<SolutionCodeTabs client:visible :tabs={tabs} :identifier={entry.id} />`.
- `SolutionCodeTabs.vue` is purely presentational — receives `tabs` prop, renders tabs + highlighted code panels. No glob logic, no filesystem access.
- Add `@astrojs/vue@6.0.1` integration to `astro.config.mjs` and `vue@3.5.47` to `package.json`.
- Add `eslint-plugin-vue@10.13.0` + `vue-eslint-parser@10.5.1` flat config for `**/*.vue` so `pnpm lint` passes.
- Add `declare module '*.vue'` to `src/env.d.ts` for TS imports. Accept that `astro check` and `tsc --noEmit` skip `.vue` (by design / TS version incompatibility); `lint:ts` passes.
- For Shiki highlighting: add `@shikijs/astro` or `shiki` and configure in Vue component.

Rejected alternative (Approach B): Mirror solution files to `src/solutions/` and use `import.meta.glob` inside Vue SFC. Adds file duplication/sync complexity, makes Vue SFC non-presentational, and glob types are fragile. Vite cannot glob `public/` directly.

## Scope
**In:**
- `astro.config.mjs` — add `@astrojs/vue` integration.
- `package.json` — add `@astrojs/vue@6.0.1`, `vue@3.5.47`, `eslint-plugin-vue@10.13.0`, `vue-eslint-parser@10.5.1`, Shiki dependency.
- `src/env.d.ts` — add `.vue` module declaration.
- `eslint.config.js` — add flat config entry for `**/*.vue` extending `pluginVue.configs['flat/recommended']`.
- `src/components/SolutionCodeTabs.vue` — new Vue 3 SFC (presentational, props-driven).
- `src/pages/[slug].astro` (or shared utility) — build-time `fs` scan of `public/leetcode-solutions/<id>/` to produce `tabs` prop data.
- Optional: Shiki theme config matching blog themes.

**Out:**
- Changes to `public/leetcode-solutions/` layout (LCB-2 owns that).
- Changes to `problem_set.json`, `lc:new` scaffolding, or content collection schema.
- Auto-insertion of component on every post page (authors include manually).
- Server-side rendering of Vue component (static HTML only without `client:visible`).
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