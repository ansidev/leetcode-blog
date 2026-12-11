export type SupportedLanguage = 'go' | 'java' | 'python'

export type SolutionFileExtension = 'go' | 'java' | 'py'

export interface SolutionLanguageDescriptor {
  readonly lang: SupportedLanguage
  readonly label: string
  readonly ext: SolutionFileExtension
}

export interface SolutionCodeTab {
  readonly lang: SupportedLanguage
  readonly label: string
  readonly ext: SolutionFileExtension
  readonly content: string
  readonly highlightedHtml: string
}

export interface CodeTabsProps {
  /** Resolved tabs, serialized by the Astro entry point before crossing the island boundary. */
  readonly tabsJson: string
  readonly identifier: string
}