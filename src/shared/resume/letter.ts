import { aiNote, aiText, unmark } from './exports'
import { redactContacts } from './redact'
import { renderResume, withFallback } from './templates'
import { bullets, contacts, esc, inline, tidyAll } from './templates/common'
import { prettyUrl } from './tex'
import type { JobInfo, Letter, ResumeDoc } from './types'

export const newLetter = (body = ''): Letter => ({ to: '', greeting: 'Dear Hiring Manager,', body, closing: 'Sincerely,' })

/** A starting point with its gaps in [brackets], so an unfinished letter shows. */
export const letterOutline = (job?: Pick<JobInfo, 'company' | 'role'>): string => {
  const company = job?.company.trim() || '[Company]'
  return [
    `I am applying for the ${job?.role.trim() || '[role]'} position at ${company}. [One sentence: why this job, in your own words.]`,
    `[Your most relevant result, with a number, and how it helps ${company}.]`,
    '[A second result, or a skill the job post asks for and where you used it.]',
    `I would be glad to talk through how I can help ${company}. Thank you for your time.`
  ].join('\n\n')
}

/** Bits still in [brackets]. A [text](link) is not a gap. */
export const letterGaps = (body: string): { text: string; at: number }[] => [...body.matchAll(/\[[^\][]+\](?!\()/g)].map((m) => ({ text: m[0], at: m.index }))

export const wordCount = (t: string): number => unmark(t).match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu)?.length ?? 0

type Block = { list: string[] } | { lines: string[] }
const BULLET = /^\s*[-•*]\s+/
export function letterBlocks(body: string): Block[] {
  const out: Block[] = []
  for (const part of body.split(/\n\s*\n/)) {
    for (const line of part.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim())) {
      const item = BULLET.test(line)
      const last = out.at(-1)
      const text = item ? line.replace(BULLET, '') : line.trim()
      if (item && last && 'list' in last) last.list.push(text)
      else if (item) out.push({ list: [text] })
      else if (last && 'lines' in last && line !== part.split('\n').find((l) => l.trim())?.trimEnd()) last.lines.push(text)
      else out.push({ lines: [text] })
    }
  }
  return out
}

