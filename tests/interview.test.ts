import { describe, expect, it } from 'vitest'
import { emptyJob, interviewed, needsFollowUp, whenIs } from '../src/shared/resume/job'
import { prepare, prepText } from '../src/shared/resume/interview'
import { note } from '../src/shared/resume/note'
import { parseResume } from '../src/shared/resume/parse'
import { samples } from '../src/shared/resume/samples'
import type { Entry, JobInfo, ResumeDoc } from '../src/shared/resume/types'

const now = new Date(2026, 11, 26)
const entry = (title: string, subtitle: string, date: string, bullets: string[] = []): Entry => ({ id: title + date, title, subtitle, date, location: '', url: '', urlLabel: '', bullets })
const doc = (jobs: Entry[], job: Partial<JobInfo> = {}, schools: Entry[] = []): ResumeDoc => ({
  format: 'resume-builder',
  version: 1,
  template: 'classic',
  font: null,
  job: { ...emptyJob(), company: 'Harbor Table', role: 'Kitchen Manager', status: 'interview', ...job },
  data: {
    basics: { name: 'Ines Duarte', headline: '', email: '', phone: '', location: '', links: [] },
    sections: [
      { id: 'x', kind: 'entries', title: 'Experience', items: jobs },
      { id: 'e', kind: 'entries', title: 'Education', items: schools },
      { id: 'k', kind: 'skills', title: 'Skills', items: [{ id: 'k1', label: 'Kitchen', value: 'Food safety, Menu planning' }] }
    ]
  }
})
const chef = [
  entry('Executive Chef', 'The Alder Room', 'Mar 2019 – Present', ['Cut food cost from 34% to 29% with weekly inventory management', 'Wrote the menus', 'Trained [number] cooks']),
  entry('Sous Chef', 'Copper Kettle', 'Jan 2014 – Feb 2018', ['Led scheduling for a team of 14'])
]
const post = 'Kitchen Manager\nHarbor Table\n\nRequirements:\n- Inventory management\n- Scheduling\n- Food safety\n- Budgeting\n'
const asks = (d: ResumeDoc): string[] => prepare(d, now).questions.map((q) => q.ask)

