# Design Document: solutions-source-files

## Overview

This feature introduces a committed, static store of per-problem, per-language LeetCode solution
source files under `public/leetcode-solutions/<identifier>/<identifier>.<ext>`. Authors (and, later, the
multi-language code viewer) can reference an implementation by problem identifier and language
without parsing article bodies. The store is seeded for the existing sample problems in the
languages they already implement (Go today) and remains ready for `.java` and `.py` additions.

**Users**: Blog authors who maintain solution implementations; the future code viewer that fetches
solutions by stable URL.

**Impact**: Adds a new static asset location (`public/leetcode-solutions/`) to the Astro blog. Existing
subsystems (`src/content/leetcode-solutions/`, `src/cmd/leetcode.ts`, content schema) are not
modified.

## Goals

- Deterministic per-problem and per-language file locations that mirror existing article slugs.
- Stable, fetchable URLs for every committed solution file.
- Seed the store for all existing sample problems in the languages they implement.
- Document the layout, naming, and extension convention so authors can extend it consistently.

## Non-Goals

- The Vue code viewer component and all rendering, syntax highlighting, and language-switching UI.
- Server-side compilation, execution, or interpretation of solution code.
- Generating implementations for languages a problem does not support.
- Changes to `problem_set.json`, `lc:new` post scaffolding, or the content-collection schema.

## Boundary Commitments

### This Spec Owns
- The directory naming convention (`<identifier>` = `<NNNN>-<title-slug>` article slug).
- The file naming convention (`<identifier>.<extension>` inside the problem directory).
- The language extension mapping: Go `.go`, Java `.java`, Python `.py`.
- The committed seed content for existing sample problems (one file per implemented language).
- The convention documentation (`public/leetcode-solutions/README.md`).
- The static serving contract: each file available at `/leetcode-solutions/<identifier>/<identifier>.<ext>`.

### Out of Boundary
- Rendering/syntax highlighting/language switching UI (future code viewer spec).
- Server-side behavior beyond serving static text.
- Implementations invented for languages without a source implementation.
- Post scaffolding, problem-set data, and content-collection schema.

### Allowed Dependencies
- Astro build: copies `public/` into the build output verbatim; no build-config change required.
- Static host (Netlify): serves `public/` assets as non-executable text by default.
- Existing slug convention from `pnpm lc:new` / `problem_set.json` (read-only dependency).

### Revalidation Triggers
- Contract shape changes (URL path or file naming pattern).
- Data ownership changes (which system is authoritative for solution content).
- Dependency direction changes (new build pipeline or static host behavior).
- Static hosting configuration changes (content type, cache headers, routing).

## Architecture

### Existing Architecture Analysis

The site is an Astro blog (`astro.config.mjs`, Netlify hosting). Articles are markdown in
`src/content/leetcode-solutions/` keyed by `<NNNN>-<title-slug>` slugs produced by `lc:new`.
`public/` assets are copied into the build output verbatim and served statically. No existing
subsystem owns committed solution source files outside article bodies, so this spec introduces a
purely additive static store with no integration points to maintain.

### Architecture Pattern & Boundary Map

No runtime components are introduced; the design is a static asset convention plus committed
content. The relevant structural flow is:

```mermaid
graph TB
    Author[Author commits solution files]
    Store[Solution Store]
    Build[Astro build copies public/ verbatim]
    Deploy[Deployed static artifact]
    Fetcher[Client fetches solution URL]
    Author --> Store
    Store --> Build
    Build --> Deploy
    Deploy --> Fetcher
```

Paths: committed files at `public/leetcode-solutions/<identifier>/<identifier>.<ext>`, served at `/leetcode-solutions/<identifier>/<identifier>.<ext>`.

- **Selected pattern**: Static asset convention (no new runtime architecture).
- **Domain/feature boundaries**: The spec owns file layout/naming/seed/content documentation; the future viewer owns retrieval and rendering.
- **Existing patterns preserved**: Slug convention from `lc:new`; static-serving behavior of `public/`.
- **New components rationale**: `public/leetcode-solutions/` is the single new location; no adapters, services, or UI components are needed.
- **Steering compliance**: No steering documents exist yet (greenfield); no deviations.

### Technology Stack

| Layer | Choice / Version | Role in Feature | Notes |
|-------|------------------|-----------------|-------|
| Infrastructure / Runtime | Astro build + Netlify static hosting | Copies `public/` verbatim; serves assets as static text | Existing stack, no new dependency |
| Data / Storage | Git repository | Committed solution source files | Read-only for consumers of this spec |

## File Structure Plan

### Directory Structure

```
public/leetcode-solutions/                              # Committed static solution store (this spec owns)
├── README.md                                  # Convention documentation (layout, naming, extensions, seed scope)
├── 0003-longest-substring-without-repeating-characters/
│   └── 0003-longest-substring-without-repeating-characters.go   # Seeded Go implementation
├── 0008-string-to-integer-atoi/
│   └── 0008-string-to-integer-atoi.go
├── 0053-maximum-subarray/
│   └── 0053-maximum-subarray.go
├── 0231-power-of-two/
│   └── 0231-power-of-two.go
├── 0628-maximum-product-of-three-numbers/
│   └── 0628-maximum-product-of-three-numbers.go
├── 2400-number-of-ways-to-reach-a-position-after-exactly-k-steps/
│   └── 2400-number-of-ways-to-reach-a-position-after-exactly-k-steps.go
└── 2468-split-message-based-on-limit/
    └── 2468-split-message-based-on-limit.go
```

- The problem directory pattern repeats for every seeded problem; per-directory content is one solution file per implemented language.
- Future languages add `<id>.java` / `<id>.py` inside the same directory; future problems add a new `<id>/` directory following the same pattern.

