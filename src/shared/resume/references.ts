import { isReferees } from './personal'
import { peopleIn } from './referees'
import { renderResume } from './templates'
import { tidyAll } from './templates/common'
import type { ResumeDoc, Section } from './types'

/** The people on a page of their own, to hand in when an employer asks: the resume with its heading and design, and nothing
 *  else on it. Null when it names nobody. */
export function referencesPage(doc: ResumeDoc): ResumeDoc | null {
  const sections = doc.data.sections.filter(isReferees).flatMap((s, i): Section[] => {
    const cards = peopleIn(s).map(({ who, about, phones, mails }) => [`**${who}**`, ...about, phones.join(' / '), ...mails.map((m) => `[${m}](mailto:${m})`)].filter(Boolean).join('\n'))
    const title = s.title.replace(/[\s:]+$/, '').replace(/\s*\([^)]*\)$/, '').trim()
    return cards.length ? [{ id: `references-${i}`, kind: 'text', title: title || 'References', body: cards.join('\n\n') }] : []
  })
  if (!sections.length) return null
  const { letter: _letter, ...kept } = doc
  const { numbers: _numbers, onePage: _onePage, ...page } = doc.page ?? { paper: 'letter' as const, fit: 0 as const }
  return { ...kept, page: { ...page, fit: 0 }, data: { basics: doc.data.basics, sections } }
}

export function renderReferences(raw: ResumeDoc): string | null {
  const page = referencesPage(tidyAll(raw))
  // More air between two people than between two paragraphs.
  return page && renderResume(page, 'References').replaceAll('\n\n\\vspace{3pt}\n', '\n\n\\vspace{9pt}\n')
}
