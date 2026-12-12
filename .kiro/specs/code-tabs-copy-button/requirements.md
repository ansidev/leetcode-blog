# Requirements Document

## Introduction

Solution pages present one problem's language implementations as a tab set, one implementation visible
at a time, with the stored source highlighted in place. A reader who wants that source in an editor
must currently select it by hand across preformatted code — losing indentation, fighting line wrapping
on narrow screens, and struggling on touch devices — even though the exact source is already on the
page. This feature adds a copy action to the tab viewer so the reader can put the currently visible
implementation on the clipboard in one step, confirm that it happened, and keep working. The
observable subjects are the **reader** on a published solution page (with a pointer, a keyboard, or a
screen reader, in any of the blog's themes) and the **maintainer** who builds and ships the site.

## Boundary Context

- **In scope**: taking the exact source of the implementation currently presented by the tab viewer
  onto the clipboard; keeping that copy possible when the browser's modern clipboard facility is
  absent or refuses; the transient confirmation (and failure notice) after the action, its timing, and
  its reset; the control's placement inside the viewer, its appearance in every theme, and its
  keyboard and screen-reader operation.
- **Out of scope**: switching, ordering, highlighting, or resolving the tab viewer's implementations
  (owned by the `solution-code-tabs` feature); copying a language that is not currently presented, or
  copying several languages at once; download, "open in new tab", line numbering, and line-range
  links; any change to the tab data the page supplies to the viewer; a test framework or automated
  browser suite for the repository.
- **Adjacent expectations**: the copy control relies on the viewer already holding each tab's
  unmodified source text, and it must not disturb the tab viewer's existing switching, keyboard model,
  theme response, or the prose typography restored by `prose-purgecss-fix`. Clipboard facility
  availability, fallback mechanism, and control markup are settled in design, not here.
- **Assumption under review**: the copy control appears whenever the viewer presents at least one
  implementation, including problems that implement a single language, and is absent whenever the
  viewer renders nothing.

## Requirements

### Requirement 1: Copy the presented implementation

**Objective:** As a reader, I can take the language implementation I am looking at onto my clipboard in
one action, exactly as it is stored.

#### Acceptance Criteria

1. Where a problem has at least one implementation, the solution code tab viewer shall present one
   copy control alongside the implementation it currently presents.
2. When a reader activates the copy control, the solution code tab viewer shall place the presented
   implementation's source on the clipboard character for character as stored, preserving indentation,
   blank lines, and line breaks.
3. When a reader has switched to a different language and then activates the copy control, the
   solution code tab viewer shall copy that language's implementation, not the language presented
   before the switch.
4. The solution code tab viewer shall copy only the presented implementation's source, excluding tab
   labels, language names, and any other language's implementation.
5. The solution code tab viewer shall present exactly one copy control regardless of how many
   languages a problem implements, and that control shall always apply to the language currently
   presented.
6. If the viewer presents no implementation for a problem, then it shall present no copy control.

### Requirement 2: Copy survives an unavailable or refused clipboard facility

**Objective:** As a reader whose browser does not grant the modern clipboard facility, or refuses it at
the moment I ask, I still get the implementation copied whenever the browser allows any route to the
clipboard.

#### Acceptance Criteria

1. If the reader's browser does not offer the modern clipboard write facility, then the solution code
   tab viewer shall still place the presented implementation on the clipboard when the copy control is
   activated, using an available alternative route.
2. If a copy attempt fails by every available route, then the solution code tab viewer shall not
   report the copy as successful.
3. While the solution code tab viewer performs a copy, it shall leave the page's content, the
   presented language, the focused element, and the reader's scroll position unchanged.
4. When a copy completes through an alternative route, the copied text shall satisfy Requirement 1.2
   exactly as a copy through the modern facility would.

### Requirement 3: Transient confirmation

**Objective:** As a reader, I get immediate, brief evidence that my copy happened, and the control
returns to normal on its own.

#### Acceptance Criteria

1. When a copy succeeds, the solution code tab viewer shall show a success confirmation and shall
   revert the control to its default appearance within about two seconds without further reader
   action.
2. When a copy fails, the solution code tab viewer shall show a failure notice that is distinguishable
   from both the success confirmation and the default appearance, and shall revert the control within
   about two seconds without further reader action.
3. When the reader switches language tabs while a confirmation or failure notice is showing, the
   solution code tab viewer shall clear it and restore the control's default appearance.
4. When the reader activates the copy control again while a confirmation or failure notice is showing,
   the solution code tab viewer shall perform the copy and restart the confirmation period.
5. The solution code tab viewer shall not leave a confirmation or failure notice showing after the
   reader has left the page or after the confirmation period has elapsed.

### Requirement 4: Keyboard and screen-reader operation

**Objective:** As a reader who uses a keyboard or a screen reader, I can find, understand, and operate
the copy control and learn its outcome without a mouse or without seeing the screen.

#### Acceptance Criteria

1. The solution code tab viewer shall expose the copy control to assistive technology as a control
   whose accessible name identifies the copy action and the language it applies to.
2. The solution code tab viewer shall make the copy control reachable and operable by keyboard, and
   shall place it in the page's focus order.
3. The solution code tab viewer shall place the copy control immediately after the tab set in the
   page's focus order, so one forward keyboard move from the tab set reaches it.
4. When a copy succeeds or fails, the solution code tab viewer shall announce the outcome to assistive
   technology without moving focus away from the control the reader is on.
5. The solution code tab viewer shall distinguish the success confirmation and the failure notice from
   the default appearance by text, not by color alone.
6. While the copy control has keyboard focus, the solution code tab viewer shall show a focus indicator
   that is distinguishable from the control's default and confirmed appearances.

### Requirement 5: Theme-aware appearance inside the article

**Objective:** As a reader in any of the blog's themes, the copy control belongs to the tab viewer,
stays readable, and does not disturb the article or the code around it.

#### Acceptance Criteria

1. While the blog is rendered in any of its supported themes, the solution code tab viewer shall use
   that theme's colors for the copy control and shall keep the control's label and any confirmation
   text visibly distinguishable from their background.
2. When the reader switches the blog's theme, the solution code tab viewer shall adopt the newly
   selected theme's colors for the copy control without a page reload and without changing the
   presented language.
3. While the copy control is present, the surrounding article typography shall render the same as it
   does with the copy control absent, and the article body's paragraph, inline-code, and
   preformatted-block rules shall stay out of the control's own text.
4. Where the viewer is narrower than the space its tabs and copy control need, the solution code tab
   viewer shall keep both the tab labels and the copy control inside the viewer without clipping,
   overlapping, or forcing the article to scroll horizontally.
5. The copy control shall not cover or overlap the presented implementation's source.

### Requirement 6: Delivery gates

**Objective:** As a maintainer, I land the copy control through the repository's existing gates, with
no new tooling and no new runtime dependency.

#### Acceptance Criteria

1. When a maintainer runs the repository's lint gate, it shall pass for all added and modified source,
   including the viewer's own source files.
2. When a maintainer runs the repository's type-check gate, it shall pass.
3. When a maintainer runs the production build, it shall complete successfully and the pages that
   include the viewer shall publish with the copy control present.
4. The published site's dependency set shall be unchanged by this feature, so the copy control adds no
   new runtime package to what the browser downloads.
5. The repository's verification of this feature shall not require a test framework or automated
   browser suite that the repository does not already run.

## Out of Scope

- Copying a language that is not currently presented, copying every language at once, or a
  "copy all implementations" action.
- Download, "open in new tab", line numbering, and line-range links.
- The tab viewer's switching, ordering, highlighting, empty-state handling, and build-time resolution;
  any change to the tab data the page supplies to the viewer.
- Changing the solution store's layout or seeded content, post scaffolding, the content-collection
  schema, or the problem list data.
- Changes to the article body's prose typography, to other components, or to how a post opts into the
  viewer.
- Clipboard history, server-side storage of copied content, and any network request made by the copy
  action.
