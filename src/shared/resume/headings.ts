/** What a section of jobs, schools or projects is about, however its heading puts it. */

export type Kind = 'work' | 'education' | 'projects' | 'volunteer'

/** The first that fits. */
const KINDS: [Kind, RegExp][] = [
  // "Community Pharmacy Experience" is a job, and "Community Work" seldom one.
  ['volunteer', /volunt|leadership|communit(?!\w* (?:pharmac|nurs|care\b|health|hospital|support|mental|psychiatr|dent|midwi|work experience))|extra-?curricular|activit|positions? of responsibility/i],
  ['projects', /\bprojects\b|\bproject (?:work|experience)\b|portfolio|open.?source/i],
  ['education', /educat|^\W*academics?\W*$|academic (?:background|history|record|qualification)/i],
  // "High School Teaching Experience" and "Customer Service Experience" say what they are.
  ['work', /experience|employ|\bhistory\b|\bjobs?\b|\bintern(?:ship)?s?\b|\b(?:military|customer|food|field|national) service\b/i],
  ['education', /degree|qualification|school|\bcourses?(?:work)?\b/i],
  ['projects', /project/i],
  ['work', /\bwork|career(?! (?:objective|goal|summary|profile|aim))|appoint|position|placement|rotation|teaching|military|professional background/i],
  ['volunteer', /\bservice\b/i]
]
export const kindOf = (title: string): Kind | null => KINDS.find(([, re]) => re.test(title))?.[0] ?? null
