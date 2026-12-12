import type { TemplateRenderer } from './common'
import { RFLUSH, bullets, contacts, esc, font, href, inline, joined, linkLabel, linkOnly, nonEmpty, place, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[9pt,letterpaper]{extarticle}
\\usepackage[top=0.35in,bottom=0.3in,left=0.45in,right=0.45in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage{multicol}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\definecolor{rule}{HTML}{9CA3AF}
\\definecolor{muted}{HTML}{4B5563}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlist[itemize]{leftmargin=1em,label=\\textbullet,labelsep=.35em,itemsep=0pt,topsep=1pt,parsep=0pt}
\\newcommand{\\sect}[1]{\\par\\addvspace{5pt}\\rneed{4\\baselineskip}{\\bfseries\\fontsize{10.5}{12}\\selectfont\\MakeUppercase{#1}}\\hspace{6pt}{\\color{rule}\\leaders\\hrule height .5pt\\hfill\\kern0pt}\\par\\nobreak\\vspace{2pt}}
${RFLUSH}
\\newcommand{\\entry}[2]{#1\\rflush{\\color{muted}#2}}
\\newcommand{\\gap}{\\par\\vspace{3pt}\\rneed{3\\baselineskip}}
`

export const compact: TemplateRenderer = {
  id: 'compact',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(font(input, '\\setmainfont{SourceSansPro-Regular.otf}[BoldFont=SourceSansPro-Bold.otf,ItalicFont=SourceSansPro-RegularIt.otf,BoldItalicFont=SourceSansPro-BoldIt.otf]')),
      '\n\\begin{document}\n\\fontsize{10.2}{13}\\selectfont\\raggedright\n',
      `{\\bfseries\\fontsize{18}{21}\\selectfont ${esc(basics.name)}}\\rflush{\\fontsize{11}{13}\\selectfont ${esc(basics.headline)}}\n\\vspace{2pt}\n`,
      `{\\color{muted}${contacts(basics, { pretty: true }).join(' \\textbar\\ ')}}\\par\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${inline(s.body)}\\par\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (linkOnly(e)) {
            if (i) out.push('\\gap\n')
            const sub = nonEmpty(e.subtitle) ? ` \\textbar\\ \\textit{${esc(e.subtitle)}}` : ''
            out.push(`\\textbf{${esc(e.title)}}${sub}\\rflush{\\color{muted}${href(e.url, linkLabel(e))}}\n`)
            out.push(e.bullets.filter(nonEmpty).map((b) => `${inline(b)}\\par\n`).join(''))
          } else {
            if (i && e.bullets.some(nonEmpty)) out.push('\\gap\n')
            const left = joined(', ', nonEmpty(e.title) ? `\\textbf{${esc(e.title)}}` : '', nonEmpty(e.subtitle) ? `\\textit{${esc(e.subtitle)}}` : '')
            out.push(`\\entry{${left}}{${joined(' \\textbar\\ ', esc(e.date), place(e, ' \\textbar\\ '))}}\n`)
            out.push(bullets(e.bullets))
          }
        })
      else if (s.kind === 'skills')
        out.push(
          `\\begin{multicols}{3}\n${s.items.map((r) => `${joined('\\\\ ', nonEmpty(r.label) ? `\\textbf{${esc(r.label)}}` : '', inline(r.value))}\\par`).join('\n')}\n\\end{multicols}\n`
        )
      else out.push(`${s.items.map((l) => inline(l.text)).join(' \\textbar\\ ')}\\par\n`)
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
