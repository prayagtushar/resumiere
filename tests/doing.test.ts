import { describe, expect, it } from 'vitest'
import { DOABLE, doing } from '../src/shared/resume/doing'
import { matchJob, shownBy, SKILLS } from '../src/shared/resume/jd'

describe('what somebody did, for what a post asks', () => {
  it('knows only skills a post can ask for, each once', () => {
    const known = new Set(SKILLS.map((s) => s.name))
    expect(DOABLE.filter((n) => !known.has(n))).toEqual([])
    expect(new Set(DOABLE).size).toBe(DOABLE.length)
    // Every line of the table can be read.
    for (const n of DOABLE) expect(doing(n, 'Nothing of the kind'), n).toBeNull()
  })
  const LINES: [string, string][] = [
    ['scheduling', 'Scheduled 40 nurses across three shifts'], ['scheduling', 'Built the weekly schedule for 40 nurses'], ['mentoring', 'Mentored 3 interns'], ['recruiting', 'Hired 12 sales reps'], ['recruiting', 'Hire and train the kitchen team'],
    ['customer service', 'Helped 200 customers a day'], ['cash handling', 'Counted $9,000 a night at closing'], ['troubleshooting', 'Diagnosed and fixed network outages'], ['data entry', 'Entered 300 records a day'], ['data analysis', 'Analysed sales data in a notebook'],
    ['bookkeeping', 'Kept the books for three shops'], ['process improvement', 'Improved the intake process, saving two hours a day'], ['cost control', 'Cut costs by 22%'], ['public speaking', 'Spoke at four conferences'], ['welding', 'Welded steel frames'],
    ['fundraising', 'Raised $200,000 for the new wing'], ['grant writing', 'Won grants worth £1.2M'], ['vendor management', 'Managed 14 vendors'], ['team leadership', 'Ran evening shifts of 12'], ['lead generation', 'Generated 400 leads a month'],
    ['wound care', 'Dressed wounds twice a day'], ['patient care', 'Looked after 10 to 12 patients a shift'], ['quality improvement', 'Cut patient falls by 38% in one year'], ['curriculum development', 'Rewrote the course for grade 4'], ['classroom management', 'Taught 28 students a year'],
    ['code review', 'Reviewed 200 pull requests'], ['incident response', 'Handled 12 incidents a quarter'], ['order picking', 'Picked 120 orders an hour'], ['prospecting', 'Went door-to-door in three towns'], ['conflict resolution', 'Settled guests’ complaints on the spot'],
    ['upselling', 'Upsold desserts to one table in three'], ['P&L management', 'Doubled the profit of the bakery'], ['sales goals', 'Sold at 118% of quota'], ['records', '']
  ]
  it('reads the verbs a resume is written in', () => {
    for (const [skill, line] of LINES.filter(([, l]) => l)) expect(doing(skill, line), `${skill}: ${line}`).toBe(line)
  })
  it('does not take a thing for a deed', () => {
    for (const [skill, line] of [
      ['scheduling', 'Finished the bridge two weeks ahead of schedule'], ['recruiting', 'Trained 12 new hires on the register'], ['packing', 'Delivered 12 packages a day'], ['loading and unloading', 'Carried loads worth $40,000'], ['documentation', 'Reviewed 12 documents for discovery'],
      ['team leadership', 'Ran payroll for 12 employees'], ['cleaning', 'Cleaned and joined data from 12 systems'], ['auditing', 'Ran quarterly reviews with the 12 largest accounts'], ['presentations', 'Nurse, 2019 to the present'], ['typing', 'Handled all types of claims'], ['project management', 'Projects:'],
      // Not across two sentences, nor two lines.
      ['vendor management', 'Managed the bar. Twelve vendors came by'], ['vendor management', 'Managed the bar\nVendors: none']
    ])
      expect(doing(skill, line), `${skill}: ${line}`).toBeNull()
  })
  it('says which words show it', () => {
    const text = 'Dana Reyes\nOffice manager with ten years in busy clinics. Known for calm; schedules 14 people and keeps the books. Speaks Spanish.\nCedar Clinic\nSorted the mail'
    expect(doing('scheduling', text)).toBe('schedules 14 people and keeps the books')
    expect(doing('mail handling', text)).toBe('Sorted the mail')
    expect(doing('team leadership', 'Office manager who has always worked in small clinics and led teams of up to nine')).toBe('…led teams of up to nine')
  })
  it('counts for the match, and is told apart from what is named', () => {
    const post = 'Office Manager\n\nRequirements\n- Scheduling\n- Payroll\n- Mentoring new staff\n- Forklift'
    const m = matchJob(post, 'Office Manager\nScheduled 14 people\nRan the payroll\nMentored two interns')
    const by = Object.fromEntries(m.keywords.map((k) => [k.name, [k.found, k.said]]))
    expect(by).toMatchObject({ scheduling: [false, 'Scheduled 14 people'], payroll: [true, undefined], mentoring: [false, 'Mentored two interns'], forklift: [false, undefined] })
    expect(m.score).toBeGreaterThan(70)
    expect(shownBy(post, ['Scheduled 14 people', 'Greeted visitors']).map((l) => l.names)).toEqual([['scheduling'], []])
  })
})
