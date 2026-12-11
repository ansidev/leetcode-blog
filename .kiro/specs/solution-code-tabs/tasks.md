# Implementation Plan

> Environment note: every build and check below requires `ASTRO_BASE_URL` to be supplied locally
> (`.env.local`, which must never be committed); `astro.config.mjs` exits non-zero without it.

- [ ] 1. Add Vue rendering, MDX authoring, and build-time highlighting dependencies
  - Install the Vue integration, the Vue runtime, the MDX integration, and a direct highlighter
    dependency, reusing the Shiki version already resolved in the dependency graph instead of
    introducing a second copy, then regenerate the lockfile.
  - Register the Vue and MDX integrations in the Astro build configuration so a `.vue` island is
    compiled server-side at build time and can be hydrated with `client:visible`, and so `.mdx` posts
    can embed components inline.
  - Done when the dependency manifest and build configuration carry both integrations and
    `pnpm build` still completes for the untouched site with `ASTRO_BASE_URL` supplied.
  - _Boundary: Build Tooling_
  - _Requirements: 7.5, 8.3_

- [ ] 2. Extend the quality gates to Vue components
  - Install the Vue ESLint plugin and its parser as development dependencies.
  - Add a flat-config block matching `**/*.vue` that keeps the repository's existing conventions
    (single quotes, no semicolons, import sorting) and wires the Vue parser with the TypeScript parser
    as the parser for `<script lang="ts">` blocks, including the extra file extension so `.vue`
    imports resolve.
  - Add an ambient `*.vue` module declaration that types a component's default export and its accepted
    props, so the type-check script accepts both the import and its prop usage.
  - Done when `pnpm lint:js` and `pnpm lint:ts` both exit zero with the new configuration in place.
  - _Boundary: Build Tooling_
  - _Depends: 1_
  - _Requirements: 8.1, 8.2_

- [ ] 3. Build-time resolution of the solution store
- [ ] 3.1 Define the shared language and tab contract
  - Declare the supported-language union, the ordered language descriptor (language identity,
    reader-facing label, file extension), and the tab shape carrying identity, label, extension,
    unmodified source text, and highlighted markup, plus the viewer's prop shape.
  - Keep the module free of runtime imports so the client component can import it without pulling
    build-time code into the browser bundle.
  - Done when both the resolver and the component import this contract, and a tab cannot be built
    without a label, extension, source, and highlighted markup.
  - _Boundary: Solution Tabs Types_
  - _Requirements: 1.7, 6.2_
- [ ] 3.2 Resolve a problem's implementations into ordered tabs
  - Read the problem's own directory in the solution store keyed by the article identifier,
    exact-matching one file per supported extension and ignoring every other entry.
  - Order results by the language descriptor table (Go, then Java, then Python) and drop any file
    whose content is empty or whitespace-only.
  - Return an empty set with a single build-log warning when the directory is missing, unreadable, or
    holds no supported implementation, and never throw for those cases.
  - Pass source text through unmodified so a tab's raw content is byte-identical to the stored file.
  - Done when a Go-only problem yields one Go tab and a directory holding only `.java` and `.py`
    yields exactly Java then Python.
  - _Boundary: Solutions Resolver_
  - _Depends: 3.1_
  - _Requirements: 1.2, 1.5, 5.2, 5.3, 5.4, 6.3, 6.4, 6.5, 6.6, 6.7_
- [ ] 3.3 Highlight implementations at build time with theme-variable tokens
  - Configure one memoized highlighter covering the three supported languages with the CSS-variables
    theme, shared across pages.
  - Produce per-tab `<pre><code>` markup whose text nodes are the source unchanged and whose token
    colors reference theme variables (comment, keyword, string, and the remaining published token
    names) rather than fixed colors.
  - Let a highlighting failure fail the build instead of emitting unhighlighted code.
  - Done when each returned tab carries markup that emits the theme-variable references for its
    comments, strings, and keywords, and a highlighter failure makes `pnpm build` fail loudly rather
    than ship plain text.
  - _Boundary: Solutions Resolver_
  - _Depends: 3.2_
  - _Requirements: 3.1, 3.2, 3.5, 8.3_

