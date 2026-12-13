<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'

import type { CodeTabsProps, SolutionCodeTab } from '@/types/solution'
import { type CopyOutcome, copyTextToClipboard } from '@/utils/clipboard'

type CopyStatus = 'idle' | 'copied' | 'failed'

const COPY_FEEDBACK_MS = 2000

const props = defineProps<CodeTabsProps>()

let parsedTabs: SolutionCodeTab[] = []
try {
  parsedTabs = JSON.parse(props.tabsJson) as SolutionCodeTab[]
} catch {
  parsedTabs = []
}
const tabs = ref(parsedTabs)

const selectedIndex = ref(0)

const activeTab = computed<SolutionCodeTab | undefined>(() => tabs.value[selectedIndex.value])

// Name the action and the language it applies to; derived from activeTab so it
// follows a language change (Requirement 4.1). The accessible name states the
// action and is therefore stable across feedback states.
const copyLabel = computed(() =>
  activeTab.value
    ? `Copy ${activeTab.value.label} implementation to clipboard`
    : 'Copy implementation to clipboard',
)

const copyStatus = ref<CopyStatus>('idle')
let resetTimer: ReturnType<typeof setTimeout> | undefined
let disposed = false

// Visible label per state: the text, not the colour, carries the meaning.
const copyVisibleLabel = computed(() => {
  switch (copyStatus.value) {
    case 'copied':
      return 'Copied'
    case 'failed':
      return 'Copy failed'
    default:
      return 'Copy'
  }
})

const announcement = computed(() => {
  const label = activeTab.value?.label ?? ''
  switch (copyStatus.value) {
    case 'copied':
      return `Copied ${label} implementation`
    case 'failed':
      return `Could not copy ${label} implementation`
    default:
      return ''
  }
})

// Cancel the pending reset and return to the default appearance; every path back
// to idle goes through here so no timer is ever left to fire later.
function clearFeedback(): void {
  if (resetTimer !== undefined) {
    clearTimeout(resetTimer)
    resetTimer = undefined
  }
  copyStatus.value = 'idle'
}

async function handleCopy(): Promise<void> {
  // Clear first so a repeat activation restarts the period from zero.
  clearFeedback()

  const tab = activeTab.value
  if (!tab) return

  // Read the presented tab's source at activation time, never a cached copy, so a
  // freshly switched language is the one copied (Requirement 1.3).
  const activatedIndex = selectedIndex.value
  const outcome: CopyOutcome = await copyTextToClipboard(tab.content).catch(() => 'failed')

  // The island may have unmounted while the copy was in flight; an in-flight
  // continuation must not resurrect feedback after that.
  if (disposed) return

  // The reader may have switched language while the write was still in flight.
  // Its outcome belongs to a language that is no longer presented, so showing it
  // would leave a notice that a tab switch was supposed to clear and would
  // announce the copied language's outcome under the wrong name (Requirement 3.3).
  if (activatedIndex !== selectedIndex.value) return

  // An overlapping earlier activation can resolve after this one started; cancel
  // the timer it armed so the visible period is not trimmed by a stale handle.
  if (resetTimer !== undefined) {
    clearTimeout(resetTimer)
    resetTimer = undefined
  }

  copyStatus.value = outcome
  resetTimer = setTimeout(() => {
    resetTimer = undefined
    copyStatus.value = 'idle'
  }, COPY_FEEDBACK_MS)
}

// The only writer of selectedIndex; the click handler and the keyboard handler
// both route through it so either path clears a showing outcome (Requirement 3.3).
function selectTab(index: number) {
  clearFeedback()
  selectedIndex.value = index
}

onBeforeUnmount(() => {
  disposed = true
  clearFeedback()
})

function handleKeydown(event: KeyboardEvent, index: number) {
  const tabsArray = tabs.value
  if (tabsArray.length === 0) return

  let nextIndex = index
  switch (event.key) {
    case 'ArrowLeft':
      event.preventDefault()
      nextIndex = (index - 1 + tabsArray.length) % tabsArray.length
      break
    case 'ArrowRight':
      event.preventDefault()
      nextIndex = (index + 1) % tabsArray.length
      break
    case 'Home':
      event.preventDefault()
      nextIndex = 0
      break
    case 'End':
      event.preventDefault()
      nextIndex = tabsArray.length - 1
      break
    default:
      return
  }
  selectTab(nextIndex)
  nextTick(() => {
    const tab = document.getElementById(`tab-${props.identifier}-${tabsArray[nextIndex].lang}`)
    tab?.focus()
  })
}
</script>

