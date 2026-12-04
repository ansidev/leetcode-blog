- [ ] 1. Capture the pre-change baseline before touching the build configuration
  - Ensure dependencies are installed from the committed lockfile and that `.env.local` supplies `ASTRO_BASE_URL`; `.env.local` is gitignored and must not be committed.
  - Run the production build on the unmodified configuration and archive the emitted layout stylesheet outside the repository.
  - From that archive, extract the class-selector set, the raw and gzip byte counts, and the build's warning output, and record those baseline figures in `research.md` if not already present.
  - Observable: an archived pre-change stylesheet plus its class-selector set, byte counts, and warning baseline exist and are referenced by later tasks.
  - _Boundary: MeasurementRecord_
  - _Requirements: 3.3, 4.1, 4.2, 5.3_

- [ ] 2. Remove the stylesheet purging stage from the build configuration
  - Delete the `astro-purgecss` import and the `purgecss()` entry from the `integrations` array in `astro.config.mjs`, leaving `partytown`, `sitemap`, and `compress`.
  - Observable: `astro.config.mjs` contains no `purgecss` reference, and `integrations` lists exactly three entries.
  - _Boundary: BuildConfiguration_
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [ ] 3. Drop the unused stylesheet-purge dependency and regenerate the lockfile
  - Remove `astro-purgecss` from the dependency manifest with the package manager rather than by hand.
  - Confirm a frozen-lockfile install succeeds, and that the lockfile diff removes only `astro-purgecss` and its transitive tree.
  - Observable: `package.json` has no `astro-purgecss` entry, the lockfile contains no `purgecss` resolution, and a frozen-lockfile install exits successfully.
  - _Boundary: DependencyManifest_
  - _Requirements: 1.1_

- [ ] 4. Integration: verify the post-change build against the archived baseline
  - Build once and keep this artifact as the authoritative post-change stylesheet; later measurement reuses it rather than rebuilding.
  - Assert on that artifact: at least 89 `prose :where` occurrences, and one rule each for `p`, `pre`, `code`, `h1`, `h2`, `h3`, `h4`, `ul`, `ol`, `blockquote`, `table`.
  - Assert the `not-prose` escape-hatch guard is present, the asset is a single minified file, and the checklist marker selectors survive.
  - Assert the class-selector set is a superset of the set archived in task 1: zero class rules lost.
  - Compare the build's warning output with the baseline from task 1 and confirm no new warnings are attributable to the change.
  - Observable: assertion output shows 89+ prose rules, the guard present, zero lost class selectors, and no new build warnings.
  - _Depends: 1, 2, 3_
  - _Boundary: BuildConfiguration, DependencyManifest_
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 3.2, 3.3, 5.3_

- [ ] 5. Record the stylesheet size cost of the change
  - Measure raw and gzip byte counts of the artifact produced in task 4; do not rebuild, so both sides of the comparison come from the same command and counting method.
  - Restate the pre-change baseline from task 1 (25,665 B raw / 4,757 B gzip) alongside the new figures in the change description.
  - Observable: the change description states both before/after pairs in raw and gzip bytes and names the build artifact each figure came from.
  - _Depends: 4_
  - _Boundary: MeasurementRecord_
  - _Requirements: 4.1, 4.2, 4.3_

- [ ] 6. Confirm no styling regression across the site
  - Serve the production build and inspect a solution page containing inline code, superscript, and a code block, in both light and dark theme.
  - Confirm heading scale, paragraph and list spacing, inline-code background/padding/radius, the `#0d1117` code-block background, and table styling.
  - Confirm the home page, a listing page, the header, the theme selector, and the badges are unchanged.
  - Observable: prose typeset correctly in both themes, with no visual change to page chrome or non-prose pages.
  - _Depends: 4_
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.4_

- [ ] 7. Run the lint and type-check gates
  - Run the JavaScript/TypeScript lint gate and the type-check gate.
  - Observable: both gates exit successfully with no new diagnostics attributable to the change.
  - _Requirements: 5.1, 5.2_
