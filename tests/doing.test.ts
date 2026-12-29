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
    ['upselling', 'Upsold desserts to one table in three'], ['P&L management', 'Doubled the profit of the bakery'], ['sales goals', 'Sold at 118% of quota'], ['records', ''],
    ['team leadership', 'Ran a store with $2M in yearly sales and a team of 12'], ['team leadership', 'Hired and trained 12 staff'], ['team leadership', 'Was promoted to shift lead within a year'], ['team leadership', 'Assistant Store Manager'], ['coaching', 'Trained 12 new hires on the register'], ['onboarding', 'Welcomed and oriented 12 new nurses'],
    ['troubleshooting', 'Solved 30 tickets a week'], ['call center', 'Answered 60 calls, chats and emails a day'], ['stocking', 'Stocked 90 cases a shift'], ["driver's license", 'Drove a 26-foot box truck in three states'], ['clean driving record', 'Drove 80,000 miles a year without an accident'], ['deliveries', 'Unloaded two trucks a day'],
    ['cross-functional', 'Wrote test plans with developers and product managers'], ['scalability', 'Designed an API that handles 3M requests a day'], ['unit testing', 'Wrote tests that raised coverage to 90%'], ['documentation', 'Wrote the requirements for a new booking system'], ['presentations', 'Explained results to the board'],
    ['litigation', 'Won 14 of 20 cases'], ['compliance', 'Finished every job on time and to code'], ['process improvement', 'Closed the books in 5 days, down from 9'], ['vendor management', 'Chose 12 suppliers'], ['product knowledge', 'Knew a menu of 60 dishes'], ['patient care', 'Prepared 30 patients a day for 4 doctors'],
    ['client relationships', 'Built relationships with 40 restaurant owners'], ['client relationships', 'Built strong relationships with a team of 12 baristas and 200+ daily customers'], ['client relationships', 'Managed 25 key accounts'], ['client relationships', 'Kept good working relationships with customers and staff'],
    ['project management', 'Project Manager'], ['project management', 'Worked for two years as project manager'], ['project management', 'Promoted to senior project manager within a year'], ['project management', 'Delivered 6 projects with the help of the project coordinator'],
    ['data pipelines', 'Built 14 pipelines in Airflow'], ['data engineering', 'Maintained the pipelines that load 2 TB a day'], ['translation', 'Translated 40 contracts from German'], ['translation', 'Translated for Spanish-speaking patients'],
    ['medical records', 'Kept the records of 300 patients up to date'], ['conflict resolution', 'Settled 40 workplace issues'], ['public speaking', 'Spoke to groups of 300']
  ]
  it('reads the verbs a resume is written in', () => {
    for (const [skill, line] of LINES.filter(([, l]) => l)) expect(doing(skill, line), `${skill}: ${line}`).toBe(line)
  })
  it('does not take a thing for a deed', () => {
    for (const [skill, line] of [
      ['scheduling', 'Finished the bridge two weeks ahead of schedule'], ['recruiting', 'Trained 12 new hires on the register'], ['packing', 'Delivered 12 packages a day'], ['loading and unloading', 'Carried loads worth $40,000'], ['documentation', 'Reviewed 12 documents for discovery'],
      ['team leadership', 'Ran payroll for 12 employees'], ['cleaning', 'Cleaned and joined data from 12 systems'], ['auditing', 'Ran quarterly reviews with the 12 largest accounts'], ['presentations', 'Nurse, 2019 to the present'], ['typing', 'Handled all types of claims'], ['project management', 'Projects:'],
      // What is done for people is not leading them, and a server may be a machine.
      ['team leadership', 'Managed payroll for 120 employees'], ['team leadership', 'Built dashboards for managers'], ['team leadership', 'Built unit tests for the checkout'], ['team leadership', 'Reported to the store manager'], ['team leadership', 'Managed 40 Linux servers'], ['store management', 'Managed inventory for 12 stores'],
      // Said of the person, or done to them.
      ['team leadership', 'Motivated, reliable team player'], ['office management', 'Organized and reliable office assistant'], ['onboarding', 'Results oriented, with new ideas every week'], ['recruiting', 'Was hired full-time after the internship'], ['staff training', 'Completed training for new managers'], ['staff training', 'Trained nurse with ten years in clinics'],
      // The same word for something else.
      ['product demonstrations', 'Demonstrated strong leadership'], ['retail', 'Published 3 apps in the App Store'], ['retail', 'Ran a machine shop'], ['litigation', 'Ran 3 clinical trials'], ['software development', 'Wrote 12 grant applications'], ['record keeping', 'Kept a perfect attendance record'], ['public speaking', 'Spoke to 40 customers a day'],
      ["driver's license", 'Drove 20% growth in vehicle sales'], ['clean driving record', 'Drove a forklift without an accident'], ['compliance', 'Taught 30 children to code'],
      ['data pipelines', 'Built CI/CD pipelines with GitHub Actions for 12 services'], ['data pipelines', 'Built a sales pipeline worth $2M in one year'], ['data engineering', 'Maintained a pipeline of 40 qualified candidates'], ['translation', 'Translated business needs into technical requirements'],
      // With whom, for whom.
      ['client relationships', 'Built good relationships with colleagues in the kitchen'], ['client relationships', 'Managed vendor relationships'], ['client relationships', 'Maintained relationships with the sales, training and operations teams'], ['client relationships', 'Managed accounts payable'], ['client relationships', 'Managed 300 user accounts'],
      ['project management', 'Helped the project manager with the paperwork'], ['project management', 'Reported to the project lead'], ['project management', 'Coordinated with other project managers'],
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
  it('is quick about any text', () => {
    for (const t of ['managed' + ' '.repeat(40000) + 'x', 'managed ' + 'a'.repeat(40000), 'cut a from b '.repeat(3000), 'the nurse '.repeat(4000) + 'supervisor']) {
      const at = performance.now()
      for (const n of ['scheduling', 'team leadership', 'process improvement']) doing(n, t)
      expect(performance.now() - at, t.slice(0, 20)).toBeLessThan(1500)
    }
    expect(doing('scheduling', 'Scheduled   40 nurses')).toBe('Scheduled 40 nurses')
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
