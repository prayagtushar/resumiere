import { unmark } from './exports'
import { isReferees, peopleIn, personIn } from './personal'
import { EMAIL } from './redact'
import { renderResume } from './templates'
import { tidyAll } from './templates/common'
import type { ResumeDoc } from './types'

/** The people on a page of their own, to hand in when an employer asks: the resume with its heading and design, and nothing
 *  else on it. Null when it names nobody. */
export function referencesPage(doc: ResumeDoc): ResumeDoc | null {
  const sections = doc.data.sections.filter(isReferees)
  const people = sections.flatMap(peopleIn).map((p) => p.map(unmark))
  if (!people.length) return null
  const cards = people.map(([first, ...rest]) => {
    const { who, more, phone, mail } = personIn(first)
    return [`**${who || first}**`, ...(who ? [more.join(', '), phone, mail] : []), ...rest].filter(Boolean).map((l) => (l.match(EMAIL)?.[0] === l ? `[${l}](mailto:${l})` : l))
  })
  const title = sections[0].title.replace(/[\s:]+$/, '').replace(/\s*\([^)]*\)$/, '').trim()
  const { letter: _letter, ...kept } = doc
  const { numbers: _numbers, onePage: _onePage, ...page } = doc.page ?? { paper: 'letter' as const, fit: 0 as const }
  return { ...kept, page: { ...page, fit: 0 }, data: { basics: doc.data.basics, sections: [{ id: 'references', kind: 'text', title: title || 'References', body: cards.map((c) => c.join('\n')).join('\n\n') }] } }
}

export function renderReferences(raw: ResumeDoc): string | null {
  const page = referencesPage(tidyAll(raw))
  // More air between two people than between two paragraphs.
  return page && renderResume(page, 'References').replaceAll('\n\n\\vspace{3pt}\n', '\n\n\\vspace{9pt}\n')
}
