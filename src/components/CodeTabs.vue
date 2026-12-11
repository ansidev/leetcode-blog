<script setup lang="ts">
import { nextTick, ref } from 'vue'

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
    <div
      role="tablist"
      :aria-label="`Code implementations for ${identifier}`"
      aria-orientation="horizontal"
      class="code-tabs__header"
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
 * follows a live theme switch without a reload.
 */
.code-tabs {
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--color-style-primary-text) 16%, transparent);
  border-radius: 0.75rem;
}

.code-tabs__header {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  padding: 0.5rem;
  background-color: color-mix(in srgb, var(--color-style-primary-text) 7%, var(--color-site-bg));
  border-bottom: 1px solid color-mix(in srgb, var(--color-style-primary-text) 12%, transparent);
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
  .code-tabs__tab {
    transition: none;
  }
}
</style>
