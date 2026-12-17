/** Namespace-agnostic helpers for GPX and TCX, which use several namespaces in the wild. */

export function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('This file is not valid XML.')
  }
  return doc
}

export function all(el: Document | Element, localName: string): Element[] {
  return Array.from(el.getElementsByTagNameNS('*', localName))
}

export function first(el: Document | Element, localName: string): Element | undefined {
  return el.getElementsByTagNameNS('*', localName)[0]
}

export function num(el: Element | undefined): number | undefined {
  if (!el?.textContent) return undefined
  const n = Number(el.textContent.trim())
  return Number.isFinite(n) ? n : undefined
}

export function text(el: Element | undefined): string | undefined {
  const t = el?.textContent?.trim()
  return t ? t : undefined
}
