import { describe, expect, it } from 'vitest'
import { analyzeAtsText } from '../src/shared/resume/ats'

const ids = (t: string) => analyzeAtsText(t).checks.map((c) => c.id)
const body = 'Built payment systems with Go and PostgreSQL for millions of users across many regions every single day. '.repeat(3)

describe('ATS text checks', () => {
  it('passes a clean single-column resume', () => {
    const t = `Jane Doe\njane@example.com | +1 555 019 6630\nEXPERIENCE\n${body}\nEducation\nB.S. Computer Science\nSkills\nGo, Rust`
    const r = analyzeAtsText(t)
    expect(r.checks).toEqual([])
    expect(r.email).toBe('jane@example.com')
    expect(r.headings).toEqual(['Experience', 'Education', 'Skills'])
  })

  it('flags icon junk, odd phone hyphens, missing headings and image-only PDFs', () => {
    const t = `LINA HADDAD\nƟ lina@example.com\nЛ +1 (555) 019‐6630\nWhere I've worked\n${body}`
    expect(ids(t)).toEqual(['ats-phone', 'ats-headings', 'ats-junk'])
    expect(ids('Scanned')).toEqual(['ats-no-text'])
  })

  it('does not flag real names in other scripts', () => {
    const t = `Ελένη Παπαδοπούλου\neleni@example.com +30 210 555 0100\nExperience\n${body}\nEducation\nSkills`
    expect(ids(t)).toEqual([])
  })
})

describe('ATS junk detection', () => {
  it('does not flag accents, symbols or other scripts in normal text', async () => {
    const { analyzeAtsText } = await import('../src/shared/resume/ats')
    const body = 'Experience\nCut latency to 50 μs, 3 × faster. Stage à Paris, Ελληνικά and Русский text.\nEducation\nSkills\n' + 'word '.repeat(40)
    expect(analyzeAtsText(body).checks.map((c) => c.id)).not.toContain('ats-junk')
  })
})
