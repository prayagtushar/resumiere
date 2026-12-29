import type { TemplateRenderer } from './common'
import { CSEP, SPREAD, blankPage, bullets, contactLine, esc, font, headOf, href, joined, linkLabel, nonEmpty, running, skillText, slim, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[11pt,letterpaper]{article}
\\usepackage[top=0.45in,bottom=0.45in,left=0.5in,right=0.5in]{geometry}
\\usepackage{fontspec}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{xcolor}
${fontLine}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlength{\\emergencystretch}{1.5em}
\\raggedright
\\definecolor{accent}{HTML}{000000}
\\titleformat{\\section}{\\color{accent}\\scshape\\large}{}{0em}{}[\\titleline{\\color{accent}\\titlerule}]
\\titlespacing*{\\section}{0pt}{8pt}{4pt}
\\setlist[itemize]{leftmargin=1.3em,label=\\textbullet,labelsep=.5em,itemsep=0pt,topsep=1pt,parsep=0pt,partopsep=0pt,before=\\small,beginpenalty=10000}
${SPREAD}
${CSEP}
\\newcommand{\\head}[2]{\\spread{\\textbf{#1}}{#2}}
\\newcommand{\\sub}[2]{\\spread{{\\small\\itshape #1}}{\\small\\itshape #2}}
\\newcommand{\\gap}{\\par\\vspace{5pt}\\rneed{3\\baselineskip}}
\\newcommand{\\smallgap}{\\par\\vspace{2pt}\\rneed{2\\baselineskip}}
`

export const engineer: TemplateRenderer = {
  id: 'engineer',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(
        font(
          input,
          '\\setmainfont{lmroman10}[Extension=.otf,UprightFont=*-regular,BoldFont=*-bold,ItalicFont=*-italic,BoldItalicFont=*-bolditalic,SmallCapsFont=lmromancaps10-regular]'
        )
      ),
      '\n\\begin{document}\n{\\centering\n',
      nonEmpty(basics.name) ? `{\\Huge\\scshape ${esc(basics.name)}\\par}\\vspace{3pt}\n` : '',
      nonEmpty(basics.headline) ? `${esc(basics.headline)}\\par\\vspace{2pt}\n` : '',
      `{\\small ${contactLine(basics, '\\enspace\\textbar\\enspace')}\\par}}\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\section{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`{\\small ${running(s.body)}\\par}\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push(slim(s.items, i) ? '\\smallgap\n' : '\\gap\n')
          if (nonEmpty(e.url)) {
            // Projects: name | stack on the left, link, place and date on the right.
            const left = joined(' \\textbar{} ', nonEmpty(e.title) ? `\\textbf{${esc(e.title)}}` : '', nonEmpty(e.subtitle) ? `\\textit{\\small ${esc(e.subtitle)}}` : '')
            out.push(`\\spread{${left}}{${joined(' \\textbar{} ', `{\\small ${href(e.url, linkLabel(e))}}`, esc(e.location), esc(e.date))}}\n`)
          } else {
            const h = headOf(e)
            if (h.title || h.date) out.push(`\\head{${h.title}}{${h.date}}\n`)
            if (h.subtitle) out.push(`\\sub{${h.subtitle}}{${h.place}}\n`)
          }
          out.push(bullets(e.bullets))
        })
      else if (s.kind === 'skills') out.push(`{\\small\n${s.items.map((r) => `${skillText(r)}\\par\n`).join('')}}\n`)
      else out.push(bullets(s.items.map((l) => l.text)))
    }
    out.push(blankPage(input.data), '\\end{document}\n')
    return out.join('')
  }
}
