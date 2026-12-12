import type { TemplateRenderer } from './common'
import { RFLUSH, bullets, contacts, esc, font, href, inline, linkLabel, linkOnly, nonEmpty, place, visible } from './common'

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
${RFLUSH}
\\newcommand{\\role}[2]{\\textbf{#1}\\rflush{#2}}
\\newcommand{\\org}[2]{\\textit{#1}\\rflush{#2}}
`

export const classic: TemplateRenderer = {
  id: 'classic',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(
        font(
          input,
          '\\setmainfont{texgyreheros}[Extension=.otf,UprightFont=*-regular,BoldFont=*-bold,ItalicFont=*-italic,BoldItalicFont=*-bolditalic]'
        )
      ),
      '\\begin{document}\n\\begin{center}\n',
      nonEmpty(basics.name) ? `  {\\LARGE\\bfseries ${esc(basics.name)}}\\\\[5pt]\n` : '',
      nonEmpty(basics.headline) ? `  ${esc(basics.headline)}\\par\\vspace{3pt}\n` : '',
      `  ${contacts(basics, { pretty: true }).join(' \\textbar{} ')}\\par\n\\end{center}\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\section{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${inline(s.body)}\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push(linkOnly(e) ? '\\vspace{2pt}\n' : '\\vspace{4pt}\n')
          if (linkOnly(e))
            out.push(
              `\\textbf{${esc(e.title)}}${nonEmpty(e.subtitle) ? ` \\textbar{} \\textit{${esc(e.subtitle)}}` : ''}\\rflush{${href(e.url, linkLabel(e))}}\n`
            )
          else
          {
            out.push(`\\role{${esc(e.title)}}{${esc(e.date)}}\n`)
            if (nonEmpty(e.subtitle) || nonEmpty(place(e))) out.push(`\\org{${esc(e.subtitle)}}{${place(e)}}\n`)
          }
          out.push(bullets(e.bullets))
        })
      else if (s.kind === 'skills')
        out.push(
          `\\begin{tabularx}{\\linewidth}{@{}lX@{}}\n${s.items.map((r) => (nonEmpty(r.label) ? `  \\textbf{${esc(r.label)}} & ${inline(r.value)} \\\\` : `  \\multicolumn{2}{@{}X@{}}{${inline(r.value)}} \\\\`)).join('\n')}\n\\end{tabularx}\n`
        )
      else out.push(`${s.items.map((l) => inline(l.text)).join(' \\textbar{} ')}\n`)
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
