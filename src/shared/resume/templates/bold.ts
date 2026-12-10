import type { TemplateRenderer } from './common'
import { RFLUSH, bullets, contacts, esc, font, href, inline, linkLabel, nonEmpty, skillText, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.45in,bottom=0.4in,left=0.55in,right=0.55in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\definecolor{accent}{HTML}{4338CA}
\\definecolor{muted}{HTML}{5B5F6B}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlength{\\emergencystretch}{1.5em}
\\setlist[itemize]{leftmargin=1em,label={\\color{accent}\\iffontchar\\font"25AA \\raisebox{.8pt}{▪}\\else\\rule[1.6pt]{3.2pt}{3.2pt}\\fi},labelsep=.5em,itemsep=1.5pt,topsep=2pt,parsep=0pt,partopsep=0pt}
${RFLUSH}
\\newcommand{\\sect}[1]{\\par\\addvspace{11pt}\\rneed{4\\baselineskip}{\\color{accent}\\rule[-1.5pt]{3.5pt}{11pt}}\\hspace{7pt}{\\bfseries\\fontsize{11}{13}\\selectfont\\MakeUppercase{#1}}\\par\\nobreak\\vspace{5pt}}
\\newcommand{\\entry}[2]{{\\bfseries #1}\\rflush{\\color{accent}\\small\\bfseries #2}}
\\newcommand{\\org}[2]{{\\color{muted}#1}\\rflush{\\color{muted}\\small #2}}
\\newcommand{\\gap}{\\par\\vspace{7pt}\\rneed{3\\baselineskip}}
% The initials are decoration; ActualText tells PDF readers that honour it to
% skip them when copying or extracting text.
\\newcommand{\\badge}[1]{{\\setlength\\fboxsep{0pt}\\colorbox{accent}{\\parbox[c][0.62in][c]{0.62in}{\\centering\\color{white}\\bfseries\\fontsize{19}{19}\\selectfont\\special{pdf:literal direct /Span <</ActualText ()>> BDC}#1\\special{pdf:literal direct EMC}}}}}
`

/** First letters of the first and last words of a name: "Jordan A. Blake" -> "JB". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => /\p{L}/u.test(w))
  if (!words.length) return ''
  const first = (w: string): string => [...w].find((c) => /\p{L}/u.test(c))!.toUpperCase()
  return words.length === 1 ? first(words[0]) : first(words[0]) + first(words[words.length - 1])
}

export const bold: TemplateRenderer = {
  id: 'bold',
  render(input) {
    const { basics, sections } = input.data
    const mark = initials(basics.name)
    const head = [
      nonEmpty(basics.name) ? `{\\bfseries\\fontsize{22}{25}\\selectfont ${esc(basics.name)}}\\par\\vspace{3pt}\n` : '',
      nonEmpty(basics.headline) ? `{\\color{accent}\\fontsize{11.5}{14}\\selectfont ${esc(basics.headline)}}\\par\\vspace{3pt}\n` : '',
      `{\\small\\color{muted}${contacts(basics, { pretty: true }).join('\\enspace\\textbar\\enspace{} ')}}\\par\n`
    ].join('')
    const out = [
      PREAMBLE(font(input, '\\setmainfont{texgyreadventor}[Extension=.otf,UprightFont=*-regular,BoldFont=*-bold,ItalicFont=*-italic,BoldItalicFont=*-bolditalic]')),
      '\n\\begin{document}\n\\fontsize{9.6}{12.6}\\selectfont\\raggedright\n',
      mark
        ? // The name block is set first and the badge drawn back to its left, so text
          // extraction (importers, applicant tracking systems) reads the name first.
          `\\hspace*{\\dimexpr0.62in+12pt}\\parbox[c]{\\dimexpr\\linewidth-0.62in-12pt}{\\raggedright\n${head}}\\llap{\\badge{${esc(mark)}}\\hspace{\\dimexpr\\linewidth-0.62in}}\\par\n`
        : head,
      '\\vspace{2pt}\n',
      // A completely blank resume still needs one box to make a page.
      !mark && !visible(sections).length ? '\\null\n' : ''
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${esc(s.title)}}\n` : '\n\\par\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${inline(s.body)}\\par\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push('\\gap\n')
          out.push(`\\entry{${esc(e.title)}}{${esc(e.date)}}\n`)
          const right = nonEmpty(e.url) ? href(e.url, linkLabel(e)) : esc(e.location)
          if (nonEmpty(e.subtitle) || nonEmpty(right)) out.push(`\\org{${esc(e.subtitle)}}{${right}}\n`)
          out.push(bullets(e.bullets))
        })
      else if (s.kind === 'skills') out.push(s.items.map((r) => `${skillText(r)}\\par\\vspace{2pt}\n`).join(''))
      else out.push(bullets(s.items.map((l) => l.text)))
    }
    out.push('\\end{document}\n')
    return out.join('')
  }
}
