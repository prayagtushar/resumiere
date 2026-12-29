import type { TemplateRenderer } from './common'
import type { Entry } from '../types'
import { kindOf } from '../headings'
import { CSEP, SPREAD, blankPage, bullets, contactLine, esc, font, href, joined, linkLabel, linkOnly, nonEmpty, running, place, skillText, slim, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.4in,bottom=0.35in,left=0.6in,right=0.6in]{geometry}
\\usepackage{fontspec}
\\usepackage{enumitem}
\\usepackage{xcolor}
\\definecolor{linkblue}{HTML}{1F3A93}
\\usepackage[colorlinks,urlcolor=linkblue,linkcolor=linkblue]{hyperref}
${fontLine}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlength{\\emergencystretch}{1.5em}
\\definecolor{accent}{HTML}{000000}
\\setlist[itemize]{leftmargin=1.1em,label=\\textbullet,labelsep=.45em,itemsep=0.5pt,topsep=2pt,parsep=0pt,partopsep=0pt,beginpenalty=10000}
\\newcommand{\\sect}[1]{\\par\\addvspace{7pt}\\rneed{4\\baselineskip}{\\color{accent}\\bfseries\\fontsize{11}{13}\\selectfont\\MakeUppercase{#1}\\par}\\nobreak\\vspace{2pt}{\\color{accent}\\hrule height .6pt}\\nobreak\\vspace{4pt}}
${SPREAD}
${CSEP}
\\newcommand{\\entry}[2]{\\spread{{\\bfseries #1}}{#2}}
\\newcommand{\\role}[2]{\\spread{{\\itshape #1}}{#2}}
\\newcommand{\\gap}{\\par\\vspace{5pt}\\rneed{3\\baselineskip}}
\\newcommand{\\smallgap}{\\par\\vspace{3pt}\\rneed{2\\baselineskip}}
`

export const executive: TemplateRenderer = {
  id: 'executive',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(
        font(
          input,
          '\\setmainfont{XCharter-Roman.otf}[BoldFont=XCharter-Bold.otf,ItalicFont=XCharter-Italic.otf,BoldItalicFont=XCharter-BoldItalic.otf]'
        )
      ),
      '\n\\begin{document}\n\\fontsize{10.4}{12.8}\\selectfont\\raggedright\n{\\centering\n',
      `{\\bfseries\\fontsize{20}{24}\\selectfont ${esc(basics.name)}\\par}\\vspace{3pt}\n`,
      nonEmpty(basics.headline) ? `${esc(basics.headline)}\\par\\vspace{2pt}\n` : '',
      `{\\small\n${contactLine(basics, '\\enspace\\textbar\\enspace')}\\par}}\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${running(s.body)}\\par\n`)
      else if (s.kind === 'entries') {
        let prev: Entry | null = null
        const projects = kindOf(s.title) === 'projects'
        s.items.forEach((e, i) => {
          const more = prev && !projects && nonEmpty(e.title) && nonEmpty(e.subtitle) && e.subtitle === prev.subtitle && !nonEmpty(e.url) && [prev.location, ''].includes(e.location.trim())
          if (i) out.push(more || slim(s.items, i) ? '\\smallgap\n' : '\\gap\n')
          const where = place(e)
          const date = esc(e.date)
          // Another role at the same company and place sits under the one heading.
          if (more) out.push(`\\role{${esc(e.title)}}{${date}}\n`)
          else if (nonEmpty(e.title) && (nonEmpty(e.url) || projects)) {
            // A project leads with its own name, then the link.
            const sub = nonEmpty(e.subtitle) ? ` {\\normalfont\\itshape\\textbar\\ ${esc(e.subtitle)}}` : ''
            out.push(`\\entry{${esc(e.title)}${sub}}{${linkOnly(e) ? href(e.url, linkLabel(e)) : joined(' \\textbar{} ', where, date)}}\n`)
          } else if (nonEmpty(e.subtitle) && nonEmpty(e.title)) {
            out.push(`\\entry{${esc(e.subtitle)}}{${where}}\n\\role{${esc(e.title)}}{${date}}\n`)
          } else if (nonEmpty(e.title) || nonEmpty(e.subtitle) || date || where) {
            out.push(`\\entry{${esc(e.title) || esc(e.subtitle)}}{${joined(' \\textbar{} ', where, date)}}\n`)
          }
          if (!more) prev = nonEmpty(e.url) ? null : e
          out.push(bullets(e.bullets))
        })
      } else if (s.kind === 'skills') out.push(s.items.map((r) => `${skillText(r)}\\par\n`).join(''))
      else out.push(bullets(s.items.map((l) => l.text)))
    }
    out.push(blankPage(input.data), '\\end{document}\n')
    return out.join('')
  }
}
