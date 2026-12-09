# Research & Design Decisions

## Summary
- **Feature**: `solutions-source-files`
- **Discovery Scope**: New Feature (greenfield) — static file store; minimal discovery, no external dependencies
- **Key Findings**:
  - The project is an Astro blog hosted on Netlify; anything in `public/` is copied into the build output verbatim and served as a static asset.
  - Existing article identifiers follow the `<NNNN>-<title-slug>` convention produced by `pnpm lc:new` / `src/leetcode/data/problem_set.json`; solution files must reuse exactly those identifiers.
  - The 7 existing sample problems currently implement solutions only in Go (embedded in their markdown articles); nothing implements Java or Python yet.
  - Committed static text files require no runtime, no libraries, and no server-side execution — serving them as plain text is safe by default.

## Research Log

### Project structure and conventions
- **Context**: Determine how to ground new file paths in existing project conventions before choosing locations.
- **Sources Consulted**: `package.json` (Astro build, Netlify), `src/cmd/leetcode.ts` (slug convention, post scaffolding), `src/content/leetcode-solutions/` (existing articles).
- **Findings**: Astro copies `public/` into the build output unchanged; articles are at `src/content/leetcode-solutions/<slug>.md` with Go solutions embedded in fenced blocks; no `solutions/` directory exists.
- **Implications**: `public/leetcode-solutions/` is the natural disk location for a static, URL-addressable store served at `/leetcode-solutions/<identifier>/<identifier>.<ext>`; naming must mirror article slugs exactly.

### Build vs adopt vs generate-on-demand
- **Context**: Decide how solution files enter the repository (committed static files, build-time copy from `src/`, or generated on demand).
- **Sources Consulted**: `package.json` scripts (`dev`, `build`, `lc:new`), issue description (`./solutions/<id>/<id>.<ext>`, "initially seed source files").
- **Findings**: Build-time copy adds Astro config complexity; on-demand generation does not satisfy "initially seed"; committed static files match the issue layout literally and need zero build changes.
- **Implications**: Select committed static files under `public/solutions/`, seeded once for the sample problems.

### Static serving safety
- **Context**: Address whether static source files under `public/` can be executed by attackers.
- **Sources Consulted**: Astro static asset serving semantics; Netlify static hosting behavior.
- **Findings**: Static assets are served as non-executable text by content type; browsers and static hosts do not execute `.go`/`.java`/`.py` files; no server-side runtime is involved.
- **Implications**: No execution risk; requirements can treat files as plain-text static assets (Requirement 4).

## Architecture Pattern Evaluation

| Option | Description | Strengths | Risks / Limitations | Notes |
|--------|-------------|-----------|---------------------|-------|
| Committed static files | Commit `public/leetcode-solutions/<id>/<id>.<ext>` directly | Matches issue layout; zero build config; fetchable by URL | Repo grows with source files | Selected |
| Build-time copy from `src/` | Generate `public/solutions/` from `src/solutions/` at build | Single source in `src/` | Extra build config; indirection | Rejected (complexity) |
| Lazy generation on demand | Create files only when viewer requests them | No upfront content | Fails "initially seed" requirement | Rejected |

## Design Decisions

### Decision: Disk location `public/leetcode-solutions/`
- **Context**: Where on disk should the per-problem solution files live?
- **Alternatives Considered**:
  1. Repo root `solutions/` — valid per issue wording, but not URL-addressable as a static asset without build changes.
  2. `src/solutions/` + build copy — requires Astro build configuration not currently present.
  3. `public/leetcode-solutions/` — copied verbatim into build output, served at `/leetcode-solutions/...` by default.
- **Selected Approach**: `public/leetcode-solutions/<identifier>/<identifier>.<ext>` (user-directed deviation from the issue's literal `./solutions/...`; identical static-serving semantics under `public/`).
- **Rationale**: Matches the issue's `./solutions/...` layout as closely as possible while remaining a static, directly fetchable asset; requires no new dependencies or build configuration.
- **Trade-offs**: Files live outside `src/` (not part of Astro content collections), which is intentional — they are static assets, not articles. The `leetcode-solutions` segment distinguishes solution sources from the existing `src/content/leetcode-solutions/` article collection.
- **Follow-up**: Confirm during implementation that the build output preserves `public/leetcode-solutions/` verbatim.

### Decision: Seed only implemented languages
- **Context**: The issue lists Go, Java, Python as supported languages, but sample articles only implement Go.
- **Alternatives Considered**:
  1. Seed all 3 languages for all 7 problems — requires inventing Java/Python implementations that do not exist.
  2. Seed only languages each problem actually implements (Go now), keeping directories ready for `.java`/`.py`.
- **Selected Approach**: Option 2 — one solution file per implemented language per problem; directories accept future language files without restructuring.
- **Rationale**: Avoids fabricated implementations; keeps the feature testable against existing article content.
- **Trade-offs**: Initial coverage is Go-only for the 7 samples; Java/Python coverage waits for real implementations.
- **Follow-up**: Verify seeded `.go` content matches the implementations embedded in the corresponding markdown articles.

### Decision: Non-executable static serving
- **Context**: Static hosts serve files with content-type sniffing; confirm no execution path exists.
- **Alternatives Considered**:
  1. Treat files as executable/downloadable code — introduces runtime surface and security review.
  2. Treat files as plain static text assets — standard behavior of Astro/Netlify static hosting.
- **Selected Approach**: Option 2.
- **Rationale**: Browsers and static hosts do not execute source files; requirements can guarantee non-executable serving without new tooling.
- **Trade-offs**: None material for this scope.
- **Follow-up**: Requirement 4 criterion 2 covers the non-executable guarantee; test by requesting a `.go` URL and checking it is not executed.

## Risks & Mitigations
- Seeded implementations drift from article code fences — verify seeded `.go` content matches markdown fences during implementation.
- Static asset serving changes in hosting config could alter content type — covered by Requirement 4 acceptance criteria; re-run serving checks if hosting config changes.
- Repo size growth from committed source files — acceptable for seed scope (21 potential files, 7 Go files initially); revisit if scope expands to all problems.

## References
- Astro static assets (`public/` directory) — https://docs.astro.build/en/guides/assets/ — static files copied verbatim into build output
- Netlify static site hosting — https://docs.netlify.com/ — static asset serving behavior
- `pnpm lc:new` scaffolding — `src/cmd/leetcode.ts` — slug and identifier convention
