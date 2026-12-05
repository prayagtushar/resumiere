import type { Link } from '../types'
import type { TemplateRenderer } from './common'
import { bullets, esc, font, header, href, inline, linkLabel, nonEmpty, visible } from './common'
import type { Section } from '../types'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.42in,bottom=0.38in,left=0.48in,right=0.48in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage{paracol}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\newfontfamily\\heavy{Lato-Black.ttf}
% Icons straight from the Font Awesome 5 fonts: much faster than loading the fontawesome5
% package, which defines thousands of icon commands on every compile.
\\newfontfamily\\FAsolid{FontAwesome5Free-Solid-900.otf}
\\newfontfamily\\FAbrands{FontAwesome5Brands-Regular-400.otf}
% Icons are decoration: an empty ActualText makes PDF text extraction (ATS parsers) skip them.
\\newcommand{\\noextract}[1]{\\special{pdf:literal direct /Span <</ActualText ()>> BDC}#1\\special{pdf:literal direct EMC}}
\\newcommand{\\icAt}{\\noextract{{\\FAsolid\\symbol{"F1FA}}}}
\\newcommand{\\icPhone}{\\noextract{{\\FAsolid\\symbol{"F879}}}}
\\newcommand{\\icPin}{\\noextract{{\\FAsolid\\symbol{"F3C5}}}}
\\newcommand{\\icCalendar}{\\noextract{{\\FAsolid\\symbol{"F073}}}}
\\newcommand{\\icGlobe}{\\noextract{{\\FAsolid\\symbol{"F0AC}}}}
\\newcommand{\\icLink}{\\noextract{{\\FAsolid\\symbol{"F0C1}}}}
\\newcommand{\\icGithub}{\\noextract{{\\FAbrands\\symbol{"F09B}}}}
\\newcommand{\\icLinkedin}{\\noextract{{\\FAbrands\\symbol{"F0E1}}}}
\\definecolor{ink}{HTML}{1F2329}
\\definecolor{muted}{HTML}{4A4F57}
\\definecolor{navy}{HTML}{0B1F8C}
\\definecolor{link}{HTML}{D6246E}
\\definecolor{pill}{HTML}{C9CDD3}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlength{\\columnsep}{0.26in}
\\setlength{\\emergencystretch}{1.5em}
\\setlist[itemize]{leftmargin=1.0em,label={\\color{muted}\\textbullet},labelsep=.4em,itemsep=2pt,topsep=2pt,parsep=0pt,partopsep=0pt}
\\newcommand{\\sect}[1]{\\par\\addvspace{12pt}{\\color{navy}\\heavy\\fontsize{13.5}{15}\\selectfont\\MakeUppercase{#1}}\\par\\vspace{1.5pt}{\\color{navy}\\hrule height 1.5pt}\\vspace{4pt}}
\\newcommand{\\job}[1]{{\\fontsize{11.2}{13.2}\\selectfont #1}\\par\\vspace{.5pt}}
\\newcommand{\\org}[1]{{\\color{navy}\\bfseries #1}\\par\\vspace{1pt}}
\\newcommand{\\meta}[2]{{\\small\\color{muted}\\icCalendar\\enspace #1\\hfill\\icPin\\enspace #2}\\par\\vspace{1pt}}
\\newcommand{\\lnk}[2]{\\href{#1}{\\color{link}#2}}
% A boxed tag; text too wide for the column wraps inside the box instead of overflowing.
\\newsavebox{\\chipbox}
\\newcommand{\\chip}[1]{\\setlength{\\fboxsep}{1.8pt}\\sbox{\\chipbox}{\\color{ink}\\footnotesize #1}%
  \\ifdim\\wd\\chipbox>\\dimexpr\\linewidth-2\\fboxsep-2\\fboxrule\\relax
    {\\color{pill}\\fbox{\\parbox{\\dimexpr\\linewidth-2\\fboxsep-2\\fboxrule}{\\color{ink}\\footnotesize\\raggedright #1}}}%
  \\else{\\color{pill}\\fbox{\\usebox{\\chipbox}}}\\fi\\par\\vspace{4pt}}
\\newcommand{\\entrygap}{\\par\\vspace{9pt}}
\\newcommand{\\stack}[1]{{\\small\\color{muted}\\itshape #1}\\par\\vspace{1pt}}
`

function linkIcon(l: Link): string {
  const s = `${l.label} ${l.url}`.toLowerCase()
  if (s.includes('linkedin')) return '\\icLinkedin'
  if (s.includes('github')) return '\\icGithub'
  return '\\icGlobe'
}

function renderSection(s: Section): string {
  const out = [`\\sect{${esc(s.title)}}\n`]
  if (s.kind === 'text') out.push(`${inline(s.body)}\\par\n`)
  else if (s.kind === 'entries')
    s.items.forEach((e, i) => {
      if (i) out.push('\\entrygap\n')
      if (nonEmpty(e.url)) {
        out.push(`\\job{\\textbf{${esc(e.title)}}\\hfill\\lnk{${e.url.replace(/[\\{}%#]/g, (c) => '\\' + c)}}{\\small${/github/i.test(e.url) ? '\\icGithub' : '\\icLink'}\\ ${linkLabel(e)}}}\n`)
        if (nonEmpty(e.subtitle)) out.push(`\\stack{${esc(e.subtitle)}}\n`)
      } else {
        out.push(`\\job{${esc(e.title)}}\n`)
        if (nonEmpty(e.subtitle)) out.push(`\\org{${esc(e.subtitle)}}\n`)
        if (nonEmpty(e.date) || nonEmpty(e.location)) out.push(`\\meta{${esc(e.date)}}{${esc(e.location)}}\n`)
      }
      out.push(bullets(e.bullets))
    })
  else if (s.kind === 'skills')
    out.push(s.items.map((r) => `\\chip{\\textbf{${esc(r.label)}:} ${inline(r.value)}}\n`).join(''))
  else out.push(s.items.map((l) => `\\chip{${inline(l.text)}}\n`).join(''))
  return out.join('') + '\n'
}

export const twoColumn: TemplateRenderer = {
  id: 'two-column',
  render(input) {
    const { basics, sections } = input.data
    const shown = visible(sections)
    const contactParts: string[] = []
    if (nonEmpty(basics.email))
      contactParts.push(`{\\color{navy}\\icAt}\\,${href(`mailto:${basics.email}`, esc(basics.email))}`)
    if (nonEmpty(basics.phone)) contactParts.push(`{\\color{navy}\\icPhone}\\,${esc(basics.phone)}`)
    if (nonEmpty(basics.location)) contactParts.push(`{\\color{navy}\\icPin}\\,${esc(basics.location)}`)
    for (const l of basics.links)
      if (nonEmpty(l.url)) contactParts.push(`{\\color{navy}${linkIcon(l)}}\\,${href(l.url, esc(l.label || l.url))}`)

    return [
      header('Two-column template: experience and projects left, education and skills right.'),
      PREAMBLE(font(input, '\\setmainfont{Lato-Regular.ttf}[BoldFont=Lato-Bold.ttf,ItalicFont=Lato-Italic.ttf,BoldItalicFont=Lato-BoldItalic.ttf]')),
      '\n\\begin{document}\n\\color{ink}\n\\fontsize{10.4}{13.3}\\selectfont\\raggedright\n',
      `{\\heavy\\fontsize{24}{27}\\selectfont ${esc(basics.name.toUpperCase())}}\\par\n\\vspace{2pt}\n`,
      nonEmpty(basics.headline)
        ? `{\\color{navy}\\bfseries\\fontsize{12.5}{14}\\selectfont ${esc(basics.headline)}}\\par\n\\vspace{3pt}\n`
        : '',
      `{\\small\\bfseries\n${contactParts.join('\\hspace{1em}\n')}}\\par\n\\vspace{-6pt}\n\n`,
      '\\columnratio{0.62}\n\\begin{paracol}{2}\n',
      ...shown.filter((s) => s.column !== 'side').map(renderSection),
      '\\switchcolumn\n',
      ...shown.filter((s) => s.column === 'side').map(renderSection),
      '\\end{paracol}\n\\end{document}\n'
    ].join('')
  }
}
