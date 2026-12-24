import type { TemplateRenderer } from './common'
import { CSEP, SPREAD, blankPage, columnDate, contactLine, esc, font, href, inline, joined, linkLabel, nonEmpty, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.5in,bottom=0.45in,left=0.6in,right=0.6in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage[hidelinks]{hyperref}
\\usepackage{enumitem}
${fontLine}
\\definecolor{accent}{HTML}{9A3412}
\\definecolor{muted}{HTML}{66615C}
\\definecolor{line}{HTML}{DCCBBF}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlength{\\emergencystretch}{1.5em}
\\setlist[itemize]{leftmargin=1em,label={\\color{accent}\\textendash},labelsep=.4em,itemsep=1pt,topsep=2pt,parsep=0pt,partopsep=0pt}
${SPREAD}
${CSEP}
\\newcommand{\\sect}[1]{\\par\\addvspace{9pt}\\rneed{4\\baselineskip}{\\color{accent}\\bfseries\\fontsize{11.5}{13}\\selectfont\\MakeUppercase{#1}\\par}\\nobreak\\vspace{6pt}}
% Dates sit in a 1in column; a thin rule with a dot per entry runs beside them. Each line of the
% timeline is a row of its own, so a long entry can go on over the page.
\\newlength\\datew
\\setlength\\datew{1.0in}
\\newcommand{\\tlrow}[3]{\\par\\nointerlineskip\\hbox{\\parbox[t]{\\datew}{\\raggedright\\small\\strut\\color{muted}#1}\\hspace{8pt}{\\color{line}\\vrule width 1.2pt}\\hspace{-.6pt}\\makebox[0pt]{#2}\\hspace{.6pt}\\hspace{10pt}\\parbox[t]{\\dimexpr\\linewidth-\\datew-19.2pt}{\\raggedright#3\\par}}\\par}
% The dot is drawn, not typed: a "•" in the text layer reads as a bullet to applicant
% tracking systems and importers, turning every job title into a list item.
\\newcommand{\\tldot}{\\raisebox{2.6pt}{\\color{accent}\\special{pdf:literal q 2 0 m 2 1.105 1.105 2 0 2 c -1.105 2 -2 1.105 -2 0 c -2 -1.105 -1.105 -2 0 -2 c 1.105 -2 2 -1.105 2 0 c f Q}}}
\\newcommand{\\tl}[2]{\\tlrow{#1}{\\tldot}{\\strut#2\\strut\\par\\vspace{1pt}}}
\\newcommand{\\tlplain}[2]{\\tlrow{#1}{}{\\strut#2\\strut\\par\\vspace{2pt}}\\penalty0 }
\\newcommand{\\tlitem}[1]{\\tlrow{}{}{\\hangindent=1em\\hangafter=1 \\makebox[1em][l]{\\color{accent}\\textendash}\\strut#1\\strut\\par\\vspace{1pt}}\\penalty0 }
\\newcommand{\\tlgap}{\\par\\nointerlineskip\\hbox{\\hspace{\\dimexpr\\datew+8pt}{\\color{line}\\vrule width 1.2pt height 6pt}}\\penalty-50 }
`

export const timeline: TemplateRenderer = {
  id: 'timeline',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(font(input, '\\setmainfont{texgyrepagella}[Extension=.otf,UprightFont=*-regular,BoldFont=*-bold,ItalicFont=*-italic,BoldItalicFont=*-bolditalic]')),
      '\n\\begin{document}\n\\fontsize{10.4}{13}\\selectfont\\raggedright\n',
      nonEmpty(basics.name) ? `{\\bfseries\\fontsize{24}{28}\\selectfont ${esc(basics.name)}\\par}\\vspace{3pt}\n` : '',
      nonEmpty(basics.headline) ? `{\\itshape\\color{accent}\\fontsize{12}{15}\\selectfont ${esc(basics.headline)}\\par}\\vspace{3pt}\n` : '',
      `{\\small\\color{muted}${contactLine(basics, '\\enspace·\\enspace')}\\par}\n`,
      '\\vspace{4pt}{\\color{line}\\hrule height .8pt}\n'
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`\\tlplain{}{${inline(s.body)}}\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push('\\tlgap\n')
          const head: string[] = []
          const first = nonEmpty(e.title) ? `\\textbf{${esc(e.title)}}` : ''
          if (nonEmpty(e.url)) head.push(`\\spread{${first}}{\\small ${href(e.url, linkLabel(e))}}`)
          else if (first) head.push(first)
          const second = joined(', ', nonEmpty(e.subtitle) ? `\\textit{${esc(e.subtitle)}}` : '', esc(e.location))
          if (second) head.push(second)
          out.push(`\\tl{${columnDate(e.date)}}{${head.join('\\par\n')}}\n`)
          out.push(e.bullets.map((b) => `\\tlitem{${inline(b)}}\n`).join(''))
        })
      else if (s.kind === 'skills') out.push(s.items.map((r) => `\\tlplain{${esc(r.label)}}{${inline(r.value)}}\n`).join(''))
      else out.push(s.items.map((l) => `\\tlitem{${inline(l.text)}}\n`).join(''))
    }
    out.push(blankPage(input.data), '\\end{document}\n')
    return out.join('')
  }
}
