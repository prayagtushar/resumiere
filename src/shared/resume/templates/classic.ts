import type { TemplateRenderer } from './common'
import { bullets, contacts, esc, font, header, href, inline, linkLabel, nonEmpty, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[11pt,letterpaper]{article}
\\usepackage[margin=0.6in]{geometry}
\\usepackage{fontspec}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{xcolor}
\\usepackage{tabularx}

${fontLine}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\titleformat{\\section}{\\large\\bfseries\\uppercase}{}{0em}{}[\\titlerule]
\\titlespacing*{\\section}{0pt}{11pt}{6pt}
\\setlist[itemize]{leftmargin=1.2em,itemsep=1.5pt,topsep=3pt}
\\newcommand{\\role}[4]{\\textbf{#1} \\hfill #2\\\\\\textit{#3} \\hfill #4}
`

export const classic: TemplateRenderer = {
  id: 'classic',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      header('Classic template: clean single-column with ruled section headings.'),
      PREAMBLE(
        font(
          input,
          '\\setmainfont{texgyreheros}[Extension=.otf,UprightFont=*-regular,BoldFont=*-bold,ItalicFont=*-italic,BoldItalicFont=*-bolditalic]'
        )
      ),
      '\\begin{document}\n\\begin{center}\n',
      `  {\\LARGE\\bfseries ${esc(basics.name)}}\\\\[5pt]\n`,
      nonEmpty(basics.headline) ? `  ${esc(basics.headline)}\\\\[3pt]\n` : '',
      `  ${contacts(basics, { pretty: true }).join(' \\textbar{} ')}\n\\end{center}\n`
    ]
    for (const s of visible(sections)) {
      out.push(`\n\\section{${esc(s.title)}}\n`)
      if (s.kind === 'text') out.push(`${inline(s.body)}\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push(nonEmpty(e.url) ? '\\vspace{2pt}\n' : '\\vspace{4pt}\n')
          if (nonEmpty(e.url))
            out.push(
              `\\textbf{${esc(e.title)}}${nonEmpty(e.subtitle) ? ` \\textbar{} \\textit{${esc(e.subtitle)}}` : ''} \\hfill ${href(e.url, linkLabel(e))}\n`
            )
          else
            out.push(`\\role{${esc(e.title)}}{${esc(e.date)}}{${esc(e.subtitle)}}{${esc(e.location)}}\n`)
          out.push(bullets(e.bullets))
        })
      else if (s.kind === 'skills')
        out.push(
          `\\begin{tabularx}{\\linewidth}{@{}lX@{}}\n${s.items.map((r) => `  \\textbf{${esc(r.label)}} & ${inline(r.value)} \\\\`).join('\n')}\n\\end{tabularx}\n`
        )
      else out.push(`${s.items.map((l) => inline(l.text)).join(' \\textbar{} ')}\n`)
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
