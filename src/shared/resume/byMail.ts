/** What a job post says about applying by email: "Send your resume to jobs@…, with the job title in the subject line." */

const ADDRESS = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi
/** "jobs [at] harbor (dot) com" */
const spelledOut = (post: string): string => post.replace(/\s?[[(]\s?at\s?[\])]\s?/gi, '@').replace(/\s?[[(]\s?dot\s?[\])]\s?/gi, '.')

/** Before the @, a box that is there for applications, and one that is not. */
const FOR_IT = /^(?:jobs?|careers?|hr|hiring|recruit\w*|talent\w*|resumes?|cvs?|apply\w*|applications?|employment|staffing|vacanc\w+|joinus|join|work(?:withus|forus)?|personnel|humanresources)(?=[._+-]|\d*$|[A-Z])/i
const NOT_IT = /^(?:no-?reply|do-?not-?reply|support|privacy|accommodations?|accessib\w*|ada|eeo\w*|press|media|abuse|security|legal|unsubscribe|webmaster|gdpr|dpo)(?=[._+-]|\d*$)/i
const ASKS = /resum|résum|\bcvs?\b|\bc\.v\.|curriculum vitae|\bappl(?:y|ying|ications?|icants?)\b|cover letter|\binterested\b|\bsubmit\b|\bsend (?:us|your|a|an|it|them|in)\b/i
const OTHER = /accommodat|disabilit|unsolicited|agenc(?:y|ies)|fraud|scam|phish|suspicious|privacy|data protection|personal (?:data|information)|do not (?:send|reply|apply|use)|not (?:for|intended|monitored)|press inquir|media inquir|equal opportunity/i

/** The address a post wants the resume sent to, or null when it doesn't ask for that. */
export function applyAddress(text: string): string | null {
  const post = spelledOut(text)
  let found: { to: string; worth: number } | null = null
  for (const m of post.matchAll(ADDRESS)) {
    const to = m[0]
    const end = m.index + to.length
    const before = post.slice(Math.max(0, m.index - 200), m.index)
    // The sentence it is in. A full stop inside "e.g." doesn't end one, and neither does the one in an address.
    const sentence = before.split(/\n|(?<=[a-z)\d][.!?])\s+(?=[A-Z])/).at(-1)! + to + post.slice(end, end + 120).split(/\n|[.!?](?:\s|$)/)[0]
    if (NOT_IT.test(to) || OTHER.test(sentence)) continue
    const worth = (FOR_IT.test(to) ? 3 : 0) + (ASKS.test(sentence.replace(to, '')) ? 2 : 0) + (ASKS.test(before.slice(-120)) ? 1 : 0)
    if (worth && worth > (found?.worth ?? 0)) found = { to, worth }
  }
  return found?.to ?? null
}

/** The subject line a post asks for, if it says so in as many words. */
export function askedSubject(post: string): string {
  const quoted = '["“‘\']([^"”’\'\\n]{3,80})["”’\']'
  const m = post.match(new RegExp(`\\bsubject(?: line| of (?:the|your) e-?mail)?\\b(?! matter)[^.\\n"“‘]{0,30}${quoted}`, 'i')) ?? post.match(new RegExp(`${quoted}[^.\\n"“‘]{0,30}\\b(?:in|as|for) (?:the |your )?(?:e-?mail )?subject\\b`, 'i'))
  return m?.[1].replace(/[.,;]$/, '').trim() ?? ''
}

/** Who wrote the post, where a recruiter's mail is signed: "Regards,\nPriya N". A team, a company and an address are nobody. */
export function signedBy(post: string): string {
  const [, name = ''] = post.match(/(?:^|\n)[ \t]*(?:(?:thanks|thank you|many thanks|best|kind|warm)[^\n]{0,20}|regards|sincerely|cheers)[,.!]*[ \t]*\n\s*([^\n]{2,40})/i) ?? []
  const said = name.replace(/^(?:mr|ms|mrs|dr)\.? /i, '').replace(/\s*[|,(–-].*$/, '').trim()
  return /^[A-Z][\p{L}'’.]*(?: [A-Z][\p{L}'’.]*){0,2}$/u.test(said) && !/\b(?:hr|human|team|recruit\w*|talent|manager|executive|hiring|department|consult\w*|staffing|services|solutions|technolog\w*|pvt|ltd|inc|llc|group|company|careers|admin|office|mob(?:ile)?|phone|contact|email)\b/i.test(said) ? said : ''
}

/** The number an employer asks to be quoted: "Please quote reference HR/204". */
export const askedReference = (post: string): string =>
  post.match(/\bquot(?:e|ing)\b[^.\n]{0,20}\b(?:ref(?:erence)?|job|vacancy|requisition)\b\.?(?:\s+(?:number|no\.?|code|id))?\s*:?\s*["“#]?((?=[\w/-]*\d)[A-Z0-9][A-Za-z0-9/-]{2,20})/i)?.[1] ?? ''
