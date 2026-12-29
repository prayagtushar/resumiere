import type { Entry, Link, Section } from '../types'
import type { TemplateRenderer } from './common'
import { SPREAD, blankPage, bullets, esc, font, href, inline, linkLabel, nonEmpty, running, skillText, slim, visible, whole } from './common'
import { escUrl, linkTo, prettyUrl } from '../tex'

const PREAMBLE = (fontLine: string): string => `\\documentclass[10pt,letterpaper]{article}
\\usepackage[top=0.42in,bottom=0.38in,left=0.48in,right=0.48in]{geometry}
\\usepackage{fontspec}
\\usepackage{xcolor}
\\usepackage{enumitem}
\\usepackage{paracol}
\\usepackage[hidelinks]{hyperref}
${fontLine}
\\newfontfamily\\heavy{Lato-Black.ttf}
% Icons are drawn as shapes (Font Awesome 5 Free outlines, CC BY 4.0), not text, so
% a parser reading the PDF sees “lina@…”, never a stray letter in front of it.
\\makeatletter
\\newcommand{\\rbicon}[2]{\\leavevmode\\begingroup\\edef\\rbs{\\strip@pt\\dimexpr\\f@size pt/1000\\relax}\\hbox to #1\\dimexpr\\f@size pt/1000\\relax{\\special{pdf:literal q \\rbs\\space 0 0 \\rbs\\space 0 0 cm #2 f Q}\\hss}\\endgroup}
\\makeatother
\\newcommand{\\icAt}{\\rbicon{1000}{500 859 m 232 859 16 643 16 375 c 16 107 232 -109 500 -109 c 594 -109 686 -82 764 -31 c 787 -16 793 16 775 38 c 755 63 l 740 81 714 86 694 73 c 636 36 569 16 500 16 c 302 16 141 177 141 375 c 141 573 302 734 500 734 c 696 734 859 622 859 422 c 859 346 818 266 746 258 c 712 259 712 283 719 317 c 765 554 l 771 583 748 609 719 609 c 631 609 l 617 609 606 599 605 586 c 576 621 526 628 488 628 c 342 628 219 506 219 332 c 219 204 290 126 406 126 c 459 126 519 157 553 201 c 572 134 632 134 691 134 c 904 134 984 274 984 422 c 984 688 770 859 500 859 c h 458 265 m 415 265 387 295 387 344 c 387 432 448 486 502 486 c 546 486 571 457 571 407 c 571 319 505 265 458 265 c h}}
\\newcommand{\\icPhone}{\\rbicon{1000}{971 168 m 753 262 l 747 264 741 266 734 266 c 719 266 707 260 698 249 c 601 130 l 449 202 327 324 255 476 c 373 573 l 384 582 391 595 391 610 c 391 617 389 622 387 628 c 293 847 l 286 864 269 875 250 875 c 246 875 242 875 239 874 c 36 827 l 15 822 0 803 0 781 c 0 280 406 -125 906 -125 c 928 -125 947 -110 952 -89 c 999 114 l 1000 117 1000 121 1000 125 c 1000 144 988 161 971 168 c h}}
\\newcommand{\\icPin}{\\rbicon{750}{336 -105 m 355 -132 395 -132 414 -105 c 698 306 750 349 750 500 c 750 707 582 875 375 875 c 168 875 0 707 0 500 c 0 349 52 306 336 -105 c h 375 344 m 289 344 219 414 219 500 c 219 586 289 656 375 656 c 461 656 531 586 531 500 c 531 414 461 344 375 344 c h}}
\\newcommand{\\icCalendar}{\\rbicon{875}{0 -31 m 0 -83 42 -125 94 -125 c 781 -125 l 833 -125 875 -83 875 -31 c 875 500 l 0 500 l h 625 352 m 625 365 635 375 648 375 c 727 375 l 740 375 750 365 750 352 c 750 273 l 750 260 740 250 727 250 c 648 250 l 635 250 625 260 625 273 c h 625 102 m 625 115 635 125 648 125 c 727 125 l 740 125 750 115 750 102 c 750 23 l 750 10 740 0 727 0 c 648 0 l 635 0 625 10 625 23 c h 375 352 m 375 365 385 375 398 375 c 477 375 l 490 375 500 365 500 352 c 500 273 l 500 260 490 250 477 250 c 398 250 l 385 250 375 260 375 273 c h 375 102 m 375 115 385 125 398 125 c 477 125 l 490 125 500 115 500 102 c 500 23 l 500 10 490 0 477 0 c 398 0 l 385 0 375 10 375 23 c h 125 352 m 125 365 135 375 148 375 c 227 375 l 240 375 250 365 250 352 c 250 273 l 250 260 240 250 227 250 c 148 250 l 135 250 125 260 125 273 c h 125 102 m 125 115 135 125 148 125 c 227 125 l 240 125 250 115 250 102 c 250 23 l 250 10 240 0 227 0 c 148 0 l 135 0 125 10 125 23 c h 781 750 m 688 750 l 688 844 l 688 861 673 875 656 875 c 594 875 l 577 875 562 861 562 844 c 562 750 l 312 750 l 312 844 l 312 861 298 875 281 875 c 219 875 l 202 875 188 861 188 844 c 188 750 l 94 750 l 42 750 0 708 0 656 c 0 562 l 875 562 l 875 656 l 875 708 833 750 781 750 c h}}
\\newcommand{\\icGlobe}{\\rbicon{968}{657 562 m 629 736 562 859 484 859 c 406 859 340 736 312 562 c h 297 375 m 297 332 299 290 303 250 c 665 250 l 669 290 672 332 672 375 c 672 418 669 460 665 500 c 303 500 l 299 460 297 418 297 375 c h 931 562 m 875 695 762 798 622 839 c 670 773 703 673 720 562 c h 346 839 m 207 798 94 695 38 562 c 249 562 l 266 673 298 773 346 839 c h 952 500 m 728 500 l 732 459 734 417 734 375 c 734 333 732 291 728 250 c 952 250 l 963 290 969 332 969 375 c 969 418 963 460 952 500 c h 234 375 m 234 417 237 459 241 500 c 17 500 l 6 460 0 418 0 375 c 0 332 6 290 17 250 c 241 250 l 237 291 234 333 234 375 c h 312 188 m 340 14 406 -109 484 -109 c 562 -109 629 14 657 188 c h 623 -89 m 762 -48 875 55 931 188 c 720 188 l 703 77 671 -23 623 -89 c h 38 188 m 94 55 206 -48 346 -89 c 298 -23 266 77 249 188 c h}}
\\newcommand{\\icLink}{\\rbicon{1000}{638 513 m 626 525 612 536 598 546 c 585 555 569 554 558 543 c 517 502 l 501 486 493 465 494 444 c 494 434 499 424 507 419 c 513 415 520 409 527 402 c 582 347 582 259 527 204 c 396 72 l 341 17 251 17 196 73 c 142 128 144 217 199 272 c 224 298 l 232 306 236 319 232 330 c 221 364 214 398 213 433 c 212 460 178 473 159 454 c 87 382 l -29 266 -29 78 87 -38 c 203 -154 391 -154 507 -38 c 638 93 l 639 94 l 753 209 755 396 638 513 c h 913 788 m 797 904 609 904 493 788 c 362 657 l 361 656 l 247 541 245 354 362 237 c 374 225 388 214 402 204 c 415 195 431 196 442 207 c 483 248 l 499 264 507 285 506 306 c 506 316 501 326 493 331 c 487 335 480 341 473 348 c 418 403 418 491 473 546 c 604 678 l 659 733 749 733 804 677 c 858 622 856 533 801 478 c 776 452 l 768 444 764 431 768 420 c 779 386 786 352 787 317 c 788 290 822 277 841 296 c 913 368 l 1029 484 1029 672 913 788 c h}}
\\newcommand{\\icGithub}{\\rbicon{968}{324 99 m 324 103 319 107 313 106 c 307 106 303 103 303 99 c 303 95 308 91 314 92 c 320 92 324 95 324 99 c h 263 108 m 262 104 266 99 272 98 c 277 96 283 98 284 102 c 285 106 281 110 275 112 c 270 113 264 112 263 108 c h 350 111 m 344 110 340 105 341 101 c 342 97 346 95 352 96 c 358 97 362 101 361 105 c 360 109 356 112 350 111 c h 478 859 m 207 859 0 654 0 383 c 0 166 136 -19 331 -84 c 356 -88 365 -74 365 -61 c 365 -49 364 18 364 59 c 364 59 228 30 199 117 c 199 117 177 174 145 189 c 145 189 100 220 148 219 c 148 219 196 215 223 169 c 266 94 337 115 365 128 c 369 159 383 181 397 194 c 288 206 177 221 177 409 c 177 463 192 490 223 524 c 218 537 202 589 229 657 c 270 670 363 604 363 604 c 402 615 444 621 486 621 c 528 621 570 615 609 604 c 609 604 702 670 743 657 c 770 589 753 537 748 524 c 779 489 799 463 799 409 c 799 221 684 206 575 194 c 593 179 608 149 608 103 c 608 37 607 -44 607 -60 c 607 -73 616 -88 641 -84 c 836 -19 969 166 969 383 c 969 654 749 859 478 859 c h 190 186 m 187 184 188 180 191 176 c 194 173 198 171 201 174 c 204 176 203 180 200 184 c 197 187 193 189 190 186 c h 169 202 m 168 199 169 196 173 194 c 176 192 181 192 182 195 c 183 198 181 201 177 203 c 173 204 170 204 169 202 c h 232 132 m 229 129 231 124 235 120 c 239 116 244 115 247 118 c 250 121 249 126 245 130 c 241 134 235 135 232 132 c h 210 161 m 207 159 207 153 210 149 c 213 145 218 143 221 145 c 224 148 224 153 221 157 c 218 161 213 164 210 161 c h}}
\\newcommand{\\icLinkedin}{\\rbicon{875}{196 0 m 196 584 l 14 584 l 14 0 l h 105 664 m 163 664 210 712 210 770 c 210 828 163 875 105 875 c 47 875 0 828 0 770 c 0 712 47 664 105 664 c h 875 0 m 875 321 l 875 478 842 599 658 599 c 570 599 510 550 486 504 c 483 504 l 483 584 l 309 584 l 309 0 l 491 0 l 491 289 l 491 365 505 439 599 439 c 692 439 694 352 694 284 c 694 0 l h}}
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
\\setlist[itemize]{leftmargin=1.0em,label={\\color{muted}\\textbullet},labelsep=.4em,itemsep=1.5pt,topsep=2pt,parsep=0pt,partopsep=0pt,beginpenalty=10000}
${SPREAD}
\\newcommand{\\contact}[2]{{\\color{navy}#1}\\hspace{.35em}#2}
\\newcommand{\\sect}[1]{\\par\\addvspace{10pt}\\rneed{4\\baselineskip}{\\color{navy}\\heavy\\fontsize{13}{15}\\selectfont\\MakeUppercase{#1}\\par}\\nobreak\\vspace{2.5pt}\\nobreak{\\color{navy}\\hrule height 1.5pt}\\nobreak\\vspace{4pt}}
\\newcommand{\\job}[1]{{\\fontsize{11.2}{13.2}\\selectfont #1}}
\\newcommand{\\org}[1]{{\\color{navy}\\bfseries #1}}
\\newcommand{\\stack}[1]{{\\small\\color{muted}\\itshape #1}}
\\newcommand{\\meta}[1]{{\\small\\color{muted}#1}}
% A date and a town too long for one line of the narrow column take one each.
\\newcommand{\\when}[2]{\\par\\sbox\\spreadl{#1}\\sbox\\spreadr{#2}\\ifdim\\dimexpr\\wd\\spreadl+\\wd\\spreadr+1em\\relax>\\linewidth\\ifdim\\wd\\spreadl>0pt\\spread{#1}{}\\fi\\ifdim\\wd\\spreadr>0pt\\spread{#2}{}\\fi\\else\\spread{#1}{#2}\\fi}
\\newcommand{\\lnk}[2]{\\href{#1}{\\small\\color{link}#2}}
\\newsavebox{\\chipbox}
\\newcommand{\\chip}[1]{{\\setlength{\\fboxsep}{1.8pt}\\sbox{\\chipbox}{\\color{pill}\\fbox{\\color{ink}\\small #1}}\\ifdim\\wd\\chipbox>\\linewidth{\\small #1}\\else\\usebox{\\chipbox}\\fi}}
\\newcommand{\\gap}{\\par\\vspace{7pt}\\rneed{3\\baselineskip}}
\\newcommand{\\smallgap}{\\par\\vspace{4pt}\\rneed{2\\baselineskip}}
`

