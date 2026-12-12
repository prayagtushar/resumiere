import { snippetCompletion, type Completion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete'
import type { EditorView } from '@codemirror/view'

/** Commands a resume uses, with their arguments as snippet fields. Written
 *  without the backslash: completion starts after the one already typed. */
const COMMON = new Set(['textbf', 'textit', 'emph', 'href', 'item', 'begin', 'section'])

const COMMANDS: [string, string, string][] = [
  ['textbf', 'textbf{${}}', 'Bold'],
  ['textit', 'textit{${}}', 'Italic'],
  ['emph', 'emph{${}}', 'Emphasis'],
  ['underline', 'underline{${}}', 'Underline'],
  ['textsc', 'textsc{${}}', 'Small caps'],
  ['texttt', 'texttt{${}}', 'Monospace'],
  ['href', 'href{${url}}{${text}}', 'Link'],
  ['url', 'url{${}}', 'Link shown as its address'],
  ['section', 'section{${}}', 'Section heading'],
  ['section*', 'section*{${}}', 'Section heading, unnumbered'],
  ['subsection', 'subsection{${}}', 'Subheading'],
  ['item', 'item ${}', 'List item'],
  ['begin', 'begin{${}}', 'Start an environment'],
  ['textcolor', 'textcolor{${colour}}{${text}}', 'Coloured text'],
  ['color', 'color{${}}', 'Colour from here on'],
  ['fontsize', 'fontsize{${size}}{${leading}}\\selectfont', 'Font size and line spacing'],
  ['vspace', 'vspace{${4pt}}', 'Vertical space'],
  ['hspace', 'hspace{${1em}}', 'Horizontal space'],
  ['hfill', 'hfill', 'Push what follows to the right'],
  ['vfill', 'vfill', 'Push what follows down'],
  ['newline', 'newline', 'Line break'],
  ['par', 'par', 'End the paragraph'],
  ['noindent', 'noindent', 'No first-line indent'],
  ['centering', 'centering', 'Centre from here on'],
  ['raggedright', 'raggedright', 'Left-align without justifying'],
  ['small', 'small', 'Smaller text'],
  ['footnotesize', 'footnotesize', 'Smaller still'],
  ['large', 'large', 'Larger text'],
  ['Large', 'Large', 'Larger still'],
  ['LARGE', 'LARGE', 'Very large'],
  ['huge', 'huge', 'Huge'],
  ['textbar', 'textbar{}', 'Vertical bar |'],
  ['textbullet', 'textbullet{}', 'Bullet •'],
  ['quad', 'quad', 'Wide space'],
  ['enspace', 'enspace', 'Half-wide space'],
  ['smallskip', 'smallskip', 'Small vertical gap'],
  ['medskip', 'medskip', 'Medium vertical gap'],
  ['bigskip', 'bigskip', 'Large vertical gap'],
  ['newpage', 'newpage', 'Start a new page'],
  ['ldots', 'ldots', 'Ellipsis …'],
  ['today', 'today', 'Today’s date'],
  ['usepackage', 'usepackage{${}}', 'Load a package'],
  ['setmainfont', 'setmainfont{${}}', 'Main font (fontspec)'],
  ['newcommand', 'newcommand{\\${name}}{${}}', 'Define a command']
]

const ENVIRONMENTS = ['itemize', 'enumerate', 'description', 'center', 'flushleft', 'flushright', 'tabular', 'tabularx', 'minipage', 'multicols', 'quote', 'document']

/** Commands and environments the document defines itself (\newcommand, \def,
 *  \newfontfamily, \newenvironment), so a template's own macros are offered too. */
function defined(doc: string): { commands: Completion[]; environments: string[] } {
  const commands: Completion[] = []
  const seen = new Set(COMMANDS.map((c) => c[0]))
  for (const m of doc.matchAll(/\\(?:(?:re)?newcommand|providecommand|DeclareRobustCommand)\*?\s*\{?\\([a-zA-Z@]+)\}?\s*(?:\[(\d)\])?/g)) {
    if (seen.has(m[1]) || m[1].includes('@')) continue
    seen.add(m[1])
    const n = Number(m[2] ?? 0)
    commands.push(snippetCompletion(m[1] + Array.from({ length: n }, () => '{${}}').join(''), { label: '\\' + m[1], detail: n ? `${n} argument${n > 1 ? 's' : ''}` : undefined, info: 'Defined in this document', boost: 3 }))
  }
  for (const m of doc.matchAll(/\\(?:def|let|newfontfamily|newlength|newsavebox)\s*\\([a-zA-Z]+)/g)) {
    if (seen.has(m[1])) continue
    seen.add(m[1])
    commands.push({ label: '\\' + m[1], apply: m[1], info: 'Defined in this document' })
  }
  const environments = [...new Set([...doc.matchAll(/\\(?:re)?newenvironment\{([^}]+)\}/g)].map((m) => m[1]))]
  return { commands, environments }
}

