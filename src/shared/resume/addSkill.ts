import { inSmall, withItem } from './editing'
import { isSpoken, skillLabel, type Keyword, type KeywordKind } from './jd'
import { newId, type ResumeDoc, type SkillRow } from './types'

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
/** Where a list of skills would have it: Excel among the tools, Spanish among the languages, food safety with neither. */
function skillRow(rows: SkillRow[], k: Keyword): SkillRow | undefined {
  const last = rows[rows.length - 1]
  if (isSpoken(k.name)) return rows.find((r) => /language/i.test(r.label) && !/programming/i.test(r.label)) ?? last
  if (k.kind in SKILL_ROW) return rows.find((r) => SKILL_ROW[k.kind as keyof typeof SKILL_ROW].test(r.label)) ?? last
  return rows.findLast((r) => !/tool|software|system|technolog|program|computer|language|certif|licen[sc]e/i.test(r.label)) ?? last
}

/** The resume with a skill a job post asks for in its list of skills. */
export function addSkill(doc: ResumeDoc, k: Keyword): ResumeDoc {
  const next = structuredClone(doc)
  let section = next.data.sections.find((s) => s.kind === 'skills' && !s.hidden)
  if (!section) {
    section = { id: newId(), kind: 'skills', title: 'Skills', items: [] }
    next.data.sections.push(section)
  }
  if (section.kind !== 'skills') return next
  let row = skillRow(section.items, k)
  if (!row) {
    row = { id: newId(), label: 'Skills', value: '' }
    section.items.push(row)
  }
  row.value = withItem(row.value, inSmall(row.value) ? k.name : skillLabel(k.name))
  return next
}
