/** Pasted text brings the line breaks of a narrower page along. What somebody typed on lines of its own keeps them. */

/** "- Led a team of 4", "2) Night shifts": a line of its own, whatever stands above it. */
const ITEM = /^(?:[-–—•*·▪◦‣]\s|\d{1,2}[.)]\s)/
/** Nobody stops a long line there: "…the shops in Leeds, York and". */
const OPEN = /(?:[,&]|\b(?:an?|and|as|at|by|for|from|in|into|its|my|of|on|or|our|than|that|the|their|to|which|while|with))$/i
/** Nor a short one here, as somebody might at "What I can help with". */
const NEVER = /\b(?:an?|and|its|my|or|our|than|the|their)$/i
/** Nor does a line of its own begin like that. "A calm voice" can be one. */
const JOINS = /^(?:and|or|but|nor|of|to|in|on|at|as|by|for|from|with|into|than|that|which|who|whose|where|while)\b/
/** "With kind regards,": the name goes below. */
const SIGNS = /\b(?:regards|sincerely|faithfully|truly|wishes|thanks|hearing from you)\b[^.!?]*,$/i
/** "sam@mail.example", "www.sam.example" */
const ADDRESS = /^(?:\S+@\S|\S+\.\p{L}{2,}(?:[/\s]|$))/u
/** About how much room a text takes in print: a W has that of three l. */
const room = (t: string): number => t.length + 0.4 * ((t.match(/[A-Zmw@%&]/g)?.length ?? 0) - (t.match(/[ijlftrI .,;:!'’()/-]/g)?.length ?? 0))

function unwrapped(p: string): string {
  const lines = p.split('\n').map((l) => l.trim())
  const last = lines.length - 1
  const most = (size: (l: string) => number): number => lines.reduce((n, l) => Math.max(n, size(l)), 0)
  const [widest, broadest] = [most((l) => l.length), most(room)]
  const long = (i: number): boolean => lines[i].length >= 50
  const ends = (i: number): boolean => /[.!?:;]$/.test(lines[i])
  /** The next word had no room there. So it is with every line of a text that was cut, and with some that somebody ended. */
  const full = (i: number): boolean => {
    const more = `${lines[i]} ${lines[i + 1].split(' ')[0]}`
    return more.length > widest || room(more) > broadest * 0.97
  }
  const open = (i: number): boolean => (long(i) && OPEN.test(lines[i])) || (lines[i].length >= 20 && full(i) && NEVER.test(lines[i]))

  /** A small letter goes on with a sentence. It says nothing where somebody does without capitals, or names one thing below the
   *  other: "What I can bring:", "stock control". */
  const small = (i: number): boolean => /^\p{Ll}/u.test(lines[i]) && !ADDRESS.test(lines[i])
  const list = lines.findIndex((l) => l.endsWith(':'))
  const plain = (i: number): boolean => small(0) || (list >= 0 && i > list)
  const all = lines.every((_, i) => i === last || full(i))
  /** "to finish my degree", "to work in intensive care": two things, and not one that goes on. */
  const like = (i: number): boolean => !all && small(i) && !long(i) && lines.some((l, j) => j !== i && small(j) && !long(j) && l.split(' ')[0] === lines[i].split(' ')[0])
  /** So is what comes below "I can help:", where that begins with "at" or "with" itself. */
  const listed = (i: number): boolean => list >= 0 && i > list + 1 && JOINS.test(lines[list + 1])
  const thing = (i: number): boolean => i > 0 && (like(i) || listed(i))
  const goesOn = (i: number): boolean => small(i) && (!plain(i) || JOINS.test(lines[i])) && !(thing(i) || (like(i - 1) && !long(i - 1)))

  /** Three lines can be three facts. Cut from one text, one of them begins in the middle of it. */
  const three = last === 2 && !small(0) && ((long(0) && long(1) && (small(1) || small(2))) || (small(1) && small(2) && Math.min(lines[0].length, lines[1].length) > 43))
  /** Sentences, and not a few things below "My skills are". */
  const prose =
    (all && (last > 2 || (last === 1 && long(0)) || three)) ||
    lines.some((l, i) => /\p{Ll}{2}[.!?](?:$| \p{L})/u.test(l) || (i > 0 && (open(i - 1) || (goesOn(i) && !ends(i - 1) && JOINS.test(l)))))
  /** Lines that stop in mid-sentence, and only for want of room. */
  const stops = lines.filter((l, i) => i > 0 && !ITEM.test(l) && full(i - 1) && (open(i - 1) || (goesOn(i) && !ends(i - 1)))).length
  const said = plain(last) && lines.some((l) => /\p{Ll}{3}[.!?] \p{Ll}/u.test(l)) ? 1 : 0
  // Then all of it was cut, also between two sentences.
  const cut = prose && widest >= 24 && stops + said > (widest < 50 && !(all && last > 2) ? 1 : 0) && (all || !plain(last))

  const out = [lines[0]]
  for (let i = 1; i <= last; i++) {
    // Under a short item of a list, a small letter is what comes after the list.
    const beside = !ends(i - 1) && !ITEM.test(out.at(-1)!) && (JOINS.test(lines[i]) || (lines[i - 1].length >= 30 && full(i - 1)))
    const joined = open(i - 1) || (prose && goesOn(i) && (long(i - 1) || beside)) || (cut && full(i - 1))
    if (joined && !ITEM.test(lines[i]) && !SIGNS.test(lines[i - 1])) out[out.length - 1] += ` ${lines[i]}`
    else out.push(lines[i])
  }
  return out.join('\n')
}

/** A longer text as paragraphs. A line break stays, unless it only wraps a pasted sentence. */
export const paragraphs = (text: string): string[] =>
  text
    .replace(/\r\n?|[\v\f\u0085\u2028\u2029]/g, '\n')
    .split(/\n\s*\n/)
    .filter((p) => p.trim())
    .map((p) => unwrapped(p.trim()))
