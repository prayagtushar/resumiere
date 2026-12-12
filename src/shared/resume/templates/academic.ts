import type { TemplateRenderer } from './common'
import { RNEED, bullets, contacts, esc, font, href, inline, joined, linkLabel, nonEmpty, skillText, visible } from './common'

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
${RNEED}
\\newcommand{\\sect}[1]{\\par\\addvspace{9pt}\\rneed{4\\baselineskip}{\\color{burgundy}\\scshape\\fontsize{13}{15}\\selectfont #1}\\par\\vspace{1pt}{\\color{burgundy}\\hrule height .4pt}\\nobreak\\vspace{4pt}}
% \\strut: an empty top-aligned box has no line, so no width, and undated entries slid left.
\\newcommand{\\dated}[2]{\\parbox[t]{0.95in}{\\raggedright\\strut #1}\\hspace{0.1in}\\parbox[t]{\\dimexpr\\linewidth-1.05in}{\\raggedright #2}\\par\\vspace{3pt}}
`

export const academic: TemplateRenderer = {
  id: 'academic',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(font(input, '\\setmainfont{EBGaramond-Regular.otf}[BoldFont=EBGaramond-Bold.otf,ItalicFont=EBGaramond-Italic.otf,BoldItalicFont=EBGaramond-BoldItalic.otf]')),
      '\n\\begin{document}\n\\fontsize{11.5}{14.4}\\selectfont\\raggedright\n\\begin{center}\n',
      `{\\scshape\\fontsize{24}{28}\\selectfont ${esc(basics.name)}}\\par\\vspace{3pt}\n`,
      nonEmpty(basics.headline) ? `${esc(basics.headline)}\\par\\vspace{2pt}\n` : '',
      `{\\small ${contacts(basics, { pretty: true }).join(' \\textbar\\ ')}}\n\\end{center}\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${inline(s.body)}\\par\n`)
      else if (s.kind === 'entries')
        for (const e of s.items) {
          const head = joined(' \\textbullet{} ', joined(', ', nonEmpty(e.title) ? `\\textbf{${esc(e.title)}}` : '', esc(e.subtitle), esc(e.location)), nonEmpty(e.url) ? href(e.url, linkLabel(e)) : '')
          // CV notes ("Dissertation: …", "Advisor: …") stay plain lines under the heading;
          // results get list markers, so a reader or an ATS sees separate points.
          const note = (b: string): boolean => /^\s*\*{0,2}[A-Z][\w .'-]{1,24}:\*{0,2}\s/.test(b)
          const lines = [...(head ? [head] : []), ...e.bullets.filter((b) => nonEmpty(b) && note(b)).map(inline)]
          const points = e.bullets.filter((b) => nonEmpty(b) && !note(b))
          const list = points.length ? `${lines.length ? '\\par' : ''}${bullets(points).trimEnd()}` : ''
          out.push(`\\dated{${esc(e.date)}}{${lines.join('\\\\ ')}${list}}\n`)
        }
      else if (s.kind === 'skills')
        out.push(s.items.map((r) => (nonEmpty(r.label) && nonEmpty(r.value) ? `\\dated{${esc(r.label)}}{${inline(r.value)}}\n` : `${skillText(r)}\\par\\vspace{3pt}\n`)).join(''))
      else out.push(bullets(s.items.map((l) => l.text), 'enumerate'))
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
