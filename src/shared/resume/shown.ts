import type { ResumeData, ResumeDoc } from './types'

/** The part of a resume that prints: hidden sections and entries, and bullets set aside, are left out. */
export function shownData(data: ResumeData): ResumeData {
  const any = data.sections.some((s) => s.hidden || (s.kind === 'entries' && s.items.some((e) => e.hidden || e.aside?.length)))
  if (!any) return data
  return {
    ...data,
    sections: data.sections
      .filter((s) => !s.hidden)
      .map((s) => (s.kind === 'entries' ? { ...s, items: s.items.filter((e) => !e.hidden).map(({ aside: _aside, ...e }) => e) } : s))
  }
}

export function shownResume(doc: ResumeDoc): ResumeDoc {
  const data = shownData(doc.data)
  return data === doc.data ? doc : { ...doc, data }
}
