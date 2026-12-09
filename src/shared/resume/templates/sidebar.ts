import type { Section } from '../types'
import type { TemplateRenderer } from './common'
import { RFLUSH, breakable, bullets, esc, font, href, inline, linkLabel, nonEmpty, skillText, visible } from './common'
import { prettyUrl } from '../tex'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.45in,bottom=0.4in,left=0.35in,right=0.5in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage{paracol}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\newfontfamily\\semibold{SourceSansPro-Semibold.otf}
\\definecolor{panel}{HTML}{EDF1F5}
\\definecolor{accent}{HTML}{1E4E79}
\\definecolor{muted}{HTML}{56606C}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\setlength{\\columnsep}{0.45in}
\\setlength{\\emergencystretch}{1.5em}
\\setlist[itemize]{leftmargin=1em,label={\\color{accent}\\textbullet},labelsep=.4em,itemsep=1.5pt,topsep=2pt,parsep=0pt,partopsep=0pt}
${RFLUSH}
\\newcommand{\\sect}[1]{\\par\\addvspace{11pt}\\rneed{4\\baselineskip}{\\color{accent}\\semibold\\fontsize{11.5}{13}\\selectfont\\MakeUppercase{#1}}\\par\\nobreak\\vspace{2pt}\\nobreak{\\color{accent}\\hrule height .8pt}\\nobreak\\vspace{5pt}}
\\newcommand{\\sidesect}[1]{\\par\\addvspace{13pt}{\\color{accent}\\semibold\\fontsize{10}{12}\\selectfont\\MakeUppercase{#1}}\\par\\vspace{4pt}}
\\newcommand{\\entry}[2]{{\\semibold\\fontsize{10.8}{13}\\selectfont #1}\\rflush{\\color{muted}\\small #2}}
\\newcommand{\\org}[2]{{\\color{accent}#1}\\rflush{\\color{muted}\\small #2}}
\\newcommand{\\gap}{\\par\\vspace{7pt}\\rneed{3\\baselineskip}}
\\columnratio{0.3}
% The tinted panel runs from the paper edge to the middle of the column gap.
\\AddToHook{shipout/background}{\\put(0,-\\paperheight){\\color{panel}\\rule{\\dimexpr1in+\\hoffset+\\oddsidemargin+0.3\\textwidth+0.2\\columnsep\\relax}{\\paperheight}}}
`

function side(s: Section): string {
  const out = [`${nonEmpty(s.title) ? `\\sidesect{${esc(s.title)}}` : '\\par\\vspace{6pt}'}\n{\\small\n`]
  if (s.kind === 'text') out.push(`${inline(s.body)}\\par\n`)
  else if (s.kind === 'entries')
    s.items.forEach((e, i) => {
      if (i) out.push('\\vspace{6pt}\n')
      if (nonEmpty(e.title)) out.push(`{\\semibold ${esc(e.title)}}\\par\n`)
      if (nonEmpty(e.subtitle)) out.push(`${esc(e.subtitle)}\\par\n`)
      const meta = [e.date, e.location].filter(nonEmpty).map(esc).join(', ')
      if (meta) out.push(`{\\color{muted}${meta}}\\par\n`)
      if (nonEmpty(e.url)) out.push(`{\\color{accent}${href(e.url, breakable(nonEmpty(e.urlLabel) ? e.urlLabel : prettyUrl(e.url)))}}\\par\n`)
      out.push(bullets(e.bullets))
    })
  else if (s.kind === 'skills')
    out.push(s.items.map((r) => (nonEmpty(r.label) ? `{\\semibold ${esc(r.label)}}\\par\n` : '') + (nonEmpty(r.value) ? `${inline(r.value)}\\par\n` : '') + '\\vspace{4pt}\n').join(''))
  else out.push(s.items.map((l) => `${inline(l.text)}\\par\\vspace{2pt}\n`).join(''))
  return out.join('') + '}\n'
}

function main(s: Section): string {
  const out = [`${nonEmpty(s.title) ? `\\sect{${esc(s.title)}}` : '\\par\\vspace{6pt}'}\n`]
  if (s.kind === 'text') out.push(`${inline(s.body)}\\par\n`)
  else if (s.kind === 'entries')
    s.items.forEach((e, i) => {
      if (i) out.push('\\gap\n')
      out.push(`\\entry{${esc(e.title)}}{${esc(e.date)}}\n`)
      const right = nonEmpty(e.url) ? href(e.url, linkLabel(e)) : esc(e.location)
      if (nonEmpty(e.subtitle) || nonEmpty(right)) out.push(`\\org{${esc(e.subtitle)}}{${right}}\n`)
      out.push(bullets(e.bullets))
    })
  else if (s.kind === 'skills') out.push(s.items.map((r) => `${skillText(r, (x) => `{\\semibold ${x}}`)}\\par\\vspace{2pt}\n`).join(''))
  else out.push(bullets(s.items.map((l) => l.text)))
  return out.join('')
}

/** The panel is about 1.9in wide: shrink the name until its longest word fits. */
function nameSize(name: string): number {
  const longest = Math.max(...name.split(/[\s-]+/).map((w) => [...w].length))
  return Math.max(9, Math.min(21, Math.floor(230 / Math.max(1, longest))))
}

export const sidebar: TemplateRenderer = {
  id: 'sidebar',
  render(input) {
    const { basics, sections } = input.data
    const shown = visible(sections)
    const contact = [
      nonEmpty(basics.email) ? href(`mailto:${basics.email}`, breakable(basics.email)) : '',
      nonEmpty(basics.phone) ? esc(basics.phone) : '',
      nonEmpty(basics.location) ? esc(basics.location) : '',
      ...basics.links.filter((l) => nonEmpty(l.url)).map((l) => href(l.url, breakable(prettyUrl(l.url))))
    ].filter(Boolean)
    const out = [
      PREAMBLE(font(input, '\\setmainfont{SourceSansPro-Regular.otf}[BoldFont=SourceSansPro-Bold.otf,ItalicFont=SourceSansPro-RegularIt.otf,BoldItalicFont=SourceSansPro-BoldIt.otf]')),
      '\n\\begin{document}\n\\fontsize{10.3}{13}\\selectfont\\raggedright\n\\begin{paracol}{2}\n',
      nonEmpty(basics.name) ? `{\\semibold\\fontsize{${nameSize(basics.name)}}{${nameSize(basics.name) + 3}}\\selectfont ${esc(basics.name).replace(/-/g, '-\\allowbreak{}')}}\\par\\vspace{5pt}\n` : '',
      nonEmpty(basics.headline) ? `{\\color{accent}\\fontsize{11.5}{14}\\selectfont ${esc(basics.headline)}}\\par\n` : '',
      contact.length ? `\\sidesect{Contact}\n{\\small\n${contact.map((c) => `${c}\\par\\vspace{2pt}\n`).join('')}}\n` : '',
      ...shown.filter((s) => s.column === 'side').map(side),
      // A completely blank resume still needs one box to make a page.
      !nonEmpty(basics.name) && !nonEmpty(basics.headline) && !contact.length && !shown.length ? '\\null\n' : '',
      '\\switchcolumn\n',
      ...shown.filter((s) => s.column !== 'side').map(main),
      '\\end{paracol}\n\\end{document}\n'
    ]
    return out.join('')
  }
}
