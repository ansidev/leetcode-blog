# Requirements Document

## Introduction

The LeetCode Blog currently keeps solution write-ups as markdown articles whose multi-language
source implementations are embedded inside code fences. This feature establishes a canonical,
committed static store of per-problem, per-language source files so that a future code viewer
can locate and load an implementation for a given problem and language without parsing article
bodies. It seeds the store for the existing sample problems only in the languages those
problems actually implement, and it fixes the naming and URL conventions the rest of the system
can rely on.

## Boundary Context

- **In scope**: creating and committing the static per-problem/per-language solution file store;
  seeding the existing sample problems in the languages they implement; documenting the layout
  and naming convention; guaranteeing a stable subscription-safe URL per file.
- **Out of scope**: the Vue code viewer component and all rendering, syntax highlighting, and
  language-switching UI; inventing implementations for a language a problem does not support;
  server-side compilation or execution of solutions; changes to `problem_set.json`, the `lc:new`
  post scaffolding, or the content-collection schema.
- **Adjacent expectations**: relies on the existing problem identifier and slug conventions
  produced by post scaffolding; the future viewer is expected to fetch implementations from the
  stable solution URLs described here.

## Requirements

### Requirement 1: Canonical solution file layout

**Objective:** As an author, I want each problem's implementation stored in a predictable
per-problem and per-language location, so that any consumer can find it without scraping
article bodies.

#### Acceptance Criteria
1. The solutions source store shall contain one directory per seeded problem, named exactly the problem's identifier.
2. The solutions source store shall contain, inside each problem directory, one file per implemented language, named exactly `<identifier>.<extension>`.
3. The solutions source store shall not place solution files outside their problem directory (no top-level flat solution files).

### Requirement 2: Identifier and extension consistency

**Objective:** As an author, I want solution identifiers and file extensions to match the
existing article conventions, so articles and source files stay in sync.

#### Acceptance Criteria
1. The identifier used in each solution directory and file name shall equal the slug of the corresponding article (`<four-digit-zero-padded-number>-<title-slug>`).
2. The solutions source store shall map Go to `.go`, Java to `.java`, and Python to `.py`.
3. Where an article slug exists, the solution identifier for that problem shall match it exactly, including leading zero padding.

### Requirement 3: Sample problem seed coverage

**Objective:** As an author, I want the sample problems pre-seeded, so that the structure is
immediately usable by the viewer work that follows.

#### Acceptance Criteria
1. The solutions source store shall be seeded for every sample problem that already has a published article.
2. For each seeded problem, the solutions source store shall include a solution file for each language that problem's article actually implements.
3. If a problem does not implement a given supported language, then the solutions source store shall not contain a solution file for that language for that problem.
4. When an article embeds an implementation in a language, the same implementation shall be available as a committed solution file for that problem and language.

### Requirement 4: Static, non-executable, URL-accessible serving

**Objective:** As an operator, I want solution files delivered as plain static assets, so that
they are safe to host and directly loadable by a browser client.

#### Acceptance Criteria
1. The built site shall serve each solution file at the stable URL `/leetcode-solutions/<identifier>/<identifier>.<extension>`.
2. The solutions source store shall be served as non-executable static text, with no server-side execution, compilation, or interpretation of solution code.
3. While the site is built, the solution files shall be copied into the build output unchanged and shall remain available in the deployed artifact.
4. If a solution URL is requested for a missing problem, language, or file, then the static host shall respond with its standard not-found response rather than executing anything.

### Requirement 5: Extensibility without restructuring

**Objective:** As an author, I want to add new languages or problems by only adding files, so
that the store grows predictably over time.

#### Acceptance Criteria
1. When a new language is added to an existing problem, the store shall accept a new `<identifier>.<extension>` file in that problem's existing directory without renaming, moving, or reformatting other files.
2. When a new problem is added, the store shall accept a new `<identifier>/` directory that follows the same layout without changing the store's overall structure.
3. The solutions source store shall be documented with its layout, naming rules, extension mapping, and seed scope, so that an author can extend it consistently.
4. Where the documentation and the committed structure disagree, the documented convention shall describe the intended layout and the discrepancy shall be reported for correction.
