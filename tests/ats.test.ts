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
    expect(analyzeAtsText('Jane Doe').checks[0].level).toBe('info')
  })

  it('names an email that wrapped across two lines, and stays quiet when there is none', () => {
    const wrapped = analyzeAtsText(`Jane Doe\nmaximiliana.alexandrina@\nuniversity-hospital.example.org\nExperience\n${body}\nEducation\nSkills`)
    expect(wrapped.checks.map((c) => c.title)).toEqual(['Your email is split across two lines'])
    expect(wrapped.checks[0].detail).toContain('maximiliana.alexandrina@university-hospital.example.org')
    expect(ids(`Jane Doe\nExperience\n${body}\nEducation\nSkills`)).toEqual(['ats-email'])
  })

  it('reads margin labels and academic CV headings, but not headings buried mid-line', () => {
    const margin = `Jane Doe\njane@example.com\nEXPERIENCE Senior Engineer 2022 – Present\n${body}\nEDUCATION B.S. Mathematics 2017\nSKILLS AWS Lambda, Go`
    expect(analyzeAtsText(margin).headings).toEqual(['Experience', 'Education', 'Skills'])
    const cv = `Dr. Elena Park\nelena@example.edu\nAppointments\n${body}\nEducation\nSelected Publications\nPark E. (2024)`
    expect(ids(cv)).toEqual([])
    expect(analyzeAtsText(`Jane\njane@example.com\nI gained EXPERIENCE at Acme\n${body}`).headings).toEqual([])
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

  it('takes any heading with the word in it, and no sentence that only ends in it', () => {
    const missing = (...lines: string[]): string | undefined => analyzeAtsText(['Ana Ruiz', 'ana@example.com', 'word '.repeat(40), ...lines].join('\n')).checks.find((c) => c.id === 'ats-headings')?.title
    expect(missing('Sales & Customer Service Experience', 'Training and Education', 'Skills/Awards')).toBeUndefined()
    expect(missing('MARKETING EXPERIENCE', 'EDUCATION', 'PROFESSIONAL SKILLS & QUALITIES')).toBeUndefined()
    expect(missing('ten years of sales experience', 'Education', 'Strong communication skills.')).toBe('No “Experience” or “Skills” heading')
  })
})
