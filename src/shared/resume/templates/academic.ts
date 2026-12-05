import type { TemplateRenderer } from './common'
import { bullets, contacts, esc, font, header, inline, nonEmpty, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.5in,bottom=0.45in,left=0.7in,right=0.7in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\definecolor{burgundy}{HTML}{7A1F2B}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlist[itemize]{leftmargin=1.1em,itemsep=1pt,topsep=2pt,parsep=0pt}
\\setlist[enumerate]{leftmargin=1.6em,itemsep=2pt,topsep=2pt,parsep=0pt,label={[\\arabic*]}}
\\newcommand{\\sect}[1]{\\par\\addvspace{9pt}{\\color{burgundy}\\scshape\\fontsize{13}{15}\\selectfont #1}\\par\\vspace{1pt}{\\color{burgundy}\\hrule height .4pt}\\vspace{4pt}}
\\newcommand{\\dated}[2]{\\makebox[1.05in][l]{#1}\\parbox[t]{\\dimexpr\\linewidth-1.05in}{#2}\\par\\vspace{3pt}}
`

export const academic: TemplateRenderer = {
  id: 'academic',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      header('Academic CV template: research-focused, serif, with publications and teaching.'),
      PREAMBLE(font(input, '\\setmainfont{EBGaramond-Regular.otf}[BoldFont=EBGaramond-Bold.otf,ItalicFont=EBGaramond-Italic.otf,BoldItalicFont=EBGaramond-BoldItalic.otf]')),
      '\n\\begin{document}\n\\fontsize{11.5}{14.4}\\selectfont\\raggedright\n\\begin{center}\n',
      `{\\scshape\\fontsize{24}{28}\\selectfont ${esc(basics.name)}}\\par\\vspace{3pt}\n`,
      nonEmpty(basics.headline) ? `${esc(basics.headline)}\\par\\vspace{2pt}\n` : '',
      `{\\small ${contacts(basics, { pretty: true }).join(' \\textbar\\ ')}}\n\\end{center}\n`
    ]
    for (const s of visible(sections)) {
      out.push(`\n\\sect{${esc(s.title)}}\n`)
      if (s.kind === 'text') out.push(`${inline(s.body)}\\par\n`)
      else if (s.kind === 'entries')
        for (const e of s.items) {
          const parts = [`\\textbf{${esc(e.title)}}${nonEmpty(e.subtitle) ? `, ${esc(e.subtitle)}` : ''}`]
          for (const b of e.bullets.filter(nonEmpty)) parts.push(inline(b))
          out.push(`\\dated{${esc(e.date)}}{${parts.join('\\\\ ')}}\n`)
        }
      else if (s.kind === 'skills')
        out.push(s.items.map((r) => `\\dated{${esc(r.label)}}{${inline(r.value)}}\n`).join(''))
      else out.push(bullets(s.items.map((l) => l.text), 'enumerate'))
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
