import type { TemplateRenderer } from './common'
import { bullets, contacts, esc, font, header, href, inline, linkLabel, nonEmpty, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.5in,bottom=0.45in,left=1.55in,right=0.55in]{geometry}
\\usepackage{fontspec}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{xcolor}
\\usepackage{tabularx}
\\definecolor{slate}{HTML}{3B5B7A}
\\definecolor{muted}{HTML}{6B7280}

${fontLine}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
% Section labels sit in the left margin, aligned with the first line of the section.
\\titleformat{\\section}[leftmargin]{\\normalfont\\small\\bfseries\\color{slate}\\raggedleft}{}{0pt}{\\color{slate}\\MakeUppercase}
\\titlespacing*{\\section}{1.0in}{10pt}{0.18in}
\\setlist[itemize]{leftmargin=1em,itemsep=1pt,topsep=2pt,label={\\color{muted}\\textbullet}}
\\newcommand{\\role}[4]{\\textbf{#1}\\hfill{\\color{muted}#2}\\\\{\\color{muted}#3}\\hfill{\\color{muted}#4}}
`

export const minimal: TemplateRenderer = {
  id: 'minimal',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      header('Minimal template: section labels in the left margin, quiet slate accent.'),
      PREAMBLE(font(input, '\\setmainfont{Lato-Regular.ttf}[BoldFont=Lato-Bold.ttf,ItalicFont=Lato-Italic.ttf,BoldItalicFont=Lato-BoldItalic.ttf]')),
      '\\begin{document}\n',
      `\\hspace*{-1.0in}\\begin{minipage}{\\dimexpr\\linewidth+1.0in}\n{\\fontsize{22}{26}\\selectfont\\bfseries ${esc(basics.name)}}\\\\[3pt]\n`,
      nonEmpty(basics.headline) ? `{\\large\\color{slate}${esc(basics.headline)}}\\\\[3pt]\n` : '',
      `{\\small\\color{muted}${contacts(basics, { pretty: true }).join(' \\enspace\\textbullet\\enspace ')}}\n\\end{minipage}\n\\vspace{4pt}\n`
    ]
    for (const s of visible(sections)) {
      out.push(`\n\\section{${esc(s.title)}}\n`)
      if (s.kind === 'text') out.push(`${inline(s.body)}\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push('\\vspace{5pt}\n')
          if (nonEmpty(e.url))
            out.push(`\\textbf{${esc(e.title)}}${nonEmpty(e.subtitle) ? ` {\\color{muted}· ${esc(e.subtitle)}}` : ''}\\hfill{\\small ${href(e.url, linkLabel(e))}}\n`)
          else out.push(`\\role{${esc(e.title)}}{${esc(e.date)}}{${esc(e.subtitle)}}{${esc(e.location)}}\n`)
          out.push(bullets(e.bullets))
        })
      else if (s.kind === 'skills')
        out.push(`\\begin{tabularx}{\\linewidth}[t]{@{}lX@{}}\n${s.items.map((r) => `  \\textbf{${esc(r.label)}} & ${inline(r.value)} \\\\`).join('\n')}\n\\end{tabularx}\n`)
      else out.push(`${s.items.map((l) => inline(l.text)).join(' \\enspace\\textbullet\\enspace ')}\n`)
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
