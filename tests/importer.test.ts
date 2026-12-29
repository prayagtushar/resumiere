import { describe, expect, it } from 'vitest'
import { importDrift, parseResumeText } from '../src/shared/resume/importer'

const titles = (text: string): string[] => parseResumeText(text).sections.map((s) => s.title)

describe('importing resume text', () => {
  it('splits a capitals heading off the line it shares with content', () => {
    const r = parseResumeText('Ana Ruiz\nana@example.com\nEXPERIENCE Engineer 2020 – 2023\nAcme\n• Shipped things.\nSKILLS Languages: Go, SQL')
    expect(r.sections.map((s) => s.title)).toEqual(['Experience', 'Skills'])
    // A name in capitals is not mistaken for a heading.
    expect(titles('ANA RUIZ\nana@example.com\nEXPERIENCE\nEngineer 2020 – 2023')).toEqual(['Experience'])
  })

  it('does not take the advice at the top of a template for a name', () => {
    const r = parseResumeText('Use this template to build a focused resume that shows your most recent results.\nAna Ruiz\nana@example.com\nEXPERIENCE\nEngineer 2020 – 2023')
    expect(r.basics.name).toBe('Ana Ruiz')
    expect(parseResumeText('Ana Ruiz\nana@example.com\nEXPERIENCE\nEngineer 2020 – 2023').basics.name).toBe('Ana Ruiz')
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

  it('finds a heading right under the contact details', () => {
    const job = 'EXPERIENCE\nClerk, Alder & Finch\t2019 – 2021\n• Filed letters'
    const top = (heading: string): string[] => titles(`DANA WHITFIELD\nOffice Manager\ndana@mail.example | Reno, NV\n${heading}\nNights and weekends\nOwn car\n${job}`)
    expect(top('AVAILABILITY')).toEqual(['Availability', 'Experience'])
    expect(top('KEY ATTRIBUTES & INTERESTS')).toEqual(['Key Attributes & Interests', 'Experience'])
    // What someone does or where they live is no heading, nor is a name under the contact details.
    expect(titles(`dana@mail.example | 555-010-0199\nDANA WHITFIELD\nCUSTOMER SERVICE\nFriendly and reliable, with ten years at a front desk.\n${job}`)).toEqual(['Summary', 'Experience'])
    expect(titles(`DANA WHITFIELD\ndana@mail.example\nGRASS VALLEY\n${job}`)).toEqual(['Experience'])
  })
})

describe('AI import drift check', () => {
  const source = `Ada Reyes\nada@mail.test · +1 555 0100\nEXPERIENCE\nICU Staff Nurse, St Mary Hospital, 2019 – Present\n• Precepted 9 new graduate nurses through orientation.\n• Led the pressure-injury audit that cut stage 2 injuries by 40%.\n• Cared for critically ill patients on a 24-bed unit.\nEDUCATION\nBSc Nursing, University of Leeds, 2019`
  const faithful = parseResumeText(source)
  it('passes a faithful parse', () => expect(importDrift(source, faithful).ok).toBe(true))
  it('catches a dropped bullet and invented results', () => {
    const dropped = structuredClone(faithful)
    for (const s of dropped.sections) if (s.kind === 'entries') for (const e of s.items) e.bullets = e.bullets.slice(0, 1)
    const d = importDrift(source, dropped)
    expect(d.ok).toBe(false)
    expect(d.missing).toEqual(expect.arrayContaining(['pressure', 'injury', 'critically']))
    const invented = structuredClone(faithful)
    for (const s of invented.sections) if (s.kind === 'entries') for (const e of s.items) e.bullets = e.bullets.map((b) => `${b} Spearheaded hospital-wide transformation delivering exceptional outcomes.`)
    expect(importDrift(source, invented).added).toEqual(expect.arrayContaining(['spearheaded', 'exceptional']))
  })

  it('makes each course in a row an item of its own, and keeps a thing and its place together', () => {
    const list = (body: string, wrapped = true): string[] => {
      const s = parseResumeText(`Ana Ruiz\nana@example.com\n\nEDUCATION\nB.S. Biology, State College\n2020\n\nRELEVANT COURSEWORK\n${body}`, wrapped).sections.at(-1)!
      return s.kind === 'list' ? s.items.map((l) => l.text) : [s.kind]
    }
    expect(list('Hydrology | Sustainable Building Design | GIS\nfor Urban Planning | Ethics')).toEqual(['Hydrology', 'Sustainable Building Design', 'GIS for Urban Planning', 'Ethics'])
    expect(list('• Hydrology • Soil Science • Ethics', false)).toEqual(['Hydrology', 'Soil Science', 'Ethics'])
    expect(list('Film Production | Oakridge Film Academy\nEditing | Oakridge Film Academy')).toEqual(['Film Production | Oakridge Film Academy', 'Editing | Oakridge Film Academy'])
  })
})