const dateOf = (e: Entry): string => (nonEmpty(e.date) ? `\\meta{\\icCalendar\\enspace ${esc(e.date)}}` : '')
const placeOf = (e: Entry): string => (nonEmpty(e.location) ? `\\meta{\\icPin\\enspace ${esc(e.location)}}` : '')
function linkOf(e: Entry): string {
  if (!nonEmpty(e.url)) return ''
  const to = linkTo(e.url)
  return to ? `\\lnk{${escUrl(to)}}{${/github/i.test(e.url) ? '\\icGithub' : '\\icLink'}\\ ${linkLabel(e)}}` : linkLabel(e)
}

/** The lines at the top of an entry, each a left and a right half. In a column the date and
 *  place get a line of their own; a page-wide line has room for them beside the title. */
function heading(e: Entry, wide: boolean): string {
  const title = nonEmpty(e.title) ? `\\job{${nonEmpty(e.url) ? `\\textbf{${esc(e.title)}}` : esc(e.title)}}` : ''
  const sub = nonEmpty(e.subtitle) ? `\\${nonEmpty(e.url) ? 'stack' : 'org'}{${esc(e.subtitle)}}` : ''
  const row = (left: string, right: string, how = 'spread'): string => (left || right ? `\\${how}{${left}}{${right}}\n` : '')
  if (!wide) return row(title, linkOf(e)) + row(sub, '') + row(dateOf(e), placeOf(e), 'when')
  const right = [linkOf(e), placeOf(e), dateOf(e)].filter(Boolean)
  const [first, second] = title ? [title, sub] : [sub, '']
  return second ? row(first, right.pop() ?? '') + row(second, right.join('\\quad ')) : row(first, right.join('\\quad '))
}

