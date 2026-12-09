import type { TemplateRenderer } from './common'
import { RFLUSH, bullets, contacts, esc, font, href, inline, linkLabel, nonEmpty, skillText, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.4in,bottom=0.35in,left=0.6in,right=0.6in]{geometry}
\\usepackage{fontspec}
\\usepackage{enumitem}
\\usepackage{xcolor}
\\definecolor{linkblue}{HTML}{1F3A93}
\\usepackage[colorlinks,urlcolor=linkblue,linkcolor=linkblue]{hyperref}
${fontLine}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlength{\\emergencystretch}{1.5em}
\\setlist[itemize]{leftmargin=1.1em,label=\\textbullet,labelsep=.45em,itemsep=0.5pt,topsep=2pt,parsep=0pt,partopsep=0pt}
\\newcommand{\\sect}[1]{\\par\\addvspace{7pt}\\rneed{4\\baselineskip}{\\bfseries\\fontsize{11}{13}\\selectfont\\MakeUppercase{#1}}\\par\\nobreak\\vspace{2pt}\\hrule height .6pt\\vspace{4pt}}
${RFLUSH}
\\newcommand{\\entry}[2]{{\\bfseries #1}\\rflush{#2}}
\\newcommand{\\role}[2]{{\\itshape #1}\\rflush{#2}}
\\newcommand{\\entrygap}{\\par\\vspace{5pt}\\rneed{3\\baselineskip}}
\\newcommand{\\rolegap}{\\par\\vspace{3pt}}
`

export const executive: TemplateRenderer = {
  id: 'executive',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(
        font(
          input,
          '\\setmainfont{XCharter-Roman.otf}[BoldFont=XCharter-Bold.otf,ItalicFont=XCharter-Italic.otf,BoldItalicFont=XCharter-BoldItalic.otf]'
        )
      ),
      '\n\\begin{document}\n\\fontsize{10.4}{13.0}\\selectfont\\raggedright\n\\begin{center}\n',
      `{\\bfseries\\fontsize{20}{24}\\selectfont ${esc(basics.name)}}\\par\n\\vspace{4pt}\n`,
      nonEmpty(basics.headline) ? `{${esc(basics.headline)}}\\par\\vspace{2pt}\n` : '',
      `{\\small\n${contacts(basics, { pretty: true }).join('\\enspace\\textbar\\enspace{}\n')}}\\par\n\\end{center}\n\\vspace{-6pt}\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${inline(s.body)}\\par\n`)
      else if (s.kind === 'entries') {
        let prevOrg: string | null = null
        s.items.forEach((e, i) => {
          if (nonEmpty(e.url)) {
            if (i) out.push('\\entrygap\n')
            const sub = nonEmpty(e.subtitle) ? ` {\\normalfont\\itshape\\textbar\\ ${esc(e.subtitle)}}` : ''
            out.push(`\\entry{${esc(e.title)}${sub}}{${href(e.url, linkLabel(e))}}\n`)
            prevOrg = null
          } else if (nonEmpty(e.subtitle) && e.subtitle === prevOrg) {
            out.push('\\rolegap\n')
            out.push(`\\role{${esc(e.title)}}{${esc(e.date)}}\n`)
          } else {
            if (i) out.push('\\entrygap\n')
            if (nonEmpty(e.subtitle)) {
              out.push(`\\entry{${esc(e.subtitle)}}{${esc(e.location)}}\n`)
              out.push(`\\role{${esc(e.title)}}{${esc(e.date)}}\n`)
            } else out.push(`\\entry{${esc(e.title)}}{${esc(e.date)}}\n`)
            prevOrg = e.subtitle
          }
          out.push(bullets(e.bullets))
        })
      } else if (s.kind === 'skills')
        out.push(s.items.map((r) => `${skillText(r)}\\par\n`).join(''))
      else out.push(bullets(s.items.map((l) => l.text)))
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
