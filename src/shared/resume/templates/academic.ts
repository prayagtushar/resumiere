import type { TemplateRenderer } from './common'
import { CSEP, RNEED, blankPage, bullets, columnDate, contactLine, esc, font, href, joined, labelRow, linkLabel, nonEmpty, running, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.5in,bottom=0.45in,left=0.7in,right=0.7in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\definecolor{burgundy}{HTML}{7A1F2B}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
% Dates and labels hang in a column of their own; the text and its bullets start at \\bodyin.
\\newlength\\datew\\setlength\\datew{1.1in}
\\newlength\\bodyin\\setlength\\bodyin{1.2in}
\\setlist[itemize]{leftmargin=\\dimexpr\\bodyin+1.1em\\relax,itemsep=1pt,topsep=1pt,parsep=0pt,partopsep=0pt,beginpenalty=10000}
\\setlist[enumerate]{leftmargin=1.6em,itemsep=2pt,topsep=2pt,parsep=0pt,partopsep=0pt,label={[\\arabic*]},beginpenalty=10000}
${RNEED}
${CSEP}
\\newcommand{\\sect}[1]{\\par\\addvspace{8pt}\\rneed{4\\baselineskip}{\\color{burgundy}\\scshape\\fontsize{13}{15}\\selectfont #1\\vphantom{J}\\par}\\nobreak{\\color{burgundy}\\hrule height .4pt}\\nobreak\\vspace{3pt}}
% \\strut: an empty top-aligned box has no line, so no width, and undated entries slid left.
\\newcommand{\\datetext}[1]{\\parbox[t]{\\dimexpr\\linewidth-\\bodyin}{\\raggedright\\strut#1\\strut}\\par}
\\newcommand{\\dated}[2]{\\par\\parbox[t]{\\datew}{\\raggedright\\strut#1\\strut}\\hspace{\\dimexpr\\bodyin-\\datew}\\datetext{#2}}
% The same with bullets to follow: they start beside the second line of a date, not below it.
\\newsavebox\\datebox
\\newcommand{\\datedhead}[2]{\\par\\sbox\\datebox{\\parbox[t]{\\datew}{\\raggedright\\strut#1\\strut}}\\ifdim\\dp\\datebox<1.5\\baselineskip\\dp\\datebox=0pt\\fi\\usebox\\datebox\\hspace{\\dimexpr\\bodyin-\\datew}\\datetext{#2}\\nobreak}
\\newcommand{\\gap}{\\par\\vspace{3pt}}
`

/** Papers, talks and patents are cited by number; awards and memberships are not. */
const NUMBERED = /public|paper|article|book|chapter|preprint|proceeding|journal|patent|talk|presentation|poster|conference|bibliograph/i

export const academic: TemplateRenderer = {
  id: 'academic',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(font(input, '\\setmainfont{EBGaramond-Regular.otf}[BoldFont=EBGaramond-Bold.otf,ItalicFont=EBGaramond-Italic.otf,BoldItalicFont=EBGaramond-BoldItalic.otf]')),
      '\n\\begin{document}\n\\fontsize{11.5}{14}\\selectfont\\raggedright\n{\\centering\n',
      `{\\scshape\\fontsize{24}{28}\\selectfont ${esc(basics.name)}\\par}\\vspace{2pt}\n`,
      nonEmpty(basics.headline) ? `${esc(basics.headline)}\\par\\vspace{2pt}\n` : '',
      `{\\fontsize{10.5}{13}\\selectfont ${contactLine(basics, ' \\textbar{} ')}\\par}}\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${running(s.body)}\\par\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push('\\gap\n')
          const head = joined(' \\textbullet{} ', joined(', ', nonEmpty(e.title) ? `\\textbf{${esc(e.title)}}` : '', esc(e.subtitle), esc(e.location)), nonEmpty(e.url) ? href(e.url, linkLabel(e)) : '')
          // CV notes ("Dissertation: …", "Advisor: …") stay plain lines under the heading;
          // results get list markers, so a reader or an ATS sees separate points, and what comes after them stays there.
          const note = (b: string): boolean => /^\s*\*{0,2}[A-Z][\w .'-]{1,24}:\*{0,2}\s/.test(b)
          const from = e.bullets.findIndex((b) => !note(b))
          const points = from < 0 ? [] : e.bullets.slice(from)
          const lines = [...(head ? [head] : []), ...(from < 0 ? e.bullets : e.bullets.slice(0, from)).map(running)]
          if (lines.length || nonEmpty(e.date)) out.push(`\\${points.length ? 'datedhead' : 'dated'}{${columnDate(e.date)}}{${lines.join('\\\\ ')}}\n`)
          out.push(bullets(points))
        })
      else if (s.kind === 'skills')
        out.push(s.items.map((r) => labelRow(r, (label, value) => (label ? `\\dated{${label}}{${value}}` : `${value}\\par`))).join('\\gap\n'))
      else
        out.push(
          bullets(
            s.items.map((l) => l.text),
            ...((NUMBERED.test(s.title) ? ['enumerate'] : ['itemize', '[leftmargin=1.1em]']) as [string, string?])
          )
        )
    }
    out.push(blankPage(input.data), '\\end{document}\n')
    return out.join('')
  }
}
