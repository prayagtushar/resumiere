import type { TemplateRenderer } from './common'
import { bullets, contacts, esc, font, header, href, inline, linkLabel, nonEmpty, visible } from './common'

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
\\newcommand{\\sect}[1]{\\par\\addvspace{5pt}{\\bfseries\\fontsize{10.5}{12}\\selectfont\\MakeUppercase{#1}}\\hspace{6pt}{\\color{rule}\\leaders\\hrule height .5pt\\hfill\\kern0pt}\\par\\vspace{2pt}}
\\newcommand{\\entry}[4]{\\textbf{#1}, {\\itshape #2}\\hfill{\\color{muted}#3 \\textbar\\ #4}\\par}
\\newcommand{\\gap}{\\par\\vspace{3pt}}
`

export const compact: TemplateRenderer = {
  id: 'compact',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      header('Compact template: dense layout that fits a long history on one page.'),
      PREAMBLE(font(input, '\\setmainfont{SourceSansPro-Regular.otf}[BoldFont=SourceSansPro-Bold.otf,ItalicFont=SourceSansPro-RegularIt.otf,BoldItalicFont=SourceSansPro-BoldIt.otf]')),
      '\n\\begin{document}\n\\fontsize{10.2}{13}\\selectfont\\raggedright\n',
      `{\\bfseries\\fontsize{18}{21}\\selectfont ${esc(basics.name)}}\\hfill{\\fontsize{11}{13}\\selectfont ${esc(basics.headline)}}\\par\n\\vspace{2pt}\n`,
      `{\\color{muted}${contacts(basics, { pretty: true }).join(' \\textbar\\ ')}}\\par\n`
    ]
    for (const s of visible(sections)) {
      out.push(`\n\\sect{${esc(s.title)}}\n`)
      if (s.kind === 'text') out.push(`${inline(s.body)}\\par\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (nonEmpty(e.url)) {
            if (i) out.push('\\gap\n')
            const sub = nonEmpty(e.subtitle) ? ` \\textbar\\ \\textit{${esc(e.subtitle)}}` : ''
            out.push(`\\textbf{${esc(e.title)}}${sub} \\hfill {\\color{muted}${href(e.url, linkLabel(e))}}\\par\n`)
            out.push(e.bullets.filter(nonEmpty).map((b) => `${inline(b)}\\par\n`).join(''))
          } else {
            if (i && e.bullets.some(nonEmpty)) out.push('\\gap\n')
            out.push(`\\entry{${esc(e.title)}}{${esc(e.subtitle)}}{${esc(e.date)}}{${esc(e.location)}}\n`)
            out.push(bullets(e.bullets))
          }
        })
      else if (s.kind === 'skills')
        out.push(
          `\\begin{multicols}{3}\n${s.items.map((r) => `\\textbf{${esc(r.label)}}\\\\ ${inline(r.value)}\\par`).join('\n')}\n\\end{multicols}\n`
        )
      else out.push(`${s.items.map((l) => inline(l.text)).join(' \\textbar\\ ')}\\par\n`)
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
