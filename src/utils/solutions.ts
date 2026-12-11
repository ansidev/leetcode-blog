import { promises as fs } from 'node:fs'
import { resolve } from 'node:path'

import type { Highlighter } from 'shiki'
import { createCssVariablesTheme } from 'shiki'

import type { SolutionCodeTab, SolutionLanguageDescriptor } from '../types/solution.js'

const SOLUTIONS_ROOT = resolve(process.cwd(), 'public/leetcode-solutions')

let highlighterInstance: Highlighter | null = null

async function getHighlighter(): Promise<Highlighter> {
  if (!highlighterInstance) {
    const { createHighlighter } = await import('shiki')
    highlighterInstance = await createHighlighter({
      langs: ['go', 'java', 'python'],
      themes: [createCssVariablesTheme()],
    })
  }
  return highlighterInstance
}

export const SUPPORTED_LANGUAGES: readonly SolutionLanguageDescriptor[] = [
  { lang: 'go', label: 'Go', ext: 'go' },
  { lang: 'java', label: 'Java', ext: 'java' },
  { lang: 'python', label: 'Python', ext: 'py' },
] as const

export async function resolveSolutionTabs(
  identifier: string,
): Promise<readonly SolutionCodeTab[]> {
  const dir = resolve(SOLUTIONS_ROOT, identifier)

  let entries: string[]
  try {
    entries = await fs.readdir(dir)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      console.warn(`Solution directory not found: ${dir}`)
      return []
    }
    console.warn(`Failed to read solution directory ${dir}:`, e)
    return []
  }

  const tabs: SolutionCodeTab[] = []

  for (const descriptor of SUPPORTED_LANGUAGES) {
    const filename = `${identifier}.${descriptor.ext}`
    if (!entries.includes(filename)) continue

    const filepath = resolve(dir, filename)
    let content: string
    try {
      content = await fs.readFile(filepath, 'utf-8')
    } catch (e) {
      console.warn(`Failed to read ${filepath}:`, e)
      continue
    }

    if (!content.trim()) continue

    const highlighter = await getHighlighter()
    const highlightedHtml = highlighter.codeToHtml(content, {
      lang: descriptor.lang,
      theme: 'css-variables',
    })

    tabs.push({
      lang: descriptor.lang,
      label: descriptor.label,
      ext: descriptor.ext,
      content,
      highlightedHtml,
    })
  }

  if (tabs.length === 0) {
    console.warn(`No supported implementations found in ${dir}`)
  }

  return tabs
}