# Requirements Document

## Introduction

Solution write-ups are markdown articles, while each problem's actual implementations live in a
committed static store as one file per supported language. Today nothing bridges the two: a reader
who wants to compare a Go solution against a Java or Python one has to leave the article or read a
hand-pasted code fence that drifts from the stored implementation. This feature adds a tabbed code
viewer to solution pages, so one problem's implemented languages appear as a single tab set with one
implementation visible at a time, syntax highlighting, keyboard and screen-reader access, and colors
that follow the blog's active theme. The observable subjects are the **reader** on a published
solution page, the **author** who chooses to include the viewer, and the **maintainer** who builds and
ships the site.

## Boundary Context

- **In scope**: presenting a problem's available language implementations as switchable tabs inside a
  solution page; keyboard and assistive-technology access to that tab set; syntax highlighting and
  theme-aware appearance of the presented source; resolving a problem's implementations into the data
  each page needs at build time; presenting the viewer at the position the author chose in the post
  body; correct behavior when implementations are missing, partial, or the problem has none at all.
- **Out of scope**: the layout, naming, and seeding of the solution file store (owned by the
  `solutions-source-files` feature); changes to post scaffolding, the content-collection schema, or
  the problem list data; automatic insertion of the viewer into existing or new posts; more than one
  implementation file per language per problem; server-side compilation or execution of
  implementations; deep links or URL fragments that pre-select a language; copy-to-clipboard,
  download, and "open in new tab" actions; type checking of the viewer's own source files as part of
  the quality gates.
- **Adjacent expectations**: the viewer relies on the solution store's per-problem, per-language
  directory layout and file naming, and it must not disturb the prose typography restored by the
  `prose-purgecss-fix` feature. Component technology, highlighting mechanism, and styling approach
  were recorded during discovery as an approach, not as requirements; they are settled in design.
- **Assumption under review**: an implementation file that exists but is empty or whitespace-only
  counts as an unavailable language (its tab is omitted) rather than as a present-but-blank tab.

## Requirements

### Requirement 1: Switchable language implementations

**Objective:** As a reader, I want to see one language's implementation at a time and switch to
another without leaving the article.

#### Acceptance Criteria

1. Where a problem has at least one supported-language implementation, the solution code tabs
   component shall present one tab per implemented language and exactly one implementation panel as
   visible.
2. The solution code tabs component shall order the presented tabs by language as Go, then Java, then
   Python, omitting languages the problem does not implement.
3. When a reader selects a tab whose language is not currently presented, the solution code tabs
   component shall present that language's implementation and conceal the previously presented one,
   so exactly one implementation remains visible.
4. When a reader selects a different tab, the solution code tabs component shall keep the reader on
   the same page, at the same position within the article, without a page navigation or reload.
5. The solution code tabs component shall present at most one implementation per language.
6. When a solution page first presents the component, the solution code tabs component shall mark the
   first tab in presentation order as selected, and the panel for that tab shall be the visible one.
7. The solution code tabs component shall display a reader-facing language name on each tab that
   identifies the language of the implementation it presents.

### Requirement 2: Keyboard and assistive-technology access

**Objective:** As a reader who uses a keyboard or a screen reader, I can reach the tab set, hear which
language each tab represents, and switch implementations without a mouse.

#### Acceptance Criteria

1. The solution code tabs component shall expose its tab set to assistive technology as one labelled
   group of tabs in which each tab names its language.
2. The solution code tabs component shall programmatically associate each tab with the panel it
   controls, and each panel with the tab that controls it.
3. The solution code tabs component shall occupy a single stop in the page's focus order, and when a
   reader moves focus into the tab set, focus shall land on the selected tab.
4. While focus is within the tab set, the solution code tabs component shall change the selected tab
   in response to the Left, Right, Home, and End keys, activating the newly selected tab.
5. When a reader activates a tab with the keyboard, the solution code tabs component shall present
   that tab's implementation exactly as a pointer selection would.
6. The solution code tabs component shall visually distinguish the selected tab from unselected tabs
   by more than color alone.
7. The solution code tabs component shall show a focus indicator on the focused tab that is
   distinguishable from the selected-tab styling.

### Requirement 3: Readable, highlighted source

**Objective:** As a reader, I can read the implementation as real code, with the formatting and
coloring that make it easy to scan.

#### Acceptance Criteria

1. When the solution code tabs component presents an implementation, it shall display that
   implementation's source text unchanged, preserving every character, indentation, and line break.
2. When the solution code tabs component presents an implementation, it shall display the source with
   syntax highlighting that distinguishes at least comments, strings, and keywords for that
   implementation's language.
3. If a line of an implementation is wider than the code panel, then the solution code tabs component
   shall let the reader reach every character of that line without loss.
