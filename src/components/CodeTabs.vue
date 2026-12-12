<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'

import type { CodeTabsProps, SolutionCodeTab } from '@/types/solution'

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
// follows a language change (Requirement 4.1).
const copyLabel = computed(() =>
  activeTab.value
    ? `Copy ${activeTab.value.label} implementation to clipboard`
    : 'Copy implementation to clipboard',
)

function selectTab(index: number) {
  selectedIndex.value = index
}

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
  selectedIndex.value = nextIndex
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
        Glyph body inlined from @iconify-json/bi (clipboard); the icon set is a
        build-time, .astro-only dependency and must not enter this island bundle.
      -->
      <button
        type="button"
        :aria-label="copyLabel"
        class="code-tabs__copy"
      >
        <svg
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
          focusable="false"
          class="code-tabs__copy-icon"
        >
          <g fill="currentColor"><path d="M4 1.5H3a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3.5a2 2 0 0 0-2-2h-1v1h1a1 1 0 0 1 1 1V14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1h1z" /><path d="M9.5 1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5zm-3-1A1.5 1.5 0 0 0 5 1.5v1A1.5 1.5 0 0 0 6.5 4h3A1.5 1.5 0 0 0 11 2.5v-1A1.5 1.5 0 0 0 9.5 0z" /></g>
        </svg>
        <span>Copy</span>
      </button>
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
 * same recipe so it belongs to the viewer in every theme.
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
.code-tabs__copy:focus-visible,
.code-tabs__panel:focus-visible {
  outline: 2px solid var(--color-primary, #ffa116);
  outline-offset: 2px;
}

/* Trailing control; margin-left pushes it to the end without absolute positioning. */
.code-tabs__copy {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 44px;
  margin-left: auto;
  padding: 0.5rem 0.75rem;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.25;
  color: color-mix(in srgb, var(--color-style-primary-text) 70%, var(--color-site-bg));
  cursor: pointer;
  transition:
    color 150ms ease,
    background-color 150ms ease;
}

.code-tabs__copy:hover {
  color: var(--color-style-primary-text);
  background-color: color-mix(in srgb, var(--color-style-primary-text) 10%, transparent);
}

.code-tabs__copy-icon {
  flex: none;
  width: 1rem;
  height: 1rem;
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
