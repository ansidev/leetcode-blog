<script setup lang="ts">
import { nextTick, ref } from 'vue'

import type { SolutionCodeTab } from '@/types/solution'

const props = defineProps<{
  tabsJson: string
  identifier: string
}>()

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
    class="not-prose"
  >
    <div
      role="tablist"
      :aria-label="`Code implementations for ${identifier}`"
      class="flex border-b border-style-primary-border mb-2"
    >
      <button
        v-for="(tab, index) in tabs"
        :id="`tab-${identifier}-${tab.lang}`"
        :key="tab.lang"
        role="tab"
        :aria-selected="index === selectedIndex"
        :aria-controls="`panel-${identifier}-${tab.lang}`"
        :tabindex="index === selectedIndex ? 0 : -1"
        class="px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-style-secondary-text focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg border-b-2 border-transparent"
        :class="[
          index === selectedIndex
            ? 'border-style-primary-border text-primary'
            : 'border-transparent text-style-secondary-text hover:text-style-primary-text',
        ]"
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
      :aria-labelledby="`tab-${identifier}-${tab.lang}`"
      :hidden="index === selectedIndex ? undefined : true"
      tabindex="0"
      class="overflow-x-auto rounded-md border border-style-primary-border bg-site-bg p-4"
    >
      <!-- Shiki's codeToHtml already returns a full <pre class="shiki"><code> block. -->
      <div
        class="solution-code"
        v-html="tab.highlightedHtml"
      />
    </div>
  </div>
</template>

<style scoped>
/* v-html output is outside the scoped-attribute boundary, so it is reached with :deep(). */
.solution-code :deep(pre) {
  margin: 0;
  padding: 0;
  background-color: transparent;
}
</style>
