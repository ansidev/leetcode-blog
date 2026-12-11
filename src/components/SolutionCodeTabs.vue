<script setup lang="ts">
import { onMounted, ref } from 'vue'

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

// Debug: log tabs on mount
onMounted(() => {
  console.log('[SolutionCodeTabs] tabs:', tabs.value)
  console.log('[SolutionCodeTabs] props.tabsJson:', props.tabsJson?.slice(0, 200))
})
</script>

<template>
  <div class="not-prose">
    <template v-if="tabs.length > 0">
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
          class="px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-style-primary focus-visible:ring-offset-2 focus-visible:ring-offset-style-bg border-b-2 border-transparent"
          :class="[
            index === selectedIndex
              ? 'border-style-primary text-style-primary'
              : 'border-transparent text-style-secondary-text hover:text-style-text',
          ]"
          @click="selectTab(index)"
          @keydown="handleKeydown($event, index)"
        >
          {{ tab.label }}
        </button>
      </div>

      <div
        v-for="(tab, index) in tabs"
        :key="tab.lang"
      >
        <div
          :id="`panel-${identifier}-${tab.lang}`"
          role="tabpanel"
          :aria-labelledby="`tab-${identifier}-${tab.lang}`"
          :hidden="index === selectedIndex ? undefined : true"
          tabindex="0"
          class="overflow-x-auto rounded-md border border-style-primary-border bg-style-code-bg p-4"
        >
          <pre class="m-0"><code v-html="tab.highlightedHtml" /></pre>
        </div>
      </div>
    </template>

    <div
      v-else
      class="debug"
      style="border:1px solid red;padding:8px;margin:8px;"
    >
      Debug: tabs.length = {{ tabs.length }}, tabsJson length = {{ props.tabsJson?.length || 0 }}, tabsJson preview = {{ props.tabsJson?.slice(0, 100) || 'undefined' }}
    </div>
  </div>
</template>

<style scoped>
/* The component uses Tailwind utilities via the global stylesheet.
 * All theme-aware colors come from CSS variables (--color-style-*),
 * and the highlighted code uses --shiki-* variables from code_tokens.css.
 * Root `not-prose` prevents Tailwind Typography from applying article
 * styles to the tab chrome and code panels. */
</style>