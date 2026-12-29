import type { TemplateRenderer } from './common'
import { CSEP, SPREAD, blankPage, bullets, contactLine, esc, font, headOf, href, inlineList, linkLabel, linkOnly, nonEmpty, running, runsOn, skillTable, slim, visible } from './common'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.5in,bottom=0.45in,left=1.65in,right=0.5in]{geometry}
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
\\setlength{\\parskip}{0pt}
\\titleformat{\\section}[leftmargin]{\\normalfont\\small\\bfseries\\color{slate}\\raggedleft}{}{0pt}{\\color{slate}\\MakeUppercase}
% Section labels hang in a 1in column inside the left margin, with a gap before the text. Fit
% to page only shrinks the whitespace outside them (see LABEL_COLUMN_IN in index.ts).
\\newlength\\labelw\\setlength\\labelw{1.0in}
\\newlength\\labelgap\\setlength\\labelgap{0.15in}
\\titlespacing*{\\section}{\\labelw}{9pt}{\\labelgap}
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
\\setlist[itemize]{leftmargin=1em,itemsep=1.5pt,topsep=2pt,parsep=0pt,partopsep=0pt,label={\\color{muted}\\textbullet},beginpenalty=10000}
${SPREAD}
${CSEP}
\\newcommand{\\role}[2]{\\spread{\\textbf{#1}}{\\color{muted}#2}}
\\newcommand{\\org}[2]{\\spread{{\\color{muted}#1}}{\\color{muted}#2}}
\\newcommand{\\gap}{\\par\\vspace{6pt}\\rneed{3\\baselineskip}}
\\newcommand{\\smallgap}{\\par\\vspace{4pt}\\rneed{2\\baselineskip}}
% A section that opens with bullets: the first one belongs beside the label, not under it.
\\newcommand{\\besidelabel}{\\leavevmode\\vspace*{-\\dimexpr\\baselineskip+2pt\\relax}}
`

/** "LEADERSHIP/INVOLVEMENT" may break after its slash, rather than shrink to fit the column. */
const label = (title: string): string =>
  title.trim().split(/\s+/).map((w) => w.split(/(?<=[/-])(?=.)/).map((p) => `\\lw{${esc(p)}}`).join('\\allowbreak{}')).join(' ')

export const minimal: TemplateRenderer = {
  id: 'minimal',
  render(input) {
    const { basics, sections } = input.data
    const out = [
      PREAMBLE(font(input, '\\setmainfont{Lato-Regular.ttf}[BoldFont=Lato-Bold.ttf,ItalicFont=Lato-Italic.ttf,BoldItalicFont=Lato-BoldItalic.ttf]')),
      '\\begin{document}\n\\fontsize{10}{12.3}\\selectfont\\raggedright\n',
      `\\hspace*{-\\dimexpr\\labelw+\\labelgap}\\begin{minipage}{\\dimexpr\\linewidth+\\labelw+\\labelgap}\\raggedright\n{\\fontsize{22}{26}\\selectfont\\bfseries ${esc(basics.name)}\\par}\\vspace{3pt}\n`,
      nonEmpty(basics.headline) ? `{\\large\\color{slate}${esc(basics.headline)}\\par}\\vspace{3pt}\n` : '',
      `{\\small\\color{muted}${contactLine(basics, '\\enspace\\textbullet\\enspace')}\\par}\n\\end{minipage}\\par\\vspace{4pt}\n`
    ]
    for (const s of visible(sections)) {
      out.push(nonEmpty(s.title) ? `\n\\sect{${label(s.title)}}\n` : '\n\\closesect\\vspace{6pt}\n')
      if (s.kind === 'text') out.push(`${running(s.body)}\n`)
      else if (s.kind === 'entries')
        s.items.forEach((e, i) => {
          if (i) out.push(slim(s.items, i) ? '\\smallgap\n' : '\\gap\n')
          if (linkOnly(e))
            out.push(`\\spread{\\textbf{${esc(e.title)}}${nonEmpty(e.subtitle) ? ` {\\color{muted}· ${esc(e.subtitle)}}` : ''}}{\\small ${href(e.url, linkLabel(e))}}\n`)
          else {
            const h = headOf(e, '\\enspace\\textbullet\\enspace{}')
            if (h.title || h.date) out.push(`\\role{${h.title}}{${h.date}}\n`)
            if (h.subtitle) out.push(`\\org{${h.subtitle}}{${h.place}}\n`)
          }
          const bare = !i && ![e.title, e.subtitle, e.date, e.location, e.url].some(nonEmpty)
          out.push(bare ? '\\besidelabel\n' : '', bullets(e.bullets))
        })
      else if (s.kind === 'skills') out.push(skillTable(s.items, '[t]'))
      else out.push(runsOn(s.items) ? `${inlineList(s.items, '\\enspace\\textbullet\\enspace')}\\par\n` : `\\besidelabel\n${bullets(s.items.map((l) => l.text))}`)
    }
    out.push(blankPage(input.data), '\\closesect\n\\end{document}\n')
    return out.join('')
  }
}
