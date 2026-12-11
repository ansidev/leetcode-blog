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

export interface SolutionCodeTabsProps {
  readonly tabs: readonly SolutionCodeTab[]
  readonly identifier: string
}