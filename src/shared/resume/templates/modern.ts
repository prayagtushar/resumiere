import type { TemplateRenderer } from './common'
import { RFLUSH, bullets, contacts, esc, font, href, inline, linkLabel, nonEmpty, skillText, visible } from './common'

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
\\newcommand{\\sect}[1]{\\par\\addvspace{10pt}\\rneed{4\\baselineskip}{\\color{accent}\\semibold\\fontsize{12}{14}\\selectfont\\MakeUppercase{#1}}\\par\\nobreak\\vspace{3pt}}
${RFLUSH}
\\newcommand{\\entry}[2]{{\\semibold\\fontsize{11}{13}\\selectfont #1}\\rflush{\\color{muted}\\small #2}}
\\newcommand{\\org}[2]{{\\color{accent}#1}\\rflush{\\color{muted}\\small #2}}
\\newcommand{\\gap}{\\par\\vspace{7pt}\\rneed{3\\baselineskip}}
`

export const modern: TemplateRenderer = {
  id: 'modern',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(font(input, '\\setmainfont{SourceSansPro-Regular.otf}[BoldFont=SourceSansPro-Bold.otf,ItalicFont=SourceSansPro-RegularIt.otf,BoldItalicFont=SourceSansPro-BoldIt.otf]')),
      '\n\\begin{document}\n\\fontsize{10.5}{13.4}\\selectfont\\raggedright\n',
      // The band is at least 1.25in and grows with a long name or headline.
      '\\newsavebox\\headbox\\newlength\\bandh\n',
      '\\sbox\\headbox{\\parbox[b]{\\linewidth}{\\raggedright\\color{white}\n',
      nonEmpty(basics.name) ? `{\\semibold\\fontsize{26}{30}\\selectfont ${esc(basics.name)}}\\par\\vspace{2pt}\n` : '',
      nonEmpty(basics.headline) ? `{\\fontsize{12.5}{15}\\selectfont ${esc(basics.headline)}}\\par\\vspace{5pt}\n` : '',
      `{\\small ${contacts(basics, { pretty: true }).join('\\quad\\textbullet\\quad ')}}}}\n`,
      '\\setlength\\bandh{\\dimexpr\\ht\\headbox+\\dp\\headbox+0.35in}\\ifdim\\bandh<1.25in\\setlength\\bandh{1.25in}\\fi\n',
      '\\AddToHookNext{shipout/background}{\\put(0,-\\bandh){\\color{band}\\rule{\\paperwidth}{\\bandh}}}\n',
      '\\vbox to \\bandh{\\vspace*{0.15in}\\usebox\\headbox\\vfil}\n\\vspace{0.05in}\n'
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${inline(s.body)}\\par\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push('\\gap\n')
          const right = nonEmpty(e.url) ? href(e.url, linkLabel(e)) : esc(e.location)
          out.push(`\\entry{${esc(e.title)}}{${esc(e.date)}}\n`)
          if (nonEmpty(e.subtitle) || nonEmpty(right)) out.push(`\\org{${esc(e.subtitle)}}{${right}}\n`)
          out.push(bullets(e.bullets))
        })
      else if (s.kind === 'skills')
        out.push(s.items.map((r) => `${skillText(r)}\\par\n`).join(''))
      else out.push(s.items.map((l) => `${inline(l.text)}\\par\\vspace{2pt}\n`).join(''))
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