- [ ] 4. (P) Theme-aware token palette for highlighted source
  - Declare the foreground, background, comment, keyword, string, constant, function, and punctuation
    variables the highlighted markup reads, imported after the theme definitions reach the stylesheet
    entry point.
  - Provide a dark default plus an override set for each light theme class the blog applies to the
    document root, so a theme switch recolors code through the cascade alone.
  - Keep every token color and both chrome colors at 4.5:1 contrast against the code background, and
    keep that background distinguishable from the article surface.
  - Done when the compiled stylesheet defines the full token variable set for the dark default and for
    every light theme class, with no token variable left undefined in any theme.
  - _Boundary: Code Token Palette_
  - _Requirements: 3.2, 4.1, 4.2, 8.1_

- [ ] 5. Present implementations as an accessible tab set
- [ ] 5.1 Render the tab set with exactly one visible implementation
  - Render one tab per supplied language in the order received, each labelled with the reader-facing
    language name, with the first tab selected on first render.
  - Render the highlighted markup as the panel's preformatted code, keeping every implementation's
    panel in the rendered markup and hiding all but the selected one.
  - Expose the tab set as one labelled group of tabs, programmatically pairing each tab with its panel
    and each panel with its tab, as a single stop in the focus order.
  - Render no markup at all when no implementations are supplied: no tab control, no placeholder, no
    reserved space.
  - Document the inline authoring form in the entry component's leading comment so an author can copy
    it from the component itself.
  - Done when a temporary fixture page rendering three implementations shows one tab list, three tabs
    with the first marked selected, one visible panel while the other two stay in the markup hidden,
    and nothing but no output for an empty implementation set.
  - _Boundary: SolutionCodeTabs_
  - _Depends: 3.1, 4_
  - _Requirements: 1.1, 1.6, 1.7, 2.1, 2.2, 2.3, 3.5, 5.1, 7.2_
- [ ] 5.2 Switch implementations by keyboard and pointer
  - Change selection through one shared interaction path used by both pointer selection and keyboard
    activation, revealing the chosen panel and concealing the previous one.
  - Handle Left, Right, Home, and End while focus is in the tab set, wrapping at the ends, activating
    the newly selected tab and moving focus with it.
  - Keep the reader on the same page at the same article position: no navigation, no reload, no
    history or URL change.
  - Done when, on the temporary fixture page, Left/Right cycle across three implementations with focus
    following, Home and End jump to first and last, and Tab leaves the tab set without stopping on
    every tab.
  - _Boundary: SolutionCodeTabs_
  - _Depends: 5.1_
  - _Requirements: 1.3, 1.4, 2.4, 2.5_
- [ ] 5.3 Style the tab set for the active theme and isolate article typography
  - Use the existing theme color variables for tab chrome so the viewer follows the active theme
    without new chrome colors.
  - Distinguish the selected tab by structure (border or underline) as well as color, and give the
    focused tab a focus indicator distinct from selection styling.
  - Contain wide lines inside the code panel with a keyboard-reachable scroll container so every
    character of an over-wide line is reachable while the article never scrolls horizontally.
  - Keep the article's paragraph, inline-code, and preformatted-block typography rules out of the
    viewer's internal layout.
  - Done when each supported theme renders distinguishable labels and tokens, a non-first tab survives
    a theme switch without a reload, and a fixture line wider than the panel scrolls inside the panel.
  - _Boundary: SolutionCodeTabs_
  - _Depends: 5.2, 4_
  - _Requirements: 2.6, 2.7, 3.3, 3.4, 4.1, 4.2, 4.3, 4.4_

- [ ] 6. Wire the viewer into solution pages
- [ ] 6.1 Build the authoring entry component that resolves and mounts the viewer
  - Give authors one component that takes the problem identifier, resolves the problem's tabs during
    the build, and mounts the viewer island with those tabs.
  - Keep posts that do not embed the component on exactly today's rendering path: no resolver call, no
    island, no markup change.
  - Author `<SolutionCodeTabs identifier="…" />` on its own line in an `.mdx` post body; the
    published page presents the viewer at that position, between the surrounding article blocks.
  - Require no per-language configuration from the author for any language the problem implements, and
    render nothing at the component's position when the problem has no implementations.
  - Done when a page that embeds the component presents a tab list between the article blocks that
    surround it in the source, and a post that does not embed it is unchanged.
  - _Boundary: Slug Page Composition_
  - _Depends: 3.3_
  - _Requirements: 5.1, 5.4, 6.1, 6.7, 7.3, 7.4, 7.5_