<template>
  <div
    v-if="tabs.length > 0"
    class="not-prose code-tabs text-style-primary-text"
  >
    <div class="code-tabs__header">
      <div
        role="tablist"
        :aria-label="`Code implementations for ${identifier}`"
        aria-orientation="horizontal"
        class="code-tabs__tabs"
      >
        <button
          v-for="(tab, index) in tabs"
          :id="`tab-${identifier}-${tab.lang}`"
          :key="tab.lang"
          role="tab"
          :aria-selected="index === selectedIndex"
          :aria-controls="`panel-${identifier}-${tab.lang}`"
          :tabindex="index === selectedIndex ? 0 : -1"
          class="code-tabs__tab"
          :class="{ 'code-tabs__tab--selected': index === selectedIndex }"
          @click="selectTab(index)"
          @keydown="handleKeydown($event, index)"
        >
          {{ tab.label }}
        </button>
      </div>

      <!--
        Native button with no tabindex override, after the tablist in DOM order,
        so one forward Tab from the tab set reaches it (Requirements 4.2, 4.3).
        Glyph bodies inlined from @iconify-json/bi (clipboard, clipboard-check,
        clipboard-x); the icon set is a build-time, .astro-only dependency and
        must not enter this island bundle. The label text, not the glyph colour,
        carries the outcome (Requirements 3.2, 4.5).
      -->
      <span class="code-tabs__copy-slot">
        <button
          type="button"
          :aria-label="copyLabel"
          class="code-tabs__copy"
          :class="`code-tabs__copy--${copyStatus}`"
          @click="handleCopy"
        >
          <svg
            v-if="copyStatus === 'idle'"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden="true"
            focusable="false"
            class="code-tabs__copy-icon"
          >
            <g fill="currentColor"><path d="M4 1.5H3a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3.5a2 2 0 0 0-2-2h-1v1h1a1 1 0 0 1 1 1V14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1h1z" /><path d="M9.5 1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5zm-3-1A1.5 1.5 0 0 0 5 1.5v1A1.5 1.5 0 0 0 6.5 4h3A1.5 1.5 0 0 0 11 2.5v-1A1.5 1.5 0 0 0 9.5 0z" /></g>
          </svg>
          <svg
            v-else-if="copyStatus === 'copied'"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden="true"
            focusable="false"
            class="code-tabs__copy-icon"
          >
            <g fill="currentColor"><path
              fill-rule="evenodd"
              d="M10.854 7.146a.5.5 0 0 1 0 .708l-3 3a.5.5 0 0 1-.708 0l-1.5-1.5a.5.5 0 1 1 .708-.708L7.5 9.793l2.646-2.647a.5.5 0 0 1 .708 0"
            /><path d="M4 1.5H3a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3.5a2 2 0 0 0-2-2h-1v1h1a1 1 0 0 1 1 1V14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1h1z" /><path d="M9.5 1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5zm-3-1A1.5 1.5 0 0 0 5 1.5v1A1.5 1.5 0 0 0 6.5 4h3A1.5 1.5 0 0 0 11 2.5v-1A1.5 1.5 0 0 0 9.5 0z" /></g>
          </svg>
          <svg
            v-else
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden="true"
            focusable="false"
            class="code-tabs__copy-icon"
          >
            <g fill="currentColor"><path
              fill-rule="evenodd"
              d="M6.146 7.146a.5.5 0 0 1 .708 0L8 8.293l1.146-1.147a.5.5 0 1 1 .708.708L8.707 9l1.147 1.146a.5.5 0 0 1-.708.708L8 9.707l-1.146 1.147a.5.5 0 0 1-.708-.708L7.293 9L6.146 7.854a.5.5 0 0 1 0-.708"
            /><path d="M4 1.5H3a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3.5a2 2 0 0 0-2-2h-1v1h1a1 1 0 0 1 1 1V14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1h1z" /><path d="M9.5 1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5zm-3-1A1.5 1.5 0 0 0 5 1.5v1A1.5 1.5 0 0 0 6.5 4h3A1.5 1.5 0 0 0 11 2.5v-1A1.5 1.5 0 0 0 9.5 0z" /></g>
          </svg>
          <span class="code-tabs__copy-label">{{ copyVisibleLabel }}</span>
        </button>
      </span>
    </div>

    <!--
      Outcome announcement for assistive technology. It sits after the header so
      it is not part of the tab set's or the control's accessible name, and it is
      clipped rather than hidden so the live region stays in the accessibility
      tree and text changes are announced (Requirement 4.4).
    -->
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      class="code-tabs__status"
    >
      {{ announcement }}
    </div>

    <div
      v-for="(tab, index) in tabs"
      :id="`panel-${identifier}-${tab.lang}`"
      :key="tab.lang"
      role="tabpanel"
      class="code-tabs__panel bg-site-bg"
      :aria-labelledby="`tab-${identifier}-${tab.lang}`"
      :hidden="index === selectedIndex ? undefined : true"
      tabindex="0"
    >
      <!-- Shiki's codeToHtml already returns a full <pre class="shiki"><code> block. -->
      <div
        class="code-tabs__code"
        v-html="tab.highlightedHtml"
      />
    </div>
  </div>
