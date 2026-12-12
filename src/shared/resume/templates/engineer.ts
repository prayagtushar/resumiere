import type { TemplateRenderer } from './common'
import { RFLUSH, bullets, contacts, esc, font, href, inline, joined, linkLabel, nonEmpty, skillText, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[11pt,letterpaper]{article}
\\usepackage[top=0.45in,bottom=0.45in,left=0.5in,right=0.5in]{geometry}
\\usepackage{fontspec}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlength{\\emergencystretch}{1.5em}
\\raggedright
\\titleformat{\\section}{\\scshape\\large}{}{0em}{}[\\titlerule]
\\titlespacing*{\\section}{0pt}{9pt}{5pt}
\\setlist[itemize]{leftmargin=1.3em,label=\\textbullet,labelsep=.5em,itemsep=0pt,topsep=1pt,parsep=0pt,partopsep=0pt,before=\\small}
${RFLUSH}
\\newcommand{\\head}[2]{\\textbf{#1}\\rflush{#2}}
\\newcommand{\\sub}[2]{{\\small\\itshape #1}\\rflush{\\small\\itshape #2}}
\\newcommand{\\gap}{\\par\\vspace{5pt}\\rneed{3\\baselineskip}}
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
      '\n\\begin{document}\n\\begin{center}\n',
      nonEmpty(basics.name) ? `{\\Huge\\scshape ${esc(basics.name)}}\\par\\vspace{4pt}\n` : '',
      nonEmpty(basics.headline) ? `${esc(basics.headline)}\\par\\vspace{2pt}\n` : '',
      `{\\small ${contacts(basics, { pretty: true }).join('\\enspace\\textbar\\enspace{} ')}}\\par\n\\end{center}\n\\vspace{-8pt}\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\section{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`{\\small ${inline(s.body)}}\\par\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push('\\gap\n')
          if (nonEmpty(e.url)) {
            // Projects: name | stack on the left, link and date on the right.
            const left = joined(' \\textbar{} ', nonEmpty(e.title) ? `\\textbf{${esc(e.title)}}` : '', nonEmpty(e.subtitle) ? `\\textit{\\small ${esc(e.subtitle)}}` : '')
            out.push(`${left}\\rflush{${joined(' \\textbar{} ', `{\\small ${href(e.url, linkLabel(e))}}`, esc(e.date))}}\n`)
            if (nonEmpty(e.location)) out.push(`\\sub{}{${esc(e.location)}}\n`)
          } else {
            out.push(`\\head{${esc(e.title)}}{${esc(e.date)}}\n`)
            if (nonEmpty(e.subtitle) || nonEmpty(e.location)) out.push(`\\sub{${esc(e.subtitle)}}{${esc(e.location)}}\n`)
          }
          out.push(bullets(e.bullets))
        })
      else if (s.kind === 'skills') out.push(`{\\small\n${s.items.map((r) => `${skillText(r)}\\par\n`).join('')}}\n`)
      else out.push(bullets(s.items.map((l) => l.text)))
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
