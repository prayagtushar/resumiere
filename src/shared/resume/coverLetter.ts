import type { ResumeDoc } from './types'
import { renderResume, withFallback } from './templates'
import { contacts, esc } from './templates/common'

export interface LetterInput {
  company?: string
  role?: string
  to?: string
  date?: Date
}

const NEUTRAL = /^(muted|rule|ink|band)$/

export function renderCoverLetter(doc: ResumeDoc, input: LetterInput = {}): string {
  const tex = renderResume(doc)
  const cut = tex.indexOf('\\begin{document}')
  // Page decorations (Sidebar's tinted panel) belong to the resume, not the letter.
  const preamble = cut >= 0 ? tex.slice(0, cut).replace(/^\\AddToHook\{shipout\/background\}.*$/gm, '') : '\\documentclass[11pt,letterpaper]{article}\n'
  const accent = [...preamble.matchAll(/\\definecolor\{(\w+)\}/g)].map((m) => m[1]).find((c) => !NEUTRAL.test(c))
  const b = doc.data.basics
  // Gaps stay visible in brackets so an unfinished letter is never sent by mistake.
  const role = input.role?.trim() || '[Role]'
  const company = input.company?.trim() || '[Company]'
  const date = (input.date ?? new Date()).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  const name = esc(b.name || 'Your Name')
  const nameLine = accent ? `{\\color{${accent}}${name}}` : name
  return withFallback(`${preamble}\\begin{document}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0.8em}

{\\LARGE\\bfseries ${nameLine}}\\\\[2pt]
${b.headline ? `{\\large ${esc(b.headline)}}\\\\[2pt]\n` : ''}{\\small ${contacts(b, { pretty: true }).join('\\enspace·\\enspace{} ')}}

\\vspace{1.2em}
${esc(date)}

${input.to?.trim() ? `Dear ${esc(input.to.trim())},` : 'Dear Hiring Manager,'}

I am writing to apply for the ${esc(role)} position at ${esc(company)}.

[Two or three sentences: one result from your resume that matters to ${esc(company)}, and why you want this role.]

I would welcome the chance to discuss how I can help ${esc(company)}. Thank you for your time and consideration.

Sincerely,\\\\[1.2em]
${name}

\\end{document}
`)
}