function linkIcon(l: Link): string {
  const s = `${l.label} ${l.url}`.toLowerCase()
  if (s.includes('linkedin')) return '\\icLinkedin'
  if (s.includes('github')) return '\\icGithub'
  return '\\icGlobe'
}

/** Boxed one after the other while they are short; sentences read better as bullets. */
const chips = (items: string[]): string => `{\\lineskiplimit=4pt\\lineskip=4pt\n${items.map((t) => `\\chip{${t}}`).join('\\hspace{5pt}\n')}\\par}\n`

function renderSection(s: Section, wide: boolean): string {
  const out = [`${nonEmpty(s.title) ? `\\sect{${esc(s.title)}}` : '\\par\\vspace{6pt}'}\n`]
  // What fits on one line of a boxed row: the right column is about 2.9in wide.
  const room = s.column === 'side' ? 42 : 60
  if (s.kind === 'text') out.push(`${running(s.body)}\\par\n`)
  else if (s.kind === 'entries')
    s.items.forEach((e, i) => {
      if (i) out.push(slim(s.items, i) ? '\\smallgap\n' : '\\gap\n')
      out.push(heading(e, wide), bullets(e.bullets))
    })
  else if (s.kind === 'skills')
    out.push(
      wide || s.items.some((r) => r.label.length + r.value.length > room)
        ? s.items.map((r) => `${skillText(r)}\\par\\vspace{2pt}\n`).join('')
        : s.items.map((r) => chips([skillText(r)])).join('\\vspace{4pt}\n')
    )
  else out.push(s.items.every((l) => l.text.length <= room) ? chips(s.items.map((l) => inline(l.text))) : bullets(s.items.map((l) => l.text)))
  return out.join('') + '\n'
}