</template>

<style scoped>
/*
 * Surfaces are built with color-mix() over the theme's primary-text token
 * rather than Tailwind color utilities: the site has no neutral text/border
 * token (the style-* text tokens are the text colour and the orange accent),
 * and a utility backed by an undefined token is silently dropped. color-mix
 * against --color-site-bg (kept in use by bg-site-bg on the panel, so the
 * token is always emitted into :root) stays neutral in every theme and
 * follows a live theme switch without a reload. The copy control reuses that
 * same recipe for its text, border and hover surface so it belongs to the
 * viewer in every theme, and only its outcome accent departs from it: the
 * status colours (--c-leetcode-easy/--c-leetcode-hard) reach 2.8:1 and 3.6:1
 * against the light theme's surface, so they colour the glyph and the border
 * while the label keeps the primary-text mix and the state text carries the
 * meaning. Nothing here is a fixed colour, so a live theme switch repaints.
 */
.code-tabs {
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--color-style-primary-text) 16%, transparent);
  border-radius: 0.75rem;
}

/*
 * Header wrapper: it keeps the layout and spacing the tablist carried before the
 * copy control existed, so the tabs look unchanged.
 */
.code-tabs__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
  padding: 0.5rem;
  background-color: color-mix(in srgb, var(--color-style-primary-text) 7%, var(--color-site-bg));
  border-bottom: 1px solid color-mix(in srgb, var(--color-style-primary-text) 12%, transparent);
}

/* The tab set holds only tabs (ARIA tabs pattern) and groups them as before. */
.code-tabs__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  min-width: 0;
}

.code-tabs__tab {
  min-height: 44px;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.25;
  color: color-mix(in srgb, var(--color-style-primary-text) 70%, var(--color-site-bg));
  cursor: pointer;
  transition:
    color 150ms ease,
    background-color 150ms ease,
    box-shadow 150ms ease;
}

.code-tabs__tab:hover {
  color: var(--color-style-primary-text);
  background-color: color-mix(in srgb, var(--color-style-primary-text) 10%, transparent);
}

.code-tabs__tab--selected {
  font-weight: 600;
  color: var(--color-style-primary-text);
  background-color: var(--color-site-bg);
  box-shadow:
    0 1px 2px rgb(0 0 0 / 0.18),
    inset 0 0 0 1px color-mix(in srgb, var(--color-style-primary-text) 12%, transparent);
}

.code-tabs__tab--selected:hover {
  background-color: var(--color-site-bg);
}

