import { describe, expect, it } from 'vitest'
import { aiImport, parseResumeText } from '../src/shared/resume/importer'

const text = `Ana Ruiz
18 Alder Lane, Grass Valley, CA 95945 | (530) 555-0134 | ana.ruiz@example.com

EXPERIENCE
Charge Nurse, Sierra Clinic
2019 - 2024
- Led a team of 12 nurses
`

describe('sorting an import with AI', () => {
  const found = parseResumeText(text)
  const { prompt, read } = aiImport(text, found.basics)
  const answer = (over: Partial<{ email: string; phone: string; location: string }> = {}): Parameters<typeof read>[0] => ({
    basics: { name: 'Ana Ruiz', headline: '', email: '<email>', phone: '<phone>', location: '<street>, Grass Valley, <street 2>', links: [], ...over },
    sections: [{ title: 'Experience', kind: 'entries', body: '', entries: [{ title: 'Charge Nurse', subtitle: 'Sierra Clinic', date: '2019 - 2024', location: '', url: '', bullets: ['Led a team of 12 nurses'] }], skills: [], items: [] }]
  })

  it('sends no email, phone or street', () => {
    expect(found.basics.email).toBe('ana.ruiz@example.com')
    expect(prompt).not.toMatch(/ana\.ruiz|555|Alder|95945/)
    expect(prompt).toContain('Led a team of 12 nurses')
    expect(prompt).toContain('Grass Valley')
  })
  it('puts them back in what the AI answers', () => {
    const d = read(answer())
    expect(d.basics).toMatchObject({ email: 'ana.ruiz@example.com', phone: '(530) 555-0134', location: '18 Alder Lane, Grass Valley, CA 95945' })
  })
  it('keeps the email and phone it found when the AI leaves them out', () => {
    expect(read(answer({ email: '', phone: '' })).basics).toMatchObject({ email: 'ana.ruiz@example.com', phone: '(530) 555-0134' })
  })
})