### Modified Files

None (purely additive).

## Components and Interfaces

| Component | Domain/Layer | Intent | Req Coverage | Key Dependencies | Contracts |
|-----------|--------------|--------|--------------|------------------|-----------|
| Solutions Source Store | Static assets | Committed per-problem/per-language solution files at stable paths | 1.1, 1.2, 1.3, 3.1, 3.2, 3.3, 3.4 | Static host (P0) | File path contract |
| Solutions Convention Document | Documentation | Documents layout, naming, extension mapping, seed scope | 2.1, 2.2, 2.3, 5.3 | None | Documented convention |

### Solutions Source Store

| Field | Detail |
|-------|--------|
| Intent | Holds committed solution source files, one directory per problem named by identifier, one file per implemented language named `<identifier>.<ext>`. |
| Requirements | 1.1, 1.2, 1.3, 3.1, 3.2, 3.3, 3.4 |
| Dependencies | Outbound: Static host (Astro/Netlify) — serves files as static text (P0). External: none (no libraries, no runtime). |
| Contracts | State: file presence and path shape; none of Service/API/Event/Batch apply. |
| Implementation Notes | Integration: none beyond committing files. Validation: seeded `.go` content must match article code fences; missing file requests return the static host's standard not-found response. Risks: none beyond repo size growth, documented in research.md. |

### Solutions Convention Document

| Field | Detail |
|-------|--------|
| Intent | `public/leetcode-solutions/README.md` documenting directory layout, naming rules, extension mapping, and seed scope so authors extend the store consistently. |
| Requirements | 2.1, 2.2, 2.3, 5.3 |
| Dependencies | None. |
| Contracts | State: documented convention; consumers: authors and future viewer spec. |
| Implementation Notes | Integration: none. Validation: documentation must match the committed structure; drift triggers revalidation. Risks: convention drift if authors add files without updating documentation. |

## Requirements Traceability

| Requirement | Summary | Components | Interfaces | Flows |
|-------------|---------|------------|------------|-------|
| 1.1 | One directory per seeded problem named by identifier | Solutions Source Store | File path contract | Static host serves file presence |
| 1.2 | One `<identifier>.<ext>` file per implemented language per problem | Solutions Source Store | File path contract | Static host serves file presence |
| 1.3 | No solution files outside their problem directory | Solutions Source Store | File path contract | — |
| 2.1 | Identifier equals article slug (`NNNN-title-slug`) | Solutions Source Store; Solutions Convention Document | Documented convention | — |
| 2.2 | Extension mapping Go `.go`, Java `.java`, Python `.py` | Solutions Convention Document | Documented convention | — |
| 2.3 | Identifier matches article slug exactly including zero padding | Solutions Source Store; Solutions Convention Document | Documented convention | — |
| 3.1 | Seed every published sample problem | Solutions Source Store | File path contract | — |
| 3.2 | One file per language the problem actually implements | Solutions Source Store | File path contract | — |
| 3.3 | No file for unimplemented languages | Solutions Source Store | File path contract | — |
| 3.4 | Article implementation available as committed file | Solutions Source Store | File path contract | — |
| 4.1 | Served at `/leetcode-solutions/<identifier>/<identifier>.<ext>` | Solutions Source Store | Static host contract | URL fetch → static text |
| 4.2 | Non-executable static text serving | Static host (Astro/Netlify) | Static host contract | — |
| 4.3 | Copied verbatim into build output | Static host (Astro/Netlify) | Static host contract | — |
| 4.4 | Missing file → standard not-found response | Static host (Astro/Netlify) | Static host contract | URL fetch → not-found |
| 5.1 | Add language file without restructuring | Solutions Source Store | File path contract | — |
| 5.2 | Add problem directory without restructuring | Solutions Source Store | File path contract | — |
| 5.3 | Documented convention for extensions | Solutions Convention Document | Documented convention | — |
| 5.4 | Doc vs structure drift reported | Solutions Convention Document | Documented convention | — |

## System Flows

Omitted — no multi-step runtime interaction; file presence and static serving are covered by Requirement 4.

## Error Handling

This feature introduces no runtime behavior beyond static asset serving. Failure modes are delegated to the static host:
- Requested solution missing → standard static-host not-found response (Requirement 4.4).
- Content-type misconfiguration → detected by serving check in testing strategy.

No user-input validation, authentication, or business-logic errors exist in this spec.

## Testing Strategy

Derived directly from Requirement acceptance criteria:

1. **File presence** — For each seeded problem, verify `public/leetcode-solutions/<id>/<id>.go` exists in the repository.
2. **File correctness** — Verify seeded `.go` content matches the Go implementation embedded in the corresponding article.
3. **URL serving** — Request `/leetcode-solutions/<id>/<id>.go` against the built/deployed site; verify 200 and plain-text content type.
4. **Non-executable serving** — Verify the response is not executed or interpreted by the browser/host (Requirement 4.2).
5. **Not found** — Request `/leetcode-solutions/<id>/<id>.py` for a problem without a Python file; verify standard not-found response (Requirement 4.4).
6. **Build preservation** — Run `pnpm build`; verify `public/leetcode-solutions/` appears unchanged in build output (Requirement 4.3).
7. **Extension mapping** — Verify any committed `.java`/`.py` files (when added later) follow `<id>.java`/`<id>.py` naming inside the matching problem directory (Requirements 2.2, 5.1).

## Optional Sections

Omitted: Data Models (no data store), Migration Strategy (no migration), Security Considerations (static text only, baseline static-host controls apply), Performance & Scalability (static file serving, no targets required).

## Supporting References

- Research log with decision trade-offs: `.kiro/specs/solutions-source-files/research.md`
