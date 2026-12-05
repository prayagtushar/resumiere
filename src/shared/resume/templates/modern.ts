import type { TemplateRenderer } from './common'
import { bullets, contacts, esc, font, header, href, inline, linkLabel, nonEmpty, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0in,bottom=0.4in,left=0.55in,right=0.55in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage{amssymb}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\newfontfamily\\semibold{SourceSansPro-Semibold.otf}
\\definecolor{accent}{HTML}{0F766E}
\\definecolor{band}{HTML}{134E4A}
\\definecolor{muted}{HTML}{5B6470}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlist[itemize]{leftmargin=1.1em,label={\\color{accent}\\small$\\blacktriangleright$},labelsep=.45em,itemsep=1.5pt,topsep=2pt,parsep=0pt}
\\newcommand{\\sect}[1]{\\par\\addvspace{10pt}{\\color{accent}\\semibold\\fontsize{12}{14}\\selectfont\\MakeUppercase{#1}}\\par\\vspace{3pt}}
\\newcommand{\\entry}[4]{{\\semibold\\fontsize{11}{13}\\selectfont #1}\\hfill{\\color{muted}\\small #2}\\par{\\color{accent}#3}\\hfill{\\color{muted}\\small #4}\\par}
\\newcommand{\\gap}{\\par\\vspace{7pt}}
`

export const modern: TemplateRenderer = {
  id: 'modern',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      header('Modern template: colored header band, accent headings, Source Sans Pro.'),
      PREAMBLE(font(input, '\\setmainfont{SourceSansPro-Regular.otf}[BoldFont=SourceSansPro-Bold.otf,ItalicFont=SourceSansPro-RegularIt.otf,BoldItalicFont=SourceSansPro-BoldIt.otf]')),
      '\n\\begin{document}\n\\fontsize{10.5}{13.4}\\selectfont\\raggedright\n',
      '\\AddToHookNext{shipout/background}{\\put(0,-1.25in){\\color{band}\\rule{\\paperwidth}{1.25in}}}\n',
      '\\vspace*{0.15in}\n{\\color{white}\n',
      `{\\semibold\\fontsize{26}{30}\\selectfont ${esc(basics.name)}}\\par\\vspace{2pt}\n`,
      nonEmpty(basics.headline) ? `{\\fontsize{12.5}{15}\\selectfont ${esc(basics.headline)}}\\par\\vspace{5pt}\n` : '',
      `{\\small ${contacts(basics, { pretty: true }).join('\\quad\\textbullet\\quad ')}}\\par}\n\\vspace{0.3in}\n`
    ]
    for (const s of visible(sections)) {
      out.push(`\n\\sect{${esc(s.title)}}\n`)
      if (s.kind === 'text') out.push(`${inline(s.body)}\\par\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push('\\gap\n')
          const right = nonEmpty(e.url) ? href(e.url, linkLabel(e)) : esc(e.location)
          out.push(`\\entry{${esc(e.title)}}{${esc(e.date)}}{${esc(e.subtitle)}}{${right}}\n`)
          out.push(bullets(e.bullets))
        })
      else if (s.kind === 'skills')
        out.push(s.items.map((r) => `\\textbf{${esc(r.label)}:} ${inline(r.value)}\\par\n`).join(''))
      else out.push(s.items.map((l) => `${inline(l.text)}\\par\\vspace{2pt}\n`).join(''))
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
