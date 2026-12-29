import type { TemplateRenderer } from './common'
import { CSEP, SPREAD, blankPage, bullets, contactLine, esc, font, headOf, href, inlineList, linkLabel, linkOnly, nonEmpty, running, runsOn, skillTable, slim, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[11pt,letterpaper]{article}
\\usepackage[top=0.5in,bottom=0.5in,left=0.6in,right=0.6in]{geometry}
\\usepackage{fontspec}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{xcolor}
\\usepackage{tabularx}

${fontLine}
\\definecolor{accent}{HTML}{000000}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\linespread{0.97}
\\titleformat{\\section}{\\color{accent}\\large\\bfseries}{}{0em}{\\MakeUppercase}[\\titleline{\\color{accent}\\titlerule}]
\\titlespacing*{\\section}{0pt}{8pt}{4pt}
\\setlist[itemize]{leftmargin=1.2em,itemsep=1.5pt,topsep=2pt,parsep=0pt,partopsep=0pt,beginpenalty=10000}
${SPREAD}
${CSEP}
\\newcommand{\\role}[2]{\\spread{\\textbf{#1}}{#2}}
\\newcommand{\\org}[2]{\\spread{\\textit{#1}}{#2}}
\\newcommand{\\gap}{\\par\\vspace{5pt}\\rneed{3\\baselineskip}}
\\newcommand{\\smallgap}{\\par\\vspace{3pt}\\rneed{2\\baselineskip}}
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
      '\\begin{document}\n\\raggedright\n{\\centering\n',
      nonEmpty(basics.name) ? `{\\LARGE\\bfseries ${esc(basics.name)}\\par}\\vspace{4pt}\n` : '',
      nonEmpty(basics.headline) ? `${esc(basics.headline)}\\par\\vspace{2pt}\n` : '',
      `${contactLine(basics, ' \\textbar{} ')}\\par}\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\section{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${running(s.body)}\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push(slim(s.items, i) ? '\\smallgap\n' : '\\gap\n')
          if (linkOnly(e))
            out.push(`\\spread{\\textbf{${esc(e.title)}}${nonEmpty(e.subtitle) ? ` \\textbar{} \\textit{${esc(e.subtitle)}}` : ''}}{${href(e.url, linkLabel(e))}}\n`)
          else {
            const h = headOf(e)
            if (h.title || h.date) out.push(`\\role{${h.title}}{${h.date}}\n`)
            if (h.subtitle) out.push(`\\org{${h.subtitle}}{${h.place}}\n`)
          }
          out.push(bullets(e.bullets))
        })
      else if (s.kind === 'skills') out.push(skillTable(s.items))
      else out.push(runsOn(s.items) ? `${inlineList(s.items, ' \\textbar{} ')}\\par\n` : bullets(s.items.map((l) => l.text)))
    }
    out.push(blankPage(input.data), '\\end{document}\n')
    return out.join('')
  }
}
