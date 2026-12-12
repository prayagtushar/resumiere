import type { TemplateRenderer } from './common'
import { RFLUSH, bullets, contacts, esc, font, href, inline, joined, linkLabel, nonEmpty, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.5in,bottom=0.45in,left=0.6in,right=0.6in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\definecolor{accent}{HTML}{9A3412}
\\definecolor{muted}{HTML}{66615C}
\\definecolor{line}{HTML}{DCCBBF}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlength{\\emergencystretch}{1.5em}
\\setlist[itemize]{leftmargin=1em,label={\\color{accent}\\textendash},labelsep=.4em,itemsep=1pt,topsep=2pt,parsep=0pt,partopsep=0pt}
${RFLUSH}
% Dates sit in a 1in column; a thin rule with a dot per entry runs beside them.
\\newlength\\datew
\\setlength\\datew{1.0in}
\\newcommand{\\sect}[1]{\\par\\addvspace{11pt}\\rneed{4\\baselineskip}{\\color{accent}\\bfseries\\fontsize{11.5}{13}\\selectfont\\MakeUppercase{#1}}\\par\\nobreak\\vspace{6pt}}
\\newcommand{\\tlrow}[3]{\\par\\nointerlineskip\\hbox{\\parbox[t]{\\datew}{\\raggedright\\small\\strut\\color{muted}#1}\\hspace{8pt}{\\color{line}\\vrule width 1.2pt}\\hspace{-.6pt}\\makebox[0pt]{#2}\\hspace{.6pt}\\hspace{10pt}\\parbox[t]{\\dimexpr\\linewidth-\\datew-19.2pt}{\\raggedright\\strut #3\\par\\vspace{6pt}}}\\par}
% The dot is drawn, not typed: a "•" in the text layer reads as a bullet to applicant
% tracking systems and importers, turning every job title into a list item.
\\newcommand{\\tldot}{\\raisebox{2.6pt}{\\special{pdf:literal q 0.604 0.204 0.071 rg 2 0 m 2 1.105 1.105 2 0 2 c -1.105 2 -2 1.105 -2 0 c -2 -1.105 -1.105 -2 0 -2 c 1.105 -2 2 -1.105 2 0 c f Q}}}
\\newcommand{\\tl}[2]{\\tlrow{#1}{\\tldot}{#2}}
\\newcommand{\\tlplain}[2]{\\tlrow{#1}{}{#2}}
`

export const timeline: TemplateRenderer = {
  id: 'timeline',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(font(input, '\\setmainfont{texgyrepagella}[Extension=.otf,UprightFont=*-regular,BoldFont=*-bold,ItalicFont=*-italic,BoldItalicFont=*-bolditalic]')),
      '\n\\begin{document}\n\\fontsize{10.4}{13.2}\\selectfont\\raggedright\n',
      nonEmpty(basics.name) ? `{\\bfseries\\fontsize{24}{28}\\selectfont ${esc(basics.name)}}\\par\\vspace{3pt}\n` : '',
      nonEmpty(basics.headline) ? `{\\itshape\\color{accent}\\fontsize{12}{15}\\selectfont ${esc(basics.headline)}}\\par\\vspace{3pt}\n` : '',
      `{\\small\\color{muted}${contacts(basics, { pretty: true }).join('\\enspace·\\enspace{} ')}}\\par\n`,
      '\\vspace{4pt}{\\color{line}\\hrule height .8pt}\\vspace{2pt}\n'
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`\\tlplain{}{${inline(s.body)}}\n`)
      else if (s.kind === 'entries')
        for (const e of s.items) {
          const body: string[] = []
          const first = nonEmpty(e.title) ? `\\textbf{${esc(e.title)}}` : ''
          if (nonEmpty(e.url)) body.push(`${first}\\rflush{\\small ${href(e.url, linkLabel(e))}}`)
          else if (first) body.push(`${first}\\par`)
          const second = joined(', ', nonEmpty(e.subtitle) ? `\\textit{${esc(e.subtitle)}}` : '', esc(e.location))
          if (second) body.push(`${second}\\par`)
          body.push(bullets(e.bullets))
          out.push(`\\tl{${esc(e.date)}}{${body.join('\n')}}\n`)
        }
      else if (s.kind === 'skills') out.push(s.items.map((r) => `\\tlplain{${esc(r.label)}}{${inline(r.value)}}\n`).join(''))
      else out.push(`\\tlplain{}{${s.items.map((l) => `${inline(l.text)}\\par\\vspace{1pt}`).join('\n')}}\n`)
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
