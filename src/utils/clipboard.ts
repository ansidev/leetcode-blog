export type CopyOutcome = 'copied' | 'failed'

export async function copyTextToClipboard(text: string): Promise<CopyOutcome> {
  // Guard: browser globals not available (e.g., Node, SSR)
  if (typeof document === 'undefined' || typeof navigator === 'undefined') {
    return 'failed'
  }

  const activeElement = document.activeElement as HTMLElement | null

  // Route 1: Modern async clipboard API
  if (typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text)
      return 'copied'
    } catch {
      // Fall through to fallback route
    }
  }

  // Route 2: Temporary textarea + execCommand fallback
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.left = '-9999px'
  textarea.style.top = '0'
  textarea.style.opacity = '0'

  try {
    document.body.appendChild(textarea)
  } catch {
    // The temporary field never entered the document, so there is nothing to clean up.
    return 'failed'
  }

  try {
    textarea.focus({ preventScroll: true })
    textarea.select()
    const success = document.execCommand('copy')
    return success ? 'copied' : 'failed'
  } catch {
    return 'failed'
  } finally {
    try {
      document.body.removeChild(textarea)
    } catch {
      // A failed removal must not mask the route's truthful outcome.
    }

    try {
      activeElement?.focus({ preventScroll: true })
    } catch {
      // Restoring focus is best-effort and must never overwrite the copy outcome.
    }
  }
}