- [ ] 6.2 Mount the viewer island with resolved tabs
  - Render the tab list and a panel per implementation, with the first panel visible, passing the tabs
    and the problem identifier to the island as serialized props.
  - Hydrate the island on visibility so switching works after load while the server-rendered tabs and
    first panel stay readable with scripts unavailable.
  - Done when a page embedding the component carries the tab list and every implementation's source
    text in its served output, and switching tabs issues no server-side or backend request.
  - _Boundary: Slug Page Composition_
  - _Depends: 5.3, 6.1_
  - _Requirements: 1.1, 6.1, 7.1, 7.2, 7.3, 8.3_
- [ ] 6.3 Enable MDX authoring and convert the reference post
  - Widen the content-collection loader glob so `.md` and `.mdx` posts share one collection without a
    schema change, and make the post generator emit `.mdx` so new posts can embed components.
  - Convert the reference post to `.mdx`, place the component where the article should present the
    tabs, and migrate any raw-HTML block whose whitespace matters (ASCII diagrams) to a fenced `text`
    block so MDX cannot collapse it; remove now-duplicated static source listings.
  - Done when the converted post rebuilds with its article text unchanged apart from the intended
    removals, the remaining `.md` posts render exactly as before, and the component appears between
    the headings that surround it in the source.
  - _Boundary: Slug Page Composition_
  - _Depends: 6.2_
  - _Requirements: 4.3, 7.4, 7.5_

- [ ] 7. Validation
- [ ] 7.1 Verify resolution against temporary multi-language fixtures
  - Create temporary, uncommitted `.java` and `.py` implementations beside one problem's Go file and
    check the resolver returns exactly Go, Java, Python in that order.
  - Check that a whitespace-only implementation is dropped, an unsupported file in the problem
    directory is ignored, and a tab's raw content equals the file read as UTF-8 including tabs and the
    trailing newline.
  - Check that a missing problem directory and a directory with zero supported files both yield an
    empty set without throwing, then remove the temporary fixtures.
  - Done when every check passes and the committed store is byte-identical to before the check.
  - _Boundary: Solutions Resolver_
  - _Depends: 3.3_
  - _Requirements: 1.2, 1.5, 3.1, 5.2, 5.3, 5.4, 6.4, 6.5, 6.6_
- [ ] 7.2 Verify built output, placement, and non-embedding post regression
  - Build and extract the converted page's text content to confirm one tab list, one tab and one
    panel per implementation, selection on exactly the first tab, and every other panel hidden in the
    extracted HTML — asserting on extracted values, not on formatting, since the build minifies markup.
  - Confirm the tab list sits between the article blocks that surround the component in the source,
    that the extracted text carries a distinctive line from a stored implementation, and that a post
    which does not embed the component has no tab list and no island script reference.
  - Compare every preserved preformatted block against the pre-conversion build to prove no whitespace
    or content was lost while migrating the reference post; restore any temporary fixtures afterwards.
  - Done when the built output proves placement, the embedded source text, unchanged preformatted
    content, and the untouched non-embedding page.
  - _Boundary: Slug Page Composition_
  - _Depends: 6.2, 6.3, 4_
  - _Requirements: 1.1, 1.6, 2.1, 2.2, 5.1, 5.4, 6.1, 7.2, 7.4, 7.5_
- [ ] 7.3 Run the delivery gates and human-observable checks
  - Run the lint, type-check, and production build gates and require all three to exit zero.
  - With three fixture languages live, check that assistive technology announces one labelled tab list
    with each tab named by language, that the selected tab is distinguishable without color, and that
    the focus ring differs from selection styling.
  - Check that each supported theme keeps labels and tokens legible, that a non-first tab survives a
    theme switch, and that a page with the viewer has article typography matching a page without it
    viewer.
  - Done when `pnpm lint:js`, `pnpm lint:ts`, and `pnpm build` exit zero and every check above is
    observed on a page that includes the viewer.
  - _Boundary: Build Tooling_
  - _Depends: 7.2, 4_
  - _Requirements: 2.3, 2.6, 2.7, 3.3, 3.4, 4.1, 4.2, 4.3, 8.1, 8.2, 8.3_