/** The day it was marked sent, or today. Written the way the paper size's readers write dates. */
export function letterDate(doc: ResumeDoc, now = new Date()): string {
  const [y, m, d] = (doc.job?.sent || '').split('-').map(Number)
  const when = y && m && d ? new Date(y, m - 1, d) : now
  return when.toLocaleDateString(doc.page?.paper === 'a4' ? 'en-GB' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

const toLines = (l: Letter): string[] => l.to.split('\n').map((x) => x.trim()).filter(Boolean)

const NEUTRAL = /^(muted|rule|ink|band)$/

/** The letter as LaTeX, in the fonts and color of the resume it goes with. */
export function renderLetter(doc: ResumeDoc, now = new Date()): string {
  const letter = doc.letter ?? newLetter()
  const tex = renderResume(doc)
  const cut = tex.indexOf('\\begin{document}')
  const preamble = tex
    .slice(0, cut)
    // Page decorations (Sidebar's tinted panel) and tight margins belong to the resume.
    .replace(/^\\AddToHook\{shipout\/background\}.*$/gm, '')
    .replace(/\\usepackage\[[^\]]*\]\{geometry\}/, '\\usepackage[margin=1in]{geometry}')
  const accent = [...preamble.matchAll(/\\definecolor\{(\w+)\}/g)].map((m) => m[1]).find((c) => !NEUTRAL.test(c))
  const b = doc.data.basics
  const name = esc(b.name.trim() || 'Your Name')
  const contact = contacts(b, { pretty: true })
  const parts = [
    `{\\LARGE\\bfseries ${accent ? `{\\color{${accent}}${name}}` : name}}${b.headline.trim() ? `\\\\[3pt]\n${esc(b.headline.trim())}` : ''}${contact.length ? `\\\\[3pt]\n{\\small ${contact.join(' \\enspace·\\enspace{} ')}}` : ''}`,
    `\\vspace{1em}\n${esc(letterDate(doc, now))}`,
    toLines(letter).map(esc).join('\\\\\n'),
    inline(letter.greeting.trim()),
    ...letterBlocks(letter.body).map((x) => ('list' in x ? bullets(x.list).trim() : x.lines.map(inline).join('\\\\\n'))),
    `${letter.closing.trim() ? `${inline(letter.closing.trim())}\\\\[1.4em]\n` : ''}${name}`
  ].filter((p) => p.trim())
  return withFallback(`${preamble}\\begin{document}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0.8em}
\\raggedright

${parts.join('\n\n')}

\\end{document}
`)
}

/** For the letter box of a job portal, or an email: no address block. */
export function letterText(raw: ResumeDoc): string {
  const doc = tidyAll(raw)
  const l = doc.letter ?? newLetter()
  const body = letterBlocks(l.body).map((x) => ('list' in x ? x.list.map((t) => `- ${unmark(t)}`) : x.lines.map(unmark)).join('\n'))
  return `${[l.greeting.trim(), ...body, [l.closing.trim(), doc.data.basics.name.trim()].filter(Boolean).join('\n')].filter(Boolean).join('\n\n')}\n`
}

/** Everything at the top of the page, for other formats. */
export const letterHead = (doc: ResumeDoc, now = new Date()): { name: string; headline: string; contact: string; date: string; to: string[] } => {
  const b = doc.data.basics
  return {
    name: b.name.trim(),
    headline: b.headline.trim(),
    contact: [b.email, b.phone, b.location, ...b.links.map((l) => prettyUrl(l.url))].map((x) => x.trim()).filter(Boolean).join('  |  '),
    date: letterDate(doc, now),
    to: toLines(doc.letter ?? newLetter())
  }
}

export const LETTER_SCHEMA = { type: 'object', properties: { body: { type: 'string' } }, required: ['body'] }

export function letterPrompt(doc: ResumeDoc, job: JobInfo): { system: string; prompt: string; restore(t: string): string } {
  const system = `You write the body of a cover letter for the person whose resume you are given, in the first person.

Rules:
- Use only facts from the resume. Never invent employers, results, numbers, skills or feelings about the company. Where the letter needs something you don't know, such as why they want this job, write a short instruction in [square brackets] for them to fill in.
- Pick the two or three results that matter most for this job and say plainly how each one helps. Do not list the whole resume.
- 3 or 4 short paragraphs, 150 to 250 words in all, separated by a blank line.
- Plain, direct, specific. No "I am excited", "passionate", "perfect fit", "proven track record", "leverage" or similar stock phrases.
- Write in the language of the job post, or of the resume when there is no post.
- Return only the body: no address, date, greeting, sign-off or name.`
  const draft = doc.letter?.body.trim()
  const prompt = [
    aiNote(),
    `RESUME:\n<<<\n${aiText(doc.data).slice(0, 30000)}\n>>>`,
    job.post.trim() ? `JOB POST:\n<<<\n${job.post.slice(0, 12000)}\n>>>` : '',
    `COMPANY: ${job.company.trim() || 'not given; write [Company]'}\nROLE: ${job.role.trim() || (job.post.trim() ? 'see the job post' : 'not given; write [role]')}`,
    draft && draft !== letterOutline(job) ? `THEIR DRAFT SO FAR (keep what is personal or specific in it):\n<<<\n${draft.slice(0, 8000)}\n>>>` : '',
    'Write the letter body.'
  ]
  // In one pass, so a detail typed into the draft or the post is hidden like the rest.
  const { text, restore } = redactContacts(prompt.filter(Boolean).join('\n\n'), [doc.data.basics.email, doc.data.basics.phone])
  return { system, prompt: text, restore }
}