/** Inserts \begin{name} … \end{name} with the cursor inside, replacing the }
 *  that bracket auto-close already typed. Lists start with an \item. */
function environment(name: string): Completion {
  return {
    label: name,
    type: 'type',
    apply(view: EditorView, _c: Completion, from: number, to: number) {
      const end = view.state.sliceDoc(to, to + 1) === '}' ? to + 1 : to
      const indent = /^\s*/.exec(view.state.doc.lineAt(from).text)![0]
      const item = name === 'itemize' || name === 'enumerate' ? '\\item ' : name === 'description' ? '\\item[] ' : ''
      const head = `${name}}\n${indent}  ${item}`
      view.dispatch({ changes: { from, to: end, insert: `${head}\n${indent}\\end{${name}}` }, selection: { anchor: from + head.length } })
    }
  }
}

/** The environment opened most recently and not yet closed above the cursor. */
function openEnvironment(before: string): string | null {
  const stack: string[] = []
  for (const m of before.matchAll(/\\(begin|end)\{([^}]+)\}/g)) {
    if (m[1] === 'begin') stack.push(m[2])
    else if (stack[stack.length - 1] === m[2]) stack.pop()
  }
  return stack.pop() ?? null
}

export function texCompletions(ctx: CompletionContext): CompletionResult | null {
  // Inside a % comment a backslash is just text.
  const line = ctx.state.doc.lineAt(ctx.pos)
  if (/(?<!\\)%/.test(line.text.slice(0, ctx.pos - line.from))) return null
  const env = ctx.matchBefore(/\\(begin|end)\{[a-zA-Z*]*/)
  if (env) {
    const from = env.from + env.text.indexOf('{') + 1
    const doc = ctx.state.doc.toString()
    if (env.text.startsWith('\\end')) {
      const open = openEnvironment(doc.slice(0, env.from))
      return open ? { from, options: [{ label: open, apply: open, type: 'type' }], validFor: /^[a-zA-Z*]*$/ } : null
    }
    const names = [...new Set([...ENVIRONMENTS, ...defined(doc).environments])]
    return { from, options: names.map(environment), validFor: /^[a-zA-Z*]*$/ }
  }
  // Only after a backslash: plain prose never pops a list. \\ (line break) doesn't count.
  const cmd = ctx.matchBefore(/(?<!\\)\\[a-zA-Z*]*/)
  if (!cmd || (cmd.text === '\\' && !ctx.explicit && ctx.state.sliceDoc(cmd.from - 1, cmd.from) === '\\')) return null
  const own = defined(ctx.state.doc.toString()).commands
  // The commands people type most come first: \textb is \textbf before \textbar.
  const options = [...COMMANDS.map(([label, tpl, info]) => snippetCompletion(tpl, { label: '\\' + label, info, boost: COMMON.has(label) ? 2 : 0 })), ...own]
  return { from: cmd.from + 1, options: options.map((o) => ({ ...o, label: o.label.slice(1), displayLabel: o.label })), validFor: /^[a-zA-Z*]*$/ }
}
