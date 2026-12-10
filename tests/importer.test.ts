import { describe, expect, it } from 'vitest'
import { parseResumeText } from '../src/shared/resume/importer'

const titles = (text: string): string[] => parseResumeText(text).sections.map((s) => s.title)

describe('importing resume text', () => {
  it('splits a capitals heading off the line it shares with content', () => {
    const r = parseResumeText('Ana Ruiz\nana@example.com\nEXPERIENCE Engineer 2020 – 2023\nAcme\n• Shipped things.\nSKILLS Languages: Go, SQL')
    expect(r.sections.map((s) => s.title)).toEqual(['Experience', 'Skills'])
    // A name in capitals is not mistaken for a heading.
    expect(titles('ANA RUIZ\nana@example.com\nEXPERIENCE\nEngineer 2020 – 2023')).toEqual(['Experience'])
  })

  it('keeps Title Case sections when the whole resume uses Title Case headings', () => {
    expect(titles('Ana Ruiz\nana@example.com\nExperience\nEngineer 2020 – 2023\n• Did work.\nLanguages\nSpanish, English')).toEqual(['Experience', 'Languages'])
  })

  it('reads a Title Case skill label under capitals headings as a label, and pairs it with its value', () => {
    const r = parseResumeText('Ana Ruiz\nana@example.com\nSKILLS\nLanguages\nPython, SQL, Go\nCloud\nAWS, GCP\nEDUCATION\nB.S. Physics 2015')
    expect(r.sections.map((s) => s.title)).toEqual(['Skills', 'Education'])
    const skills = r.sections[0]
    expect(skills.kind === 'skills' && skills.items.map((i) => [i.label, i.value])).toEqual([
      ['Languages', 'Python, SQL, Go'],
      ['Cloud', 'AWS, GCP']
    ])
  })

  it('starts a new entry at a lowercase project name, but still joins wrapped bullets', () => {
    const r = parseResumeText(
      'Ana Ruiz\nana@example.com\nPROJECTS\nTide · Rust github.com/ana/tide\n• Profiles Parquet files.\nqueuelens · Go github.com/ana/q\n• Shows consumer lag for\nevery Kafka topic.'
    )
    const p = r.sections[0]
    expect(p.kind === 'entries' && p.items.map((e) => [e.title, e.bullets])).toEqual([
      ['Tide', ['Profiles Parquet files.']],
      ['queuelens', ['Shows consumer lag for every Kafka topic.']]
    ])
  })

  it('treats a lone sentence under an entry header as its bullet', () => {
    const r = parseResumeText('Ana Ruiz\nana@example.com\nPROJECTS\nSchema Diff | Go example.com/sd\nCLI that compares warehouse schemas across environments and flags breaking changes.')
    const p = r.sections[0]
    expect(p.kind === 'entries' && p.items.map((e) => [e.title, e.bullets.length])).toEqual([['Schema Diff', 1]])
  })

  it('keeps a whole capitals heading together and starts a Word entry at a tab-dated line', () => {
    const r = parseResumeText('Ana Ruiz\nana@example.com\nEDUCATION\nPh.D., Physics\t2019 – 2024\n• Dissertation: Measuring things. Advisor: Prof. B\nB.S., Physics\t2015 – 2019\nGRANTS & AWARDS\nFellowship')
    expect(r.sections.map((s) => s.title)).toEqual(['Education', 'Grants & Awards'])
    expect(r.sections[0].kind === 'entries' && r.sections[0].items.length).toBe(2)
  })

  it('recognises academic headings', () => {
    expect(titles('Dr. Ana Ruiz\nana@uni.edu\nResearch Interests\nNLP.\nAppointments\nPostdoc 2020 – 2023\nInvited Talks\nTalk one\nService\nReviewer')).toEqual([
      'Research Interests',
      'Appointments',
      'Invited Talks',
      'Service'
    ])
  })
})
