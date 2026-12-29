import type { TemplateRenderer } from './common'
import { CSEP, SPREAD, blankPage, bullets, contactLine, esc, font, href, inline, inlineList, joined, linkLabel, linkOnly, nonEmpty, running, place, runsOn, skillText, slim, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[9pt,letterpaper]{extarticle}
\\usepackage[top=0.35in,bottom=0.3in,left=0.45in,right=0.45in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\definecolor{rule}{HTML}{9CA3AF}
\\definecolor{muted}{HTML}{4B5563}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\definecolor{accent}{HTML}{000000}
\\setlist[itemize]{leftmargin=1em,label=\\textbullet,labelsep=.35em,itemsep=0pt,topsep=1pt,parsep=0pt,partopsep=0pt,beginpenalty=10000}
\\newcommand{\\sect}[1]{\\par\\addvspace{6pt}\\rneed{4\\baselineskip}{\\color{accent}\\bfseries\\fontsize{10.5}{12}\\selectfont\\MakeUppercase{#1}}\\hspace{6pt}{\\color{rule}\\leaders\\hrule height .5pt\\hfill\\kern0pt}\\par\\nobreak\\vspace{2pt}}
${SPREAD}
${CSEP}
\\newcommand{\\entry}[2]{\\spread{#1}{\\color{muted}#2}}
\\newcommand{\\gap}{\\par\\vspace{4pt}\\rneed{2\\baselineskip}}
`

export const compact: TemplateRenderer = {
  id: 'compact',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(font(input, '\\setmainfont{SourceSansPro-Regular.otf}[BoldFont=SourceSansPro-Bold.otf,ItalicFont=SourceSansPro-RegularIt.otf,BoldItalicFont=SourceSansPro-BoldIt.otf]')),
      '\n\\begin{document}\n\\fontsize{10.2}{13}\\selectfont\\raggedright\n',
      `\\spread{{\\bfseries\\fontsize{18}{21}\\selectfont ${esc(basics.name)}}}{\\fontsize{11}{13}\\selectfont ${esc(basics.headline)}}\\vspace{2pt}\n`,
      `{\\color{muted}${contactLine(basics, ' \\textbar{} ')}\\par}\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${running(s.body)}\\par\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i && !slim(s.items, i)) out.push('\\gap\n')
          if (linkOnly(e)) {
            const sub = nonEmpty(e.subtitle) ? ` \\textbar{} \\textit{${esc(e.subtitle)}}` : ''
            out.push(`\\entry{\\textbf{${esc(e.title)}}${sub}}{${href(e.url, linkLabel(e))}}\n`)
          } else {
            const left = joined(',\\brk{}', nonEmpty(e.title) ? `\\textbf{${esc(e.title)}}` : '', nonEmpty(e.subtitle) ? `\\textit{${esc(e.subtitle)}}` : '')
            const right = joined(' \\textbar{} ', esc(e.date), place(e, ' \\textbar{} '))
            if (left || right) out.push(`\\entry{${left}}{${right}}\n`)
          }
          // A project with one thing to say needs no bullet for it.
          out.push(linkOnly(e) && e.bullets.length === 1 ? `${inline(e.bullets[0])}\\par\n` : bullets(e.bullets))
        })
      else if (s.kind === 'skills') out.push(s.items.map((r) => `${skillText(r)}\\par\n`).join(''))
      else out.push(runsOn(s.items) ? `${inlineList(s.items, ' \\textbar{} ')}\\par\n` : bullets(s.items.map((l) => l.text)))
    }
    out.push(blankPage(input.data), '\\end{document}\n')
    return out.join('')
  }
}
