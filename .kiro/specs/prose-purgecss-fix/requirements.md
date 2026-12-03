# Requirements Document

## Introduction

Production builds of the LeetCode Blog ship a stylesheet that is missing every typography rule that
targets elements inside the prose content container, so published solution writeups render as browser
defaults while development builds and all page chrome look correct. This feature restores prose
typography in the production stylesheet, keeps every other styling behaviour unchanged, records the
resulting stylesheet size, and leaves the repository's lint and type-check gates green.

The observable subjects are the **production build** (for emitted stylesheet content and size) and the
**rendered solution page** (for what a reader sees in either theme).

## Requirements

### Requirement 1: Production stylesheet carries prose typography rules

**Objective:** A maintainer can rely on the production build emitting the typography rules that
published post content depends on, instead of discovering the loss after deploy.

#### Acceptance Criteria

1. When the production build completes, the emitted stylesheet shall contain rules scoped to
   descendant elements of the prose content container for paragraphs, preformatted blocks, inline
   code, headings levels 1 to 4, unordered lists, ordered lists, blockquotes, and tables.
2. When the production build completes, the emitted stylesheet shall contain no fewer than 89 rules
   scoped to the prose content container or its descendants.
3. When the production build completes, the emitted stylesheet shall retain the escape-hatch guard
   on prose descendant rules, so an author can exclude a subtree from prose styling by marking it
   `not-prose`.
4. The emitted stylesheet shall remain a single minified CSS asset for the site layout.

### Requirement 2: Solution pages render with prose typography

**Objective:** A reader of a published solution sees a properly typeset document rather than
unstyled text, in both supported themes.

#### Acceptance Criteria

1. When a reader opens a published solution page, headings shall render with the site's prose
   heading sizes and weights rather than browser defaults.
2. When a reader opens a published solution page, paragraphs and lists shall render with the site's
   prose spacing and list markers.
3. When a reader opens a solution page containing inline code, the inline code shall render with the
   site's configured background, padding, and corner radius.
4. When a reader opens a solution page containing a preformatted code block, the block shall render
   with the site's dark code-block background (`#0d1117`) rather than a browser default.
5. When a reader opens a solution page containing a table, the table shall render with the site's
   prose table borders, padding, and alignment rather than browser defaults.
6. While the light theme is active and while the dark theme is active, prose typography shall render
   with theme-appropriate colours and remain legible.

### Requirement 3: No styling regression outside prose

**Objective:** Restoring prose typography must not change any other part of the site.

#### Acceptance Criteria

1. When any page of the site is built, the header, the theme selector, and post badges shall retain
   their current appearance.
2. When a list item is marked as a new or internal link, the list item shall render its checklist
   marker as it does today.
3. When the production build completes, the emitted stylesheet shall retain every CSS class rule
   that the previous production build emitted.
4. When a page is served without prose content, the page shall render without any visual change
   attributable to this feature.

### Requirement 4: Stylesheet size cost is recorded

**Objective:** The maintainer can review what restoring correctness costs in delivered bytes instead
of accepting an unmeasured regression.

#### Acceptance Criteria

1. When the change is proposed for review, the change description shall state the emitted stylesheet
   size before and after the change, in both raw and gzip bytes.
2. The recorded sizes shall be produced by the same build command and measurement method for both
   sides of the comparison.
3. No size threshold shall block the change; the recorded figures exist for review judgement only.

### Requirement 5: Repository quality gates stay green

**Objective:** The change lands without weakening the existing verification the project relies on.

#### Acceptance Criteria

1. When the change is complete, the repository's JavaScript and TypeScript lint gate shall pass.
2. When the change is complete, the repository's type-check gate shall pass.
3. When the change is complete, the production build shall complete successfully without new
   warnings attributable to this change.

## Out of Scope

- Adding an automated build-time guard that fails when prose rules disappear; this repository has no
  test harness for build-output assertions and discovery declined to introduce one.
- Rewriting the typography theme, moving prose styles into hand-written CSS, or changing any file
  under `src/styles/`.
- Changing HTML, JavaScript, or image compression, or the set of emitted assets other than the
  stylesheet content and size.
- Producing a changelog fragment; release tooling owns `CHANGELOG.md`.
- Auditing stylesheet purging on routes or builds other than the single production layout
  stylesheet measured for this feature.
