import { START, WEIGHTS } from './asksTable'

/* How much a sentence of a job post sounds as if it asked something of whoever applies. The rules in howToApply.ts know the
 * usual ways to put that. This has learned the others from a few thousand sentences (eval/asks), and what it knows is a table:
 * words, and pairs of them, with a number each. The more of them speak for it, the higher the sum. No AI is asked, and
 * nothing leaves the Mac. */

/** Words that do the same work in such a sentence. */
const SAME: Record<string, string> = {
  RESUME: 'resume resumes cv cvs biodata vitae',
  LETTER: 'letter letters statement statements note message paragraph pitch essay lines sentences cover covering',
  SEND: 'send sent submit submitted attach attached upload uploaded include included enclose enclosed provide provided forward share bring carry add append supply mail post drop',
  PAPER:
    'certificate certificates transcript transcripts marksheet marksheets mark sheets licence license licences licenses copy copies proof photo photos photograph photographs passport aadhaar pan id documents document attachment attachments file files scan scans slip slips referees reference referee portfolio reel showreel sample samples github recording recordings headshot headshots',
  AI: 'ai chatgpt gpt llm llms chatbot chatbots bot bots gemini copilot claude machine automated robot robots artificial',
  WHO: 'candidate candidates applicant applicants interested shortlisted',
  OTHER:
    'customer customers client clients patient patients student students pupil pupils guest guests member members tenant tenants supplier suppliers vendor vendors staff team users learners residents families visitors drivers colleagues',
  NEG: "not no don't cannot can't never won't without isn't aren't doesn't neither nor unless avoid refrain",
  MUST: 'must should need needs required mandatory essential compulsory have has shall requires',
  WELCOME: 'please kindly feel welcome happy fine ok okay may can',
  APPLY: 'apply applying application applications applied',
  US: 'us we our me',
  YOU: 'you your yourself yours',
  WANT: 'tell explain describe outline say state mention quote show give answer address write set indicate list detail introduce',
  MUCH: 'maximum max limit limited longer more less exceed exceeding up least most minimum min page pages words sides side one two three four single',
  FORM: 'pdf word docx doc format jpeg jpg mp3 zip kb mb link links drive',
  MONEY: 'salary ctc pay rate compensation wage expected current notice period',
  WHERE: 'online website site portal form linkedin indeed naukri email whatsapp phone call calls person reception office shop fax counter branch button',
  WHEN: 'early closing close closes deadline date rolling basis filled late after before open',
  GONE: 'rejected reject considered accepted disqualified disqualify disqualification entertained reviewed read ignored returned discarded binned unread rejection',
  SUBJECT: 'subject code ref number heading title'
}
const CLASS = new Map(Object.entries(SAME).flatMap(([name, all]) => all.split(' ').map((w) => [w, name] as const)))

/** Its words. A number, a link and an address are one word each, whatever they say. */
export const words = (s: string): string[] =>
  s
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/é/g, 'e')
    .replace(/\S+@\S+/g, ' <mail> ')
    .replace(/\bhttps?:\/\/\S+|\bwww\.\S+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|edu|gov|co|io|in|uk|au|nz|ie|ca|sg|example)\b(?:\/\S*)?/g, ' <url> ')
    .match(/<url>|<mail>|[a-z]+(?:'[a-z]+)?|[#$£₹€]?\d[\d,.:/-]*(?:am|pm|th|st|nd|rd|mb|kb|k)?|[?!:"“”]/g)
    ?.map((w) => (/\d/.test(w) ? (/[mk]b$/.test(w) ? '#mb' : /[$£₹€]/.test(w) ? '#money' : '#') : /[“”]/.test(w) ? '"' : w)) ?? []

/** What is counted: words and pairs; the same with classes for words, and threes of those; and which classes stand together. */
export function features(s: string): Set<string> {
  const w = ['^', ...words(s).slice(0, 90), '$']
  const out = new Set<string>()
  const c = w.map((x) => CLASS.get(x) ?? x)
  w.forEach((x, i) => {
    if (i && i < w.length - 1) out.add(x).add(c[i])
    if (i + 1 < w.length) out.add(`${x} ${w[i + 1]}`).add(`${c[i]} ${c[i + 1]}`)
    if (i + 2 < w.length) out.add(`${c[i]} ${c[i + 1]} ${c[i + 2]}`).add(`${c[i]} _ ${c[i + 2]}`)
  })
  const classes = [...new Set(w.flatMap((x) => CLASS.get(x) ?? []))].sort()
  classes.forEach((a, i) => classes.slice(i + 1).forEach((b) => out.add(`+${a} ${b}`)))
  const begins = w.slice(1).find((x) => x !== '"')!
  for (const x of classes) out.add(`^${CLASS.get(begins) ?? begins} ${x}`)
  return out.add(`len${Math.min(8, Math.round(Math.log2(w.length) * 1.5))}`)
}

let table: Map<string, number> | undefined
/** Over 0, it more likely does than not. */
export function asks(s: string): number {
  table ??= new Map(
    WEIGHTS.trim()
      .split('\n')
      .flatMap((l) => {
        const [weight, ...known] = l.split('|')
        return known.map((f) => [f, Number(weight) / 10] as const)
      })
  )
  let [sum, n] = [0, 0]
  for (const f of features(s)) {
    const weight = table.get(f)
    if (weight === undefined) continue
    sum += weight
    n++
  }
  return START + sum / Math.sqrt(n || 1)
}
