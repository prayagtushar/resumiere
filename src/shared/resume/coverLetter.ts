import type { ResumeDoc } from './types'
import { renderResume } from './templates'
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
  const preamble = cut >= 0 ? tex.slice(0, cut) : '\\documentclass[11pt,letterpaper]{article}\n'
  const accent = [...preamble.matchAll(/\\definecolor\{(\w+)\}/g)].map((m) => m[1]).find((c) => !NEUTRAL.test(c))
  const b = doc.data.basics
  const role = input.role?.trim() || 'the role'
  const company = input.company?.trim() || 'your team'
  const date = (input.date ?? new Date()).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  const name = esc(b.name || 'Your Name')
  const nameLine = accent ? `{\\color{${accent}}${name}}` : name
  return `${preamble}\\begin{document}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0.8em}

{\\LARGE\\bfseries ${nameLine}}\\\\[2pt]
${b.headline ? `{\\large ${esc(b.headline)}}\\\\[2pt]\n` : ''}{\\small ${contacts(b).join(' \\enspace$\\cdot$\\enspace ')}}

\\vspace{1.2em}
${esc(date)}

${input.to?.trim() ? `Dear ${esc(input.to.trim())},` : 'Dear Hiring Manager,'}

% Why this company and this role, in two or three sentences.
I am writing to apply for ${esc(role)} at ${esc(company)}.

% One or two concrete results from your resume that match what the job asks for.
In my recent work I ...

% Close: what you would bring, and a short thank you.
I would welcome the chance to discuss how I can help ${esc(company)}. Thank you for your time and consideration.

Sincerely,\\\\[1.2em]
${name}

\\end{document}
`
}