describe('getting ready for an interview', () => {
  it('puts what was done next to what they ask for', () => {
    const p = prepare(doc(chef, { post }), now)
    expect(p.stories[0]).toEqual({ asked: ['inventory management'], line: 'Cut food cost from 34% to 29% with weekly inventory management', where: 'Executive Chef, The Alder Room' })
    expect(p.stories[1]).toEqual({ asked: ['scheduling'], line: 'Led scheduling for a team of 14', where: 'Sous Chef, Copper Kettle' })
    // Named among the skills, and nowhere at all.
    expect(p.named).toEqual(['food safety'])
    expect(p.missing).toEqual(['budgeting'])
    // A line with a gap in it isn't ready to be told.
    expect(p.stories.map((s) => s.line).join()).not.toContain('[')
  })

  it('has the best results without a post, and no more than there are', () => {
    const p = prepare(doc(chef), now)
    expect(p.stories.map((s) => s.line)).toEqual(['Cut food cost from 34% to 29% with weekly inventory management', 'Led scheduling for a team of 14', 'Wrote the menus'])
    expect([p.named, p.missing]).toEqual([[], []])
    expect(prepare(doc([]), now).stories).toEqual([])
  })

  it('knows what they will ask about the jobs', () => {
    expect(asks(doc(chef))).toEqual(['Tell me about yourself.', 'Why do you want to work at Harbor Table?', 'Why are you leaving The Alder Room?', 'What did you do between February 2018 and March 2019?', 'What is your biggest weakness?', 'What pay are you looking for?'])
    expect(prepare(doc(chef), now).questions[0].help).toContain('“I am an executive chef with 11 years of experience, now at The Alder Room.”')
    const over = asks(doc([entry('Barista', 'Harbor Coffee', 'May 2024 – Mar 2026')], { company: '' }))
    expect(over).toContain('Why did you leave Harbor Coffee?')
    expect(over).toContain('What have you been doing since March 2026?')
    expect(over).toContain('Why do you want this job?')
  })

  it('leaves out what does not come up', () => {
    // Years alone can't tell a pause from the turn of a year, and an internship ends by itself.
    expect(asks(doc([entry('Cook', 'A', '2021 – Present'), entry('Cook', 'B', '2017 – 2019')])).join()).not.toMatch(/between|since/)
    expect(asks(doc([entry('Marketing Intern', 'A', 'Jun 2026 – Nov 2026')])).join()).not.toMatch(/leav/)
    expect(asks(doc([entry('Cook', 'A', 'Mar 2021 – Present'), entry('Cook', 'B', 'Jan 2018 – Nov 2020')])).join()).not.toMatch(/between/)
    // One job overlapping the pause between two others fills it.
    expect(asks(doc([entry('Cook', 'A', 'Mar 2021 – Present'), entry('Host', 'C', 'Jan 2019 – Apr 2021'), entry('Cook', 'B', 'Jan 2018 – Nov 2019')])).join()).not.toMatch(/between/)
    // So does one that began before the job after which the pause would be, and one they still have is no pause at all.
    expect(asks(doc([entry('Cook', 'A', 'Mar 2024 – Present'), entry('Tutor', 'C', 'Jan 2020 – Aug 2021'), entry('Cook', 'B', 'Jan 2018 – Feb 2024')])).join()).not.toMatch(/between/)
    expect(asks(doc([entry('Cook', 'A', 'Jan 2020 – Present'), entry('Tutor', 'C', 'Jun 2022 – Sep 2022')])).join()).not.toMatch(/between|since/)
  })

  it('works for a first job, and for every sample', () => {
    const student = prepare(doc([], {}, [entry('B.A., History', 'Lakeside University', '2023 – 2027', ['Wrote a thesis on river trade with 60 sources'])]), now)
    expect(student.questions[0].help).toContain('student at Lakeside University')
    expect(student.stories[0].line).toContain('thesis')
    for (const [id, data] of Object.entries(samples)) expect(prepText(prepare({ ...doc([], { post }), data }, now), undefined), id).not.toMatch(/undefined|null|\*\*|\.\.|\[/)
  })

  it('is text to take along', () => {
    const text = prepText(prepare(doc(chef, { post }), now), { ...emptyJob(), company: 'Harbor Table', role: 'Kitchen Manager', notes: '10:30, Dana' })
    expect(text).toMatch(/^Kitchen Manager, Harbor Table\n10:30, Dana\n\nWHAT TO TELL THEM\n- inventory management: Cut food cost .+ \(Executive Chef, The Alder Room\)\n/)
    expect(text).toMatch(/NOT ON YOUR RESUME\n- budgeting\n\nQUESTIONS TO EXPECT\n- Tell me about yourself\. /)
  })
})

describe('the day of the interview', () => {
  it('is said the short way', () => {
    expect(['2026-12-25', '2026-12-26', '2026-12-27', '2027-01-05'].map((d) => whenIs(d, false, now))).toEqual(['yesterday', 'today', 'tomorrow', 'on Tue, Jan 5'])
    expect(whenIs('2027-01-05', true, now)).toMatch(/^on Tue,? 5 Jan$/)
    expect([whenIs(undefined, false, now), whenIs('soon', false, now)]).toEqual(['', ''])
    expect(['2026-12-25', '2026-12-26', undefined].map((interview) => interviewed({ ...emptyJob(), status: 'interview', interview }, now))).toEqual([true, false, false])
    // Over, whatever day it was.
    expect(interviewed({ ...emptyJob(), status: 'offer', interview: '2026-12-01' }, now)).toBe(false)
  })

  it('is kept in the file, and only as a day', () => {
    const kept = doc(chef, { interview: '2027-01-05' })
    expect(parseResume(JSON.stringify(kept), ['classic'])!.job).toEqual(kept.job)
    expect(parseResume(JSON.stringify(doc(chef, { interview: 'soon' })), ['classic'])!.job).toEqual(doc(chef).job)
  })

  it('starts the week after which it is time to ask', () => {
    const quiet = (interview: string, followed?: string): boolean => needsFollowUp({ ...emptyJob(), status: 'interview', sent: '2026-11-20', interview, followed }, now)
    expect([quiet('2026-12-19'), quiet('2026-12-20'), quiet('2027-01-05')]).toEqual([true, false, false])
    // Thanking them, or asking once, starts it again. What was written before the interview doesn't count.
    expect([quiet('2026-12-15', '2026-12-16'), quiet('2026-12-15', '2026-12-20'), quiet('2026-12-15', '2026-12-10')]).toEqual([true, false, true])
    const { body } = note('follow-up', doc(chef, { interview: '2025-12-15' }))
    expect(body).toMatch(/^Dear \[Name\],\n\nThank you again for talking with me on December 15 about the Kitchen Manager position at Harbor Table\. I am still very interested/)
  })

  it('is in the thank-you note once it is over', () => {
    const at = (days: number): string => {
      const d = new Date()
      d.setDate(d.getDate() + days)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    }
    const body = (interview?: string): string => note('thanks', doc(chef, { interview })).body
    expect(body(at(0))).toContain('talk with me today about the Kitchen Manager position')
    expect(body(at(-2))).toMatch(/talk with me on \w+ \d+ about the/)
    for (const day of [undefined, at(2)]) expect(body(day)).toContain('talk with me about the')
  })
})
