import { SPOKEN } from './draft'
import { hasItem, inSmall, itemsOf, withItem } from './editing'
import { isSpoken, skillLabel, type Keyword, type KeywordKind } from './jd'
import { newId, type ResumeDoc, type Section, type SkillRow } from './types'

const SKILL_ROW: Record<Exclude<KeywordKind, 'field' | 'credential' | 'term'>, RegExp> = {
  language: /language|programming/i,
  framework: /framework|librar|frontend|backend|web|mobile/i,
  cloud: /cloud|devops|infra|platform/i,
  data: /data|database|storage/i,
  ai: /\bai\b|\bml\b|machine|learning/i,
  tool: /tool|software|system|technolog|\bprograms?\b|computer/i,
  program: /tool|software|system|technolog|\bprograms?\b|computer/i,
  practice: /practice|method|concept/i
}
/** Made like a list of skills, and none: licenses, interests, what was won in which year. */
const OTHER = /certif|licen[sc]|interest|hobb|award|hono[u]?r|grant|membership|talk|publication|\b(?:19|20)\d\d\b/i
/** "Skills & Interests" and "Skills and Certifications" are lists of skills, too. */
const isOther = (heading: string): boolean => OTHER.test(heading) && !/\bskill|competenc|expertise|proficienc/i.test(heading)
/** "English, Spanish (fluent)", and not "Excel, Word, Spanish". */
const isSpeech = (list: string): boolean => itemsOf(list).length > 0 && itemsOf(list).every((x) => SPOKEN.test(x))
/** Where a list of skills would have it: Excel among the tools, Spanish among the languages, food safety with neither. Nowhere, if
 *  there is no such list. */
function skillRow(all: SkillRow[], k: Keyword): SkillRow | undefined {
  const rows = all.filter((r) => !isOther(r.label) && !isSpeech(r.value))
  const last = rows[rows.length - 1]
  if (isSpoken(k.name)) return all.find((r) => isSpeech(r.value) || (/language/i.test(r.label) && !/programming/i.test(r.label))) ?? all.find((r) => SPOKEN.test(r.value)) ?? last
  if (k.kind in SKILL_ROW) return rows.find((r) => SKILL_ROW[k.kind as keyof typeof SKILL_ROW].test(r.label)) ?? last
  return rows.findLast((r) => !/tool|software|system|technolog|program|computer|language/i.test(r.label)) ?? last
}

const emptyList = () => ({ id: newId(), kind: 'skills' as const, title: 'Skills', items: [] as SkillRow[] })
/** Whether a section is a list for this skill. "Languages" is one for Spanish, and for Excel only with something like Python in it. */
const takes = (s: Section, k: Keyword): boolean =>
  s.kind === 'skills' && !s.hidden && !isOther(s.title) && (isSpoken(k.name) || !/^\W*(?:spoken |foreign )?languages\W*$/i.test(s.title) || s.items.some((r) => r.value.trim() && !isSpeech(r.value)))

/** The resume with a skill a job post asks for in its list of skills. */
export function addSkill(doc: ResumeDoc, k: Keyword): ResumeDoc {
  const next = structuredClone(doc)
  let section = next.data.sections.find((s) => s.kind === 'skills' && !s.hidden)
  if (!section) {
    section = emptyList()
    next.data.sections.push(section)
  }
  if (section.kind !== 'skills') return next
  let list = next.data.sections.flatMap((s) => (s.kind === 'skills' && takes(s, k) ? [s] : []))[0]
  if (!list) next.data.sections.push((list = emptyList()))
  let row = skillRow(list.items, k)
  if (!row) {
    row = { id: newId(), label: 'Skills', value: '' }
    list.items.push(row)
  }
  if (!hasItem(row.value, k.name)) row.value = withItem(row.value, inSmall(row.value) ? k.name : skillLabel(k.name))
  return next
}