export const twoColumn: TemplateRenderer = {
  id: 'two-column',
  render(input) {
    const { basics, sections } = input.data
    const shown = visible(sections)
    // Nothing in the right column: use the full width rather than leave it blank.
    const wide = !shown.some((s) => s.column === 'side')
    const contact = (icon: string, tex: string, text: string): string => whole(`\\contact{${icon}}{${tex}}`, text)
    const contactParts: string[] = []
    if (nonEmpty(basics.email)) contactParts.push(contact('\\icAt', href(`mailto:${basics.email}`, esc(basics.email)), basics.email))
    if (nonEmpty(basics.phone)) contactParts.push(contact('\\icPhone', esc(basics.phone), basics.phone))
    if (nonEmpty(basics.location)) contactParts.push(contact('\\icPin', esc(basics.location), basics.location))
    for (const l of basics.links)
      if (nonEmpty(l.url)) contactParts.push(contact(linkIcon(l), href(l.url, esc(prettyUrl(l.url))), prettyUrl(l.url)))

    return [
      PREAMBLE(font(input, '\\setmainfont{Lato-Regular.ttf}[BoldFont=Lato-Bold.ttf,ItalicFont=Lato-Italic.ttf,BoldItalicFont=Lato-BoldItalic.ttf]')),
      '\n\\begin{document}\n\\color{ink}\n\\fontsize{10.4}{13}\\selectfont\\raggedright\n',
      nonEmpty(basics.name) ? `{\\heavy\\fontsize{24}{27}\\selectfont ${esc(basics.name.toUpperCase())}\\par}\\vspace{2pt}\n` : '',
      nonEmpty(basics.headline) ? `{\\color{navy}\\bfseries\\fontsize{12.5}{14}\\selectfont ${esc(basics.headline)}\\par}\\vspace{3pt}\n` : '',
      `{\\small\\bfseries\n${contactParts.join('\\hspace{1.2em}\n')}\\par}\n`,
      ...(wide
        ? shown.map((s) => renderSection(s, true))
        : [
            '\\columnratio{0.62}\n\\begin{paracol}{2}\n',
            ...shown.filter((s) => s.column !== 'side').map((s) => renderSection(s, false)),
            '\\switchcolumn\n',
            ...shown.filter((s) => s.column === 'side').map((s) => renderSection(s, false)),
            '\\end{paracol}\n'
          ]),
      blankPage(input.data),
      '\\end{document}\n'
    ].join('')
  }
}