4. Where an implementation exceeds the code panel's width, the solution code tabs component shall
   contain horizontal overflow within the code panel so the surrounding article layout does not
   scroll horizontally.
5. The solution code tabs component shall display the presented implementation's source as
   preformatted code rather than as prose.

### Requirement 4: Theme-aware appearance inside the article

**Objective:** As a reader in any of the blog's color themes, I see the tab set and the code in that
theme's colors, and the article around it still reads the way it did before.

#### Acceptance Criteria

1. While the blog is rendered in any of its supported color themes, the solution code tabs component
   shall use that theme's colors for its tab controls, code panel, and highlighted tokens, and shall
   keep both the tab labels and the code tokens visibly distinguishable from their background in that
   theme.
2. When a reader switches the blog's color theme, the solution code tabs component shall adopt the
   newly selected theme's colors without a page reload and without losing the selected tab.
3. While the solution code tabs component is embedded in the article body, the surrounding article
   typography shall render the same as on solution pages that do not embed the component.
4. The solution code tabs component shall keep the article body's paragraph, inline-code, and
   preformatted-block typography rules out of its own internal layout.

### Requirement 5: Missing, partial, and empty implementations

**Objective:** As a maintainer, I can ship the viewer on pages whose data is incomplete without broken
layouts or empty chrome.

#### Acceptance Criteria

1. If the solution code tabs component receives no implementations for a problem, then it shall render
   nothing: no tab control, no placeholder, and no reserved space.
2. Where a problem implements only a subset of the supported languages, the solution code tabs
   component shall present tabs for exactly those implemented languages and shall not show disabled,
   blank, or placeholder tabs for the rest.
3. If an implementation's source is empty or contains only whitespace, then the solution code tabs
   component shall treat that language as unimplemented and omit its tab.
4. If a problem's implementations are unavailable, then the page embedding the viewer shall still
   render its article body completely and without error.

### Requirement 6: Build-time resolution of the solution store

**Objective:** As a maintainer, I get each page's implementation data resolved while the site is
built, so readers never wait on a runtime lookup and the page never depends on the store's files
being reachable after deploy.

#### Acceptance Criteria

1. When the site is built, the site build shall supply each embedding page with the full source text
   of every implementation that page's problem provides.
2. When the site is built, the supplied tab data shall carry, for each implemented language, the
   language identity, a reader-facing label, the file extension, and the complete source text.
3. The site build shall order the supplied implementations by language as Go, then Java, then Python,
   omitting unimplemented languages.
4. If a problem's directory contains files that are not supported-language implementations, then the
   site build shall exclude those files from the supplied tabs.
5. The site build shall pass implementation source text through unmodified, without truncation,
   re-formatting, or any transformation that would change the code a reader sees.
6. If a problem has no supported-language implementation files, then the site build shall supply an
   empty implementation set for that problem and shall still complete successfully.
7. The site build shall read a problem's implementations from that problem's own directory in the
   solution store, identified by the problem's article slug.

### Requirement 7: Static delivery and opt-in authoring

**Objective:** As a maintainer of a statically hosted site, I ship the viewer with no server-side
runtime, and as an author I decide which posts show it.

#### Acceptance Criteria

1. The published solution page shall remain fully static: presenting or switching implementations
   shall require no server-side processing and no request to a backend service.
2. When a published solution page is served, the source text of every implementation the viewer can
   present shall be present in the page's served output, so the code stays readable if scripts are
   unavailable or have not yet run.
3. Where an author includes the viewer in a post or page, that page shall present the problem's
   available implementations without any further per-language configuration by the author.
4. The site build shall not insert the viewer into any post or page that does not already include it,
   so existing published posts render as they do today.
5. Where an author places the viewer within a post's body, the published page shall present the viewer
   at that position, between the article content that precedes and follows it in the source.

### Requirement 8: Delivery gates

**Objective:** As a maintainer, I land the viewer without weakening the repository's existing quality
gates.

#### Acceptance Criteria

1. When a maintainer runs the repository's lint gate, it shall pass for all added and modified source,
   including the viewer's own source files.
2. When a maintainer runs the repository's type-check gate, it shall pass.
3. When a maintainer runs the production build, the build shall complete successfully and publish the
   viewer on the solution pages that include it.

## Out of Scope

- The solution store's directory layout, file naming, and seeded content; that contract is owned by
  the `solutions-source-files` feature and only consumed here.
- Post scaffolding, the content-collection schema, and the problem list data.
- Automatic insertion of the viewer into posts, and any change to how existing posts render.
- More than one source file per language per problem.
- Compiling, running, testing, or benchmarking implementations.
- Deep links or URL fragments that pre-select a language, and remembered last-selected language
  across visits.
- Copy-to-clipboard, download, "open in new tab", line numbering, and line-range linking.
- Type checking of the viewer's own source files; the accepted constraint recorded during discovery
  keeps that out of the quality gates.
