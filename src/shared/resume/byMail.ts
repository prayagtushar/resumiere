/** What a job post says about applying by email or in a chat: "Send your resume to jobs@…, with the job title in the subject line." */

const ADDRESS = /(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi
/** "jobs [at] harbor (dot) com" */
const spelledOut = (post: string): string => post.replace(/\s?[[(]\s?at\s?[\])]\s?/gi, '@').replace(/\s?[[(]\s?dot\s?[\])]\s?/gi, '.')

/** Before the @, a box that is there for applications, and one that is not. */
const FOR_IT = /^(?:jobs?|careers?|hr|hiring|recruit\w*|talent\w*|resumes?|cvs?|apply\w*|applications?|employment|staffing|vacanc\w+|joinus|join|work(?:withus|forus)?|personnel|humanresources)(?=[._+-]|\d*$)/i
const NOT_IT = /^(?:no-?reply|do-?not-?reply|support|privacy|accommodations?|accessib\w*|ada|eeo\w*|press|media|abuse|security|legal|unsubscribe|webmaster|gdpr|dpo)(?=[._+-]|\d*$)/i
const ASKS = /resum|résum|\bcvs?\b|\bc\.v\.|curriculum vitae|\bappl(?:y|ying|ications?|icants?)\b|cover letter|\binterested\b|\bsubmit\b|\bsend (?:us|your|a|an|it|them|in)\b/i
const OTHER = /accommodat|disabilit|unsolicited|agenc(?:y|ies)|fraud|scam|phish|suspicious|privacy|data protection|personal (?:data|information)|do not (?:send|reply|apply|use)|not (?:for|intended|monitored)|press inquir|media inquir|equal opportunity/i
/** Help with the form, no more mail: not where the resume goes, unless it is asked for in the same sentence. */
const HELP = /\badjustments?\b|\bhelp (?:with|completing|filling)\b|\bneed (?:any |some )?(?:help|assistance|support)\b|(?:another|alternative|different) format|paper (?:copy|application|form)|difficult|\btrouble\b|not (?:be )?accept|unsubscribe|mailing list|\bopt out|\bdelet/i
/** A question, a chat beforehand. That address takes the resume as well when the sentence is for those who apply. */
const TALK = /\bquer(?:y|ies)\b|\bquestions?\b|(?:further|more) information|\binformal|\bdiscuss|\bchat\b/i
const SENDS = /\b(?:send|share|forward|submit|(?:e-?)?mail|drop|revert)\b[^.]{0,60}\b(?:cvs?|c\.v|r[eé]sum[eé]s?|profile|bio-?data|applications?|cover(?:ing)? letters?)\b/i
/** "To apply or for more information", "questions and applications", but not "for more information about how to apply". */
const APPLIES = new RegExp(
  [
    '(?<!\\b(?:unable|able|how|trying|before you|not) )\\b(?:to|and|or|please|can|also) apply\\b(?! but\\b)',
    '(?:^|[.!:;,–-]\\s*)apply\\b|\\bapply(?:ing)? (?:by|to|now|with|via)\\b|\\binterested\\b(?! in (?:learning|knowing|finding|hearing|more|an? ))|\\bsounds like you\\b',
    '\\b(?:applications?|r[eé]sum[eé]s?|cvs?)\\s*(?:and|or|&|/)\\s*(?:quer|questions?|enquir|inquir)',
    '\\b(?:quer(?:y|ies)|questions?|enquiries|inquiries)\\s*(?:and|or|&|/)\\s*(?:applications?|r[eé]sum[eé]s?|cvs?)\\b',
    '\\bwith your (?:cv|r[eé]sum[eé])\\b'
  ].join('|'),
  'i'
)
/** The sentence that stands there, with the question it answers: "Trouble with the form? Write to …". A full stop inside "e.g."
 *  doesn't end one, and neither does the one in an address. In lines that lost their breaks, "Please", "For" and the like start one. */
function sentenceAt(post: string, at: number, end: number): string {
  const before = post.slice(Math.max(0, at - 200), at).split(/\n|(?<=(?:[a-z)\d"”’']|[A-Z]{3})[.!]{1,3}["”’']?)\s+(?=[A-Z])|\s+(?=(?:Please|Kindly|For|Regards|Thanks)\b)/).at(-1)!
  return before + post.slice(at, end) + post.slice(end, end + 120).split(/\n|[.!?]["”’']?(?:\s|$)|\s+(?=(?:Please|Kindly|For|Regards|Thanks)\b)/)[0]
}
/** Applying has a place of its own there, or isn't what the address is for. */
const ELSEWHERE =
  /\bappl(?:y|ying|ications?)\b[^;]{0,60}?(?:\b(?:online|portal|web ?sites?|web ?pages?|careers? (?:page|site)|site|link|form|below|above|here|linkedin|indeed|naukri|in person)\b|\b[\w-]+\.[a-z]{2,}\/)|\b(?:online|portal|web ?site|link|form)\b[^;]{0,40}\bapply\b|\bbefore (?:you apply|applying)\b/i
/** Whether the part of a sentence around an address is only about questions: "Apply on our site; questions to ana@…". */
function asksOnly(sentence: string, to: string): boolean {
  const [before, after] = sentence.split(to)
  const near = `${before.split(/[;:,–—(]\s?|\s(?:and|or|but)\s/).at(-1)} ${(after ?? '').split(/[;,–—]|\s(?:and|or|but)\s/)[0]}`
  // "Contact Ana at ana@… with questions" and "discuss it with Ana Ruiz (ana@…)" have it a little further away.
  const about = TALK.test(near) ? near : before.slice(before.search(/[^;.]{0,60}$/)) + (after ?? '').slice(0, 40)
  return ELSEWHERE.test(sentence) && TALK.test(about) && !SENDS.test(sentence) && !/(?<!\bbefore )(?<!\bbefore you )\bappl(?:y|ying|ications?)\b|\bcvs?\b|\br[eé]sum[eé]/i.test(near)
}
const isAside = (sentence: string): boolean => OTHER.test(sentence) || (!SENDS.test(sentence) && (HELP.test(sentence) || (TALK.test(sentence) && !APPLIES.test(sentence))))

/** The address a post wants the resume sent to, or null when it doesn't ask for that. */
export function applyAddress(text: string): string | null {
  const post = spelledOut(text)
  let found: { to: string; worth: number } | null = null
  for (const m of post.matchAll(ADDRESS)) {
    const to = m[0]
    const box = to.split('@')[0]
    const sentence = sentenceAt(post, m.index, m.index + to.length)
    if (NOT_IT.test(box) || isAside(sentence) || asksOnly(sentence, to)) continue
    const worth = (FOR_IT.test(box) ? 3 : 0) + (ASKS.test(sentence.replace(to, '')) ? 2 : 0) + (ASKS.test(post.slice(Math.max(0, m.index - 120), m.index)) ? 1 : 0)
    if (worth && worth > (found?.worth ?? 0)) found = { to, worth }
  }
  return found?.to ?? null
}

/** The subject line a post asks for, if it says so in as many words. "Accommodation request" is for another mail. */
export function askedSubject(post: string): string {
  const quoted = '["“‘\']([^"”’\'\\n]{3,80})["”’\']'
  const ways = [`\\bsubject(?: line| of (?:the|your) e-?mail)?\\b(?! matter)[^.\\n"“‘]{0,30}${quoted}`, `${quoted}[^.\\n"“‘]{0,30}\\b(?:in|as|for) (?:the |your )?(?:e-?mail )?subject\\b`]
  const m = ways.flatMap((w) => [...post.matchAll(new RegExp(w, 'gi'))]).find((x) => !isAside(sentenceAt(post, x.index, x.index + x[0].length)))
  return m?.[1].replace(/[.,;]$/, '').trim() ?? ''
}
/** What else a subject can leave open: "Java Developer_Exp_CTC_Notice Period", "Nurse - Your Location". */
const OPEN = /(?<=(?:^|[-–—|/,:_&+])\s*)(?:your (?!name\b)[\p{L} ]{2,30}|(?:(?:total|relevant|current|expected|preferred|years? of) )?(?:exp(?:erience)?|e?ctc|notice(?: period)?|location|(?:mobile|phone|contact) (?:number|no\.?)))(?=\s*(?:$|[-–—|/,:_&+]))/giu
/** That line with what they know put in: "Office Manager - Your Name". The rest of what it leaves open is a [gap]. */
export function filledSubject(said: string, name: string, role: string): string {
  const open = (words: string): RegExp => new RegExp(`(^|[-–—|/,:_&+(\\[<{]\\s*|\\bfrom )(?:your|applicant['’]?s?|candidate['’]?s?|the|my)?\\s*(?:${words})(?=\\s*(?:$|[-–—|/,:_&+)\\]>}]))`, 'gi')
  const put = (t: string, words: string, by: string, gap: string): string => t.replace(open(words), (_, before: string) => `${before}${by || `[${gap}]`}`)
  const [first, last] = ['(?:first|given) ?(?:name)?', '(?:last|sur|family) ?(?:name)?']
  const named = put(said.replace(/yourname/gi, 'your name'), `${first}[\\s,_&]+(?:and )?${last}|${last}[\\s,_&]+${first}|(?:full |first (?:(?:and|&) last )?|last |sur)?name(?: of (?:the )?(?:applicant|candidate))?`, name, 'your name')
  const all = put(named, '(?:(?:job|position|role) title|job ?title|(?:position|role|job|post)(?: (?:you are )?(?:applied|applying) for)?|title of (?:the )?(?:job|position|role))', role, 'job title')
  // What is still in brackets of any kind is theirs to fill in, and what has been isn't.
  return all.replace(OPEN, (x) => `[${x.replace(/\b[A-Z][a-z]+/g, (w) => w.toLowerCase())}]`).replace(/[[<({]\s*([^[\]<>(){}]{1,60})\s*[\])>}]/g, (whole, inner: string) => (inner === name || inner === role ? inner : /^[<{]/.test(whole) ? `[${inner.trim()}]` : whole)).replace(/\[{2}([^[\]]*)\]{2}/g, '[$1]')
}

/** What could be a phone number, or a few of them in a row. */
const DIGITS = /(?:\+\s?|\b00)?\(?\d[\d() .-]*\d/g
/** The first phone number in it, as it is written there. A date and "25000 - 35000" are none. */
function firstNumber(text: string): { said: string; at: number; end: number } | null {
  for (const m of text.matchAll(DIGITS)) {
    if (/^\d{1,2}([.-])\d{1,2}\1\d{2,4}$|^\d+00 ?- ?\d+00$/.test(m[0])) continue
    // "98765 43210 91234 56780" are two.
    let [end, count] = [0, 0]
    for (const g of m[0].matchAll(/\d+/g)) {
      if (count >= 10) break
      count += g[0].length
      end = g.index + g[0].length
    }
    if (count >= 8 && count <= 15) return { said: m[0].slice(0, end).trim(), at: m.index, end: m.index + end }
  }
  return null
}

const CHAT = /what[’']?s ?app(?:\d(?=\s))?(?![a-z])/gi
const TOLL_FREE = /^\(?(?:1[ -]?)?\(?8(?:00|33|44|55|66|77|88)\b|^18[06]0/
const CHAT_LINK = /\b(?:wa\.me\/|(?:api|web)\.whatsapp\.com\/send\/?\?(?:[^\s"]{0,200}&)?phone=)(?:\+|%2B)?(\d{8,15})(?!\d)/i
/** The number a post takes resumes at on WhatsApp, as it is written there: "WhatsApp your CV to 98765 43210". */
export function chatNumber(text: string): string | null {
  // Copied from a phone, a number has signs around it that nobody sees.
  const post = text.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '').replace(/[\u00a0\u2000-\u200a\u202f]/g, ' ').replace(/[\u2010\u2011]/g, '-')
  const link = post.match(CHAT_LINK)
  if (link) return `+${link[1]}`
  let found: { said: string; worth: number } | null = null
  let wanted = false
  for (const m of post.matchAll(CHAT)) {
    const end = m.index + m[0].length
    const after = post.slice(end, end + 100).split(/\n\s*\n/)[0]
    const before = post.slice(Math.max(0, m.index - 120), m.index).split('\n').at(-1)!
    // A group is there to read job posts in.
    if (/^\s*(?:group|channel|communit)/i.test(after)) continue
    const sentence = `${before.split(/(?<=[a-z)][.!?])\s+(?=[A-Z])/).at(-1)!} ${after.split(/(?<=[a-z\d][.!?])\s+(?=[A-Z])|\n/)[0]}`
    const asks = ASKS.test(sentence)
    if (/\b(?:never|beware|fake|fraud|scams?)\b/i.test(sentence) || (!asks && (OTHER.test(sentence) || /\b(?:not|report|n[’']t)\b/i.test(sentence)))) continue
    wanted ||= asks
    const last = [...before.matchAll(DIGITS)].at(-1)
    const near = last && before.length - last.index < 45 ? firstNumber(before.slice(last.index)) : null
    const next = firstNumber(after)
    // Side by side with the word, or else in the words after it: "98765 43210 (WhatsApp only), or call 0120 …".
    const beside = near && /^[\s([/:–—-]*$/.test(before.slice(last!.index + near.end))
    const said = (next && /^(?:[\s:@.–—-]|\b(?:us|me|no|number|at|on|to)\b)*$/i.test(after.slice(0, next.at)) ? next : beside ? near : (next ?? near))?.said
    if (said && !TOLL_FREE.test(said) && (!found || (asks && found.worth < 2))) found = { said, worth: asks ? 2 : 1 }
  }
  if (found || !wanted) return found?.said ?? null
  // "WhatsApp your CV", and the only number is on another line.
  const all = post.split('\n').flatMap((l) => firstNumber(l)?.said ?? []).filter((n) => !TOLL_FREE.test(n))
  return new Set(all.map((n) => n.replace(/\D/g, '').slice(-10))).size === 1 ? all[0] : null
}

const COUNTRY = /^(?:1|7|2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58]|\d{3})/
const INDIA = /\b(?:india|lpa|ctc|lakhs?|lacs?|inr|pvt)\b|₹/i
/** Its digits with the country in front, as WhatsApp needs them, or '' when nobody can tell which country. Where it isn't
 *  written, `own` helps, the number on the resume: most people apply where they live. So do the post and the paper. */
export function wholeNumber(said: string, { own = '', post = '', a4 = false } = {}): string {
  const all = said.replace(/\(0\)/, '').replace(/\D/g, '')
  if (/^\s*(?:\+|00)/.test(said)) {
    const digits = all.replace(/^00/, '')
    return digits.length >= 8 && digits.length <= 15 ? digits : ''
  }
  if (/^91[6-9]\d{9}$|^1[2-9]\d\d[2-9]\d{6}$|^447\d{9}$|^9715\d{8}$/.test(all)) return all
  const local = all.replace(/^0/, '')
  const mine = own && wholeNumber(own, { post, a4 })
  const code = mine && mine.match(COUNTRY)![0]
  const alike = !!code && mine.length - code.length === local.length
  if (alike && mine[code.length] === local[0]) return code + local
  const indian = /^0?[6-9]\d{9}$/.test(all)
  if (indian && (INDIA.test(post) || /^\s*\d{5}[ -]\d{5}\s*$/.test(said))) return `91${local}`
  if (/^07\d{9}$/.test(all)) return `44${local}`
  if (indian && a4) return `91${local}`
  if (/^[2-9]\d\d[2-9]\d{6}$/.test(all) && !a4) return `1${all}`
  return alike ? code + local : ''
}
/** "+91 98765 43210" */
export const shownNumber = (digits: string): string =>
  /^91\d{10}$/.test(digits) ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : /^1\d{10}$/.test(digits) ? `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}` : /^44\d{10}$/.test(digits) ? `+44 ${digits.slice(2, 6)} ${digits.slice(6)}` : digits && `+${digits}`

/** Who wrote the post, where a recruiter's mail is signed: "Regards,\nPriya N". A team, a company and an address are nobody. */
export function signedBy(post: string): string {
  const [, name = ''] = post.match(/(?:^|\n)[ \t]*(?:(?:thanks|thank you|many thanks|best|kind|warm)[^\n]{0,20}|regards|sincerely|cheers)[,.!]*[ \t]*\n\s*([^\n]{2,40})/i) ?? []
  const said = name.replace(/^(?:mr|ms|mrs|dr)\.? /i, '').replace(/\s*[|,(–-].*$/, '').trim()
  return /^[A-Z][\p{L}'’.]*(?: [A-Z][\p{L}'’.]*){0,2}$/u.test(said) && !/\b(?:hr|human|team|recruit\w*|talent|manager|executive|hiring|department|consult\w*|staffing|services|solutions|technolog\w*|pvt|ltd|inc|llc|group|company|careers|admin|office|mob(?:ile)?|phone|contact|email)\b/i.test(said) && !isFirmIn(post, said) ? said : ''
}
/** "Thank you,\nCopper Kettle", from a post that says what it's like to work at Copper Kettle. */
const isFirmIn = (post: string, name: string): boolean => new RegExp(`\\b(?:[Aa]t|[Jj]oin|[Jj]oining|[Aa]bout) (?:the )?${name}\\b|\\b${name}(?: is (?:hiring|a|an|the|one of)\\b| are\\b| (?:offers|provides|has|needs|welcomes)\\b)`).test(post)

/** What a job is known by: "HR/204", "2024-23762", "JC-427804". No year, no day, and not "5-10" years. */
const JOB_CODE = '["“(]?((?=[\\w/-]*\\d)(?!(?:(?:19|20)\\d\\d|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?)(?![\\w/-]))[A-Z0-9][A-Za-z0-9/-]{2,20})'
/** "job number", "Requisition ID", "Ref.", "vacancy". A job or a posting alone is no number: "with posting 360 entries". */
const NUMBER_OF = '(?:(?:job|position|posting|tracking)[ .]*(?:(?:posting|req(?:uisition)?|ref(?:erence)?)[ .]*)?(?:id|number|no|code|ref(?:erence)?|#)|(?:vacancy|requisition|req|reference|ref|competition|announcement)[ .]*(?:id|number|no|code|ref(?:erence)?|#)?)'
const ASKED = new RegExp(
  `\\b(?:quot(?:e|ing)|includ(?:e|ing)|mention(?:ing)?|referenc(?:e|ing)|refer(?:ring)? to|stat(?:e|ing)|indicat(?:e|ing)|specify(?:ing)?|cit(?:e|ing)|put(?:ting)?|us(?:e|ing)|add(?:ing)?|with)\\b[^.\\n]{0,40}?\\b${NUMBER_OF}[ .:#-]*${JOB_CODE}`,
  'i'
)
/** The number an employer asks to be quoted: "Please quote reference HR/204", "include job #18641 in the subject line". */
export const askedReference = (post: string): string => post.match(ASKED)?.[1] ?? ''
const LABELLED = new RegExp(`(?:^|\\n|[.;|•] )[ \\t*•|-]*(?:auto )?${NUMBER_OF}[ .]*(?:id|number|no|code)?[ .]*[:#][ :#]*${JOB_CODE}(?=[.,;)|]?(?:\\s|$))`, 'i')
/** The same, or the one the post goes by: "Job ID: 2024-23762". Whoever reads the mail finds the job with it. */
export const referenceIn = (post: string): string => askedReference(post) || (post.match(LABELLED)?.[1] ?? '')
