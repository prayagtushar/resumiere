import type { TemplateRenderer } from './common'
import { CSEP, SPREAD, blankPage, bullets, contactLine, esc, font, headOf, nonEmpty, running, skillText, slim, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.45in,bottom=0.4in,left=0.55in,right=0.55in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\newfontfamily\\semibold{SourceSansPro-Semibold.otf}
\\newfontfamily\\arrow{SourceSansPro-Regular.otf}
\\definecolor{accent}{HTML}{0F766E}
\\definecolor{band}{HTML}{134E4A}
\\definecolor{muted}{HTML}{5B6470}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlist[itemize]{leftmargin=1.1em,label={\\color{accent}\\arrow\\small ▶},labelsep=.45em,itemsep=1.5pt,topsep=2pt,parsep=0pt,partopsep=0pt,beginpenalty=10000}
${SPREAD}
${CSEP}
\\newcommand{\\sect}[1]{\\par\\addvspace{9pt}\\rneed{4\\baselineskip}{\\color{accent}\\semibold\\fontsize{12}{14}\\selectfont\\MakeUppercase{#1}\\par}\\nobreak\\vspace{2pt}}
\\newcommand{\\entry}[2]{\\spread{{\\semibold\\fontsize{11}{13}\\selectfont #1}}{\\color{muted}\\small #2}}
\\newcommand{\\org}[2]{\\spread{{\\color{accent}#1}}{\\color{muted}\\small #2}}
\\newcommand{\\gap}{\\par\\vspace{6pt}\\rneed{3\\baselineskip}}
\\newcommand{\\smallgap}{\\par\\vspace{3pt}\\rneed{2\\baselineskip}}
`

export const modern: TemplateRenderer = {
  id: 'modern',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(font(input, '\\setmainfont{SourceSansPro-Regular.otf}[BoldFont=SourceSansPro-Bold.otf,ItalicFont=SourceSansPro-RegularIt.otf,BoldItalicFont=SourceSansPro-BoldIt.otf]')),
      '\n\\begin{document}\n\\fontsize{10.5}{12.7}\\selectfont\\raggedright\n',
      // The band is as tall as what is in it, with the same air above and below.
      '\\newsavebox\\headbox\\newlength\\bandh\n',
      '\\sbox\\headbox{\\parbox[b]{\\linewidth}{\\raggedright\\color{white}\n',
      nonEmpty(basics.name) ? `{\\semibold\\fontsize{26}{30}\\selectfont ${esc(basics.name)}\\par}\\vspace{2pt}\n` : '',
      nonEmpty(basics.headline) ? `{\\fontsize{12.5}{15}\\selectfont ${esc(basics.headline)}\\par}\\vspace{4pt}\n` : '',
      `{\\small ${contactLine(basics, '\\hspace{.8em}\\textbullet\\hspace{.8em}')}\\par}}}\n`,
      '\\setlength\\bandh{\\dimexpr\\ht\\headbox+\\dp\\headbox+0.5in}\n',
      '\\AddToHookNext{shipout/background}{\\put(0,-\\bandh){\\color{band}\\rule{\\paperwidth}{\\bandh}}}\n',
      // Up over the top margin, which is there for a second page.
      '\\vspace*{-\\dimexpr1in+\\voffset+\\topmargin+\\headheight+\\headsep+\\topskip\\relax}\n',
      '\\vbox to \\bandh{\\vfil\\usebox\\headbox\\vfil}\n\\vspace{6pt}\n'
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${running(s.body)}\\par\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push(slim(s.items, i) ? '\\smallgap\n' : '\\gap\n')
          const h = headOf(e, '\\enspace\\textbullet\\enspace{}')
          if (h.title || h.date) out.push(`\\entry{${h.title}}{${h.date}}\n`)
          if (h.subtitle) out.push(`\\org{${h.subtitle}}{${h.place}}\n`)
          out.push(bullets(e.bullets))
        })
      else if (s.kind === 'skills') out.push(s.items.map((r) => `${skillText(r)}\\par\n`).join(''))
      else out.push(bullets(s.items.map((l) => l.text)))
    }
    out.push(blankPage(input.data), '\\end{document}\n')
    return out.join('')
  }
}
