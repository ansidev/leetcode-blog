# Brief: solutions-source-files

## Problem
Authors write LeetCode solution write-ups as markdown articles, but the actual source
implementations live only inside markdown code fences. There is no canonical, per-language
source file that a future code viewer can load and render. This makes multi-language display,
switching, or downloading impossible without scraping the article body.

## Current State
- Seven sample problems exist as markdown posts in `src/content/leetcode-solutions/`
  (slugs like `0003-longest-substring-without-repeating-characters`).
- Each post embeds solution code inside markdown fences (currently Go).
- No `solutions/` source directory exists. This repository is greenfield for Kiro
  (no `.kiro/specs` or `.kiro/steering` yet).

## Desired Outcome
- A committed static structure `public/solutions/<identifier>/<identifier>.<ext>` for each
  seeded problem, using the same identifier convention as posts
  (`<4-digit-padded-number>-<title-slug>`).
- Each seeded problem contains a solution file for every language it actually implements
  (Go today for the 7 samples). Directories remain ready to accept `.java` / `.py` additions
  later without restructuring.
- Files are plain text, served as static assets, fetchable by URL and safe to host
  (non-executable).

## Approach
Chosen: static files under `public/solutions/`, committed to the repository.
- Matches the issue's literal `./solutions/<id>/<id>.<ext>` layout.
- `public/` is copied verbatim into the Astro build output and served at `/solutions/...`,
  so a future Vue component can `fetch()` them at runtime with no build-pipeline change.
- Non-executable text: served as plain text; no server/browser code execution risk.
- No runtime cost, no external service.

Rejected alternatives:
- `src/solutions/` + build-time copy: Astro does not copy arbitrary `src/` directories
  automatically; requires extra build configuration for no benefit.
- Lazy generation on demand: does not satisfy "initially seed source files for sample problems".

## Scope
- **In**:
  - Create `public/solutions/<identifier>/` directories for the 7 existing sample problems.
  - Add solution source file(s) only for the language(s) each problem actually implements.
  - Reuse the existing identifier convention from `lc:new` / `problem_set.json`.
  - Document the directory/naming convention (spec + optional `public/solutions/README.md`).
- **Out**:
  - The Vue code viewer component and any rendering/syntax-highlighting UI.
  - Changes to `problem_set.json`, post scaffolding (`lc:new`), or Astro rendering.
  - Inventing Java/Python solutions for problems that have none.
  - Download/export UX in the app.

## Boundary Candidates
- Source-file layout and naming convention (`public/solutions/<identifier>/<identifier>.<ext>`).
- Seed content for the sample problems.
- Language set and extension mapping (Go `.go`, Java `.java`, Python `.py`).

## Out of Boundary
- Rendering, syntax highlighting, language switching (future multi-language code viewer).
- Server-side compilation/execution of solutions.
- Content-collection schema changes.

## Upstream / Downstream
- **Upstream**: problem identifier convention from `lc:new` / `problem_set.json`; existing
  markdown articles in `src/content/leetcode-solutions/`.
- **Downstream**: a future Vue code viewer that fetches `/solutions/<identifier>/<identifier>.<ext>`.

## Existing Spec Touchpoints
- **Extends**: none (greenfield).
- **Adjacent**: `src/content/leetcode-solutions/` markdown collection and
  `src/cmd/leetcode.ts` post scaffolding — avoid duplicating their responsibilities.

## Constraints
- Supported languages: Go (`.go`), Java (`.java`), Python (`.py`).
- Static hosting (Netlify): files must remain plain, non-executable assets.
- Identifier convention must match existing posts
  (e.g., `0003-longest-substring-without-repeating-characters`).
- Do not seed all three languages for a problem unless those implementations actually exist.