.code-tabs__tab:focus-visible,
.code-tabs__panel:focus-visible {
  outline: 2px solid var(--color-primary, #ffa116);
  outline-offset: 2px;
}

/*
 * Trailing slot; margin-left pushes it to the end without absolute
 * positioning, so the control can never sit over the code panel. The slot owns
 * the reserved inline size, sized to the "Copied" state: icon, gap, label,
 * padding and border need 98.41 px against the control's 14 px font, so
 * 7.25em (101.5 px) reserves it with headroom. "Copy" fits inside the same
 * box, so the common idle -> copied transition never resizes the control.
 * "Copy failed" (140.41 px) is wider than the reservation and grows into the
 * header when it shows; the button's automatic minimum size keeps the label
 * unclipped. The min() lets a viewer narrower than that reservation shrink
 * the slot instead of pushing it past the header.
 */
.code-tabs__copy-slot {
  display: flex;
  flex: none;
  /* The control's font, so the em-based reservation below stays in its scale. */
  font-size: 0.875rem;
  margin-left: auto;
  min-inline-size: min(7.25em, 100%);
}

/*
 * The control fills the slot rather than hugging its label, so its BORDER BOX
 * stays the same size across the idle -> copied transition. A box sized to its
 * own label changes when "Copy" becomes "Copied" (81.6 px -> 98.4 px): the
 * border, the focus ring and the click target shift under the pointer on
 * every activation, and an assistive technology's cursor rectangle is left
 * drawn around the box it measured before the label changed. box-sizing keeps
 * the state border inside the slot's reserved width.
 */
.code-tabs__copy {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  box-sizing: border-box;
  inline-size: 100%;
  min-height: 44px;
  padding: 0.5rem 0.75rem;
  border: 1px solid color-mix(in srgb, var(--color-style-primary-text) 16%, transparent);
  border-radius: 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.25;
  color: color-mix(in srgb, var(--color-style-primary-text) 70%, var(--color-site-bg));
  cursor: pointer;
  transition:
    color 150ms ease,
    border-color 150ms ease,
    background-color 150ms ease;
}

.code-tabs__copy:hover {
  color: var(--color-style-primary-text);
  background-color: color-mix(in srgb, var(--color-style-primary-text) 10%, transparent);
}

/* The label never takes the status accent; only the glyph and the border do. */
.code-tabs__copy-label {
  color: color-mix(in srgb, var(--color-style-primary-text) 70%, var(--color-site-bg));
}

.code-tabs__copy:hover .code-tabs__copy-label {
  color: var(--color-style-primary-text);
}

/*
 * Outcome accents, glyph and border only. The glyph mixes the status colour
 * towards the theme's primary text so it keeps the hue but stays a visible
 * graphic in both themes (the bare token is 2.4:1 against the light header and
 * 5.25:1 against the dark one); the label keeps the primary-text mix. Compound
 * selectors so the accent survives the hover rule above, which sets the same
 * specificity.
 */
.code-tabs__copy.code-tabs__copy--copied {
  color: color-mix(in srgb, var(--c-leetcode-easy) 70%, var(--color-style-primary-text));
  border-color: color-mix(in srgb, var(--c-leetcode-easy) 70%, transparent);
}

.code-tabs__copy.code-tabs__copy--failed {
  color: color-mix(in srgb, var(--c-leetcode-hard) 70%, var(--color-style-primary-text));
  border-color: color-mix(in srgb, var(--c-leetcode-hard) 70%, transparent);
}

/*
 * A wider ring plus a soft halo, so the focus indicator stays distinguishable
 * from the control's default border and from the copied/failed accents that
 * recolour that border (Requirement 4.6). The outline itself is kept.
 */
.code-tabs__copy:focus-visible {
  outline: 3px solid var(--color-primary, #ffa116);
  outline-offset: 2px;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-primary, #ffa116) 45%, transparent);
}

.code-tabs__copy-icon {
  flex: none;
  width: 1rem;
  height: 1rem;
}

/*
 * Visually hidden but still rendered and exposed: display:none or
 * visibility:hidden would remove the live region from the accessibility tree
 * and its text changes would never be announced.
 */
.code-tabs__status {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

.code-tabs__panel {
  overflow-x: auto;
  padding: 1rem 1.25rem;
}

/* v-html output is outside the scoped-attribute boundary, so it is reached with :deep(). */
.code-tabs__code :deep(pre) {
  margin: 0;
  padding: 0;
  background-color: transparent;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
  font-size: 0.875rem;
  line-height: 1.65;
  tab-size: 4;
}

@media (prefers-reduced-motion: reduce) {
  .code-tabs__tab,
  .code-tabs__copy {
    transition: none;
  }
}
</style>
