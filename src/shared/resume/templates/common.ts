import type { Basics, Entry, ResumeData, Section } from '../types'
import { esc, escUrl, inline, nonEmpty, prettyUrl } from '../tex'

export interface RenderInput {
  data: ResumeData
  fontLine: string | null
}

export interface TemplateRenderer {
  id: string
  render(input: RenderInput): string
}

export const font = (input: RenderInput, fallback: string): string => input.fontLine ?? fallback

export const href = (url: string, label: string): string => `\\href{${escUrl(url)}}{${label}}`

export function contacts(b: Basics, opts: { pretty?: boolean } = {}): string[] {
  const parts: string[] = []
  if (nonEmpty(b.email)) parts.push(href(`mailto:${b.email}`, esc(b.email)))
  if (nonEmpty(b.phone)) parts.push(esc(b.phone))
  if (nonEmpty(b.location)) parts.push(esc(b.location))
  for (const l of b.links) {
    if (!nonEmpty(l.url)) continue
    const label = opts.pretty || !nonEmpty(l.label) ? prettyUrl(l.url) : l.label
    parts.push(href(l.url, esc(label)))
  }
  return parts
}

export function bullets(items: string[], env = 'itemize'): string {
  const list = items.filter(nonEmpty)
  if (!list.length) return ''
  return `\\begin{${env}}\n${list.map((b) => `  \\item ${inline(b)}`).join('\n')}\n\\end{${env}}\n`
}

export const linkLabel = (e: Entry): string =>
  esc(nonEmpty(e.urlLabel) ? e.urlLabel : prettyUrl(e.url))

export function visible(sections: Section[]): Section[] {
  return sections.filter((s) => {
    if (s.kind === 'text') return nonEmpty(s.body)
    return s.items.length > 0
  })
}

export { esc, inline, nonEmpty }
