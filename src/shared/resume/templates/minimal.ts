import type { TemplateRenderer } from './common'
import { RFLUSH, bullets, contacts, esc, font, href, inline, linkLabel, linkOnly, nonEmpty, place, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.5in,bottom=0.45in,left=1.55in,right=0.55in]{geometry}
\\usepackage{fontspec}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{xcolor}
\\usepackage{tabularx}
\\usepackage{graphicx}
\\definecolor{slate}{HTML}{3B5B7A}
\\definecolor{muted}{HTML}{6B7280}

${fontLine}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\titleformat{\\section}[leftmargin]{\\normalfont\\small\\bfseries\\color{slate}\\raggedleft}{}{0pt}{\\color{slate}\\MakeUppercase}
% Section labels hang in a 1in column inside the left margin. Fit to page
% only shrinks the whitespace outside it (see LABEL_COLUMN_IN in index.ts).
\\newlength\\labelw
\\setlength\\labelw{1.0in}
\\titlespacing*{\\section}{\\labelw}{10pt}{0.18in}
% A label can wrap to several lines in its 1in column. Each section keeps going
% at least as far down as its label, so a long label never runs into the next one.
\\newsavebox\\labelbox
% One label word: a word wider than the column (CERTIFICATIONS in a wide font)
% can't wrap, so it is scaled down to fit instead of running into the text.
% Robust, so the heading's \\MakeUppercase can't expand it before the word is measured.
\\newsavebox\\lwbox
\\NewDocumentCommand{\\lw}{m}{\\leavevmode\\sbox\\lwbox{\\MakeUppercase{#1}}\\ifdim\\wd\\lwbox>\\linewidth\\resizebox{\\dimexpr\\linewidth-1pt}{!}{\\usebox\\lwbox}\\else\\usebox\\lwbox\\fi}
\\newlength\\labelh
\\newlength\\secstart
\\newcount\\secpage
\\newcommand{\\closesect}{\\par\\ifnum\\value{page}=\\secpage\\relax\\ifdim\\dimexpr\\pagetotal-\\secstart\\relax<\\labelh\\vspace*{\\dimexpr\\labelh-\\pagetotal+\\secstart\\relax}\\fi\\fi\\setlength\\labelh{0pt}}
\\newcommand{\\sect}[1]{\\closesect\\sbox\\labelbox{\\parbox[t]{\\labelw}{\\normalfont\\small\\bfseries\\raggedleft\\MakeUppercase{#1}}}%
  \\setlength\\labelh{\\dimexpr\\ht\\labelbox+\\dp\\labelbox+2pt\\relax}\\section{#1}\\par\\penalty10000\\setlength\\secstart{\\pagetotal}\\secpage=\\value{page}}
\\setlist[itemize]{leftmargin=1em,itemsep=1pt,topsep=2pt,label={\\color{muted}\\textbullet}}
${RFLUSH}
\\newcommand{\\role}[2]{\\textbf{#1}\\rflush{\\color{muted}#2}}
\\newcommand{\\org}[2]{{\\color{muted}#1}\\rflush{\\color{muted}#2}}
`

const label = (title: string): string =>
  title.trim().split(/\s+/).map((w) => `\\lw{${esc(w)}}`).join(' ')

export const minimal: TemplateRenderer = {
  id: 'minimal',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(font(input, '\\setmainfont{Lato-Regular.ttf}[BoldFont=Lato-Bold.ttf,ItalicFont=Lato-Italic.ttf,BoldItalicFont=Lato-BoldItalic.ttf]')),
      '\\begin{document}\n',
      `\\hspace*{-\\labelw}\\begin{minipage}{\\dimexpr\\linewidth+\\labelw}\\raggedright\n{\\fontsize{22}{26}\\selectfont\\bfseries ${esc(basics.name)}}\\par\\vspace{3pt}\n`,
      nonEmpty(basics.headline) ? `{\\large\\color{slate}${esc(basics.headline)}}\\par\\vspace{3pt}\n` : '',
      `{\\small\\color{muted}${contacts(basics, { pretty: true }).join(' \\enspace\\textbullet\\enspace ')}}\n\\end{minipage}\n\\vspace{4pt}\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${label(s.title)}}\n` : '\n\\closesect\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${inline(s.body)}\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push('\\vspace{5pt}\n')
          if (linkOnly(e))
            out.push(`\\textbf{${esc(e.title)}}${nonEmpty(e.subtitle) ? ` {\\color{muted}· ${esc(e.subtitle)}}` : ''}\\rflush{\\small ${href(e.url, linkLabel(e))}}\n`)
          else {
            out.push(`\\role{${esc(e.title)}}{${esc(e.date)}}\n`)
            if (nonEmpty(e.subtitle) || nonEmpty(place(e))) out.push(`\\org{${esc(e.subtitle)}}{${place(e)}}\n`)
          }
          out.push(bullets(e.bullets))
        })
      else if (s.kind === 'skills')
        out.push(`\\begin{tabularx}{\\linewidth}[t]{@{}lX@{}}\n${s.items.map((r) => (nonEmpty(r.label) ? `  \\textbf{${esc(r.label)}} & ${inline(r.value)} \\\\` : `  \\multicolumn{2}{@{}X@{}}{${inline(r.value)}} \\\\`)).join('\n')}\n\\end{tabularx}\n`)
      else out.push(`${s.items.map((l) => inline(l.text)).join(' \\enspace\\textbullet\\enspace ')}\n`)
    }
    out.push('\\closesect\n\\end{document}\n')
    return out.join('')
  }
}
