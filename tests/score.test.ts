import { describe, expect, it } from 'vitest'
import { blankData } from '../src/shared/resume/blank'
import { renderers } from '../src/shared/resume/templates'
import { bulletHint, firstSteps, hasNumber, isBlank, isDraft, offlineScore, type ScoreCategory } from '../src/shared/resume/score'
import { ROLES, normalizeScore, scorePrompt, scoreSchema } from '../src/shared/resume/roles'
import { sampleFor, samples } from '../src/shared/resume/samples'
import type { ResumeDoc } from '../src/shared/resume/types'

const doc = (data = structuredClone(samples.classic)): ResumeDoc => ({ format: 'resume-builder', version: 1, template: 'classic', font: null, data })
const full = { pages: 1, lastPageLines: 50, lastPageFill: 0.93 }

describe('offline score', () => {
  it('asks for action verbs in roles only, and quotes a bullet that lacks one', () => {
    const tips = (d: ResumeDoc): string[] => offlineScore(d, full).categories.flatMap((c) => c.tips)
    for (const k of ['engineer', 'two-column']) expect(tips(doc(structuredClone(samples[k]))).join(' '), k).not.toMatch(/action verb/)
    const d = doc()
    const exp = d.data.sections.find((s) => s.kind === 'entries')!
    if (exp.kind === 'entries') for (const e of exp.items) e.bullets = ['Responsible for the billing service', 'Team player across squads', 'Point person on call', 'Cut costs 20% in a year by renegotiating']
    // Each slip is said once: a weak opening is not also a missing verb.
    expect(tips(d).join(' ')).toMatch(/“Responsible for the billing…”, which hides what you did/)
    expect(tips(d).join(' ')).toMatch(/don’t open with an action verb, such as “Team player across squads…”/)
  })

  it('every bundled sample scores 90+ apart from its placeholder location', () => {
    for (const [k, data] of Object.entries(samples)) expect(offlineScore(doc(structuredClone(data)), full).total, k).toBeGreaterThanOrEqual(90)
  })

  it('accepts any action verb, past or present, and academic appointments', () => {
    const d = doc()
    const exp = d.data.sections.find((s) => s.kind === 'entries' && /experience/i.test(s.title))!
    if (exp.kind === 'entries') exp.items[0].bullets = ['Precepted 9 new graduate nurses through orientation.', 'Care for 3 ICU patients per shift.', 'Run the unit audit for 24 beds.']
    expect(offlineScore(d, full).categories.find((c) => c.key === 'clarity')!.tips.join(' ')).not.toContain('action verb')
    const a = offlineScore(doc(structuredClone(samples.academic)), full)
    expect(a.categories.find((c) => c.key === 'impact')!.score).toBe(25)
    expect(a.categories.flatMap((c) => c.tips).join(' ')).not.toMatch(/Experience|Skills|bullet/)
  })

  it('still flags adjectives that look like verbs', () => {
    const d = doc()
    for (const s of d.data.sections) if (s.kind === 'entries') for (const e of s.items) e.bullets = e.bullets.map(() => 'Experienced in 5 languages')
    expect(offlineScore(d, full).categories.find((c) => c.key === 'clarity')!.score).toBe(0)
  })

  it('scores the polished sample highly, out of 100', () => {
    const s = offlineScore(doc(), full)
    expect(s.categories.reduce((n, c) => n + c.max, 0)).toBe(100)
    expect(s.total).toBeGreaterThanOrEqual(70)
  })

  it('drops for weak bullets, missing links and overflow, with tips', () => {
    const d = doc()
    for (const s of d.data.sections) if (s.kind === 'entries') for (const e of s.items) e.bullets = e.bullets.map(() => 'Responsible for working on backend services')
    d.data.basics.links = []
    const s = offlineScore(d, { pages: 2, lastPageLines: 6, lastPageFill: 0.1 })
    const cat = (k: string) => s.categories.find((c) => c.key === k)!
    expect(cat('impact').score).toBe(0)
    expect(cat('clarity').tips.join(' ')).toContain('“Responsible for working on…”')
    expect(cat('evidence').tips.join(' ')).toContain('GitHub')
    expect(cat('length').tips[0]).toContain('page 2')
    expect(s.total).toBeLessThan(offlineScore(doc(), full).total - 25)
  })

  it('does not penalise non-technical resumes for missing GitHub or tech names', () => {
    const nurse: ResumeDoc = { ...doc(structuredClone(samples.timeline)), template: 'timeline' }
    const s = offlineScore(nurse, full)
    const cat = (k: string) => s.categories.find((c) => c.key === k)!
    expect(cat('skills').score).toBe(15)
    expect(cat('evidence').tips.join(' ')).not.toContain('GitHub')
    expect(s.total).toBeGreaterThanOrEqual(70)
  })

  it('takes nothing off for one more skill or one more project', () => {
    const score = (titles: string[], skills: string, projects: string[] = []) => {
      const d = doc()
      const entry = (id: string, title: string, url = '') => ({ id, title, subtitle: 'Juniper Foods', date: '2020 – 2023', location: '', url, urlLabel: '', bullets: ['Served 40 sites and 900 people', 'Cut outages by 30% in one year'] })
      d.data.basics.headline = titles[0]
      d.data.basics.links = [{ id: 'in', label: 'LinkedIn', url: 'https://linkedin.com/in/dana-whitlock' }]
      d.data.sections = [
        { id: 'e', kind: 'entries', title: 'Experience', items: titles.map((t, i) => entry(`e${i}`, t)) },
        { id: 'p', kind: 'entries', title: 'Projects', items: projects.map((url, i) => entry(`p${i}`, 'Exam planner', url)) },
        { id: 's', kind: 'skills', title: 'Skills', items: [{ id: 'r', label: '', value: skills }] }
      ]
      const { total, categories } = offlineScore(d, full)
      return { total, code: categories.some((c) => c.tips.some((t) => t.includes('GitHub'))) }
    }
    const some = 'Troubleshooting, Documentation, Python, SQL, AWS'
    // They script, and have no code to show for it.
    for (const t of ['Network Engineer', 'IT Support Engineer', 'Systems Engineer', 'Automation Engineer', 'Controls Engineer', 'Solutions Engineer', 'Test Engineer', 'NOC Engineer', 'Design Engineer', 'Highway Engineer'])
      expect([t, score([t], `${some}, Bash`)]).toEqual([t, { total: score([t], some).total, code: false }])
    for (const titles of [['Senior Engineer'], ['Python Engineer'], ['Software Test Engineer'], ['Application Developer'], ['Java Developer', 'Systems Engineer']]) expect([titles, score(titles, `${some}, Bash`).code]).toEqual([titles, true])
    expect(score(['Senior Engineer', 'Highway Engineer'], `${some}, Bash`).code).toBe(false)
    const dev = (...projects: string[]): number => score(['Software Developer'], some, projects).total
    expect(dev('')).toBeGreaterThanOrEqual(dev())
    expect(dev('https://planner.example')).toBeGreaterThan(dev(''))
  })

  it('treats a full second page as a choice and a small spill as a fix', () => {
    const spill = offlineScore(doc(), { pages: 2, lastPageLines: 4, lastPageFill: 0.05 })
    const two = offlineScore(doc(), { pages: 2, lastPageLines: 50, lastPageFill: 0.9 })
    const five = offlineScore(doc(), { pages: 5, lastPageLines: 50, lastPageFill: 0.9 })
    expect(five.total).toBeLessThan(two.total)
    expect(five.categories.find((c) => c.key === 'length')?.tips[0]).toMatch(/runs to 5 pages/)
    const len = (x: typeof spill) => x.categories.find((c) => c.key === 'length')!.score
    expect(len(two)).toBeGreaterThan(len(spill))
  })
})

import { lacking } from '../src/shared/resume/roles'

describe('AI rubric', () => {
  const role = ROLES.find((r) => r.id === 'hackerrank-swe-intern')!

  it('builds a strict schema and a prompt with fairness rules and every category', () => {
    const schema = scoreSchema() as { additionalProperties: boolean; required: string[] }
    expect(schema.additionalProperties).toBe(false)
    expect(schema.required).toContain('categories')
    const { system, prompt } = scorePrompt(role, 'RESUME TEXT', 'GITHUB')
    expect(system).toMatch(/never depend on/i)
    for (const c of role.categories) expect(prompt).toContain(c.key)
    expect(prompt).toContain('=== GITHUB DATA ===')
  })

  it('clamps model output to the rubric', () => {
    const r = normalizeScore(role, {
      categories: [{ key: 'open_source', score: 99, evidence: 'e', improve: 'i' }],
      bonuses: [{ label: 'GSoC', points: 15, evidence: '' }, { label: 'LinkedIn', points: 15, evidence: '' }],
      deductions: [{ label: 'Padding', points: 3, reason: '' }],
      summary: 's',
      topFixes: ['a', 'b', 'c', 'd']
    })
    expect(r.categories.find((c) => c.key === 'open_source')!.score).toBe(35)
    expect(r.categories).toHaveLength(role.categories.length)
    expect(r.bonuses.reduce((n, b) => n + b.points, 0)).toBe(role.bonusMax)
    expect(r.deductions[0].points).toBe(-3)
    expect(r.total).toBe(35 + 20 - 3)
    expect(r.topFixes).toHaveLength(3)
  })

  it('takes an answer that isn’t what was asked for, and says what it lacks', () => {
    const [first, ...others] = role.categories
    const scores = (of: (c: (typeof role.categories)[number]) => object): object[] => role.categories.map((c) => ({ evidence: 'e', improve: 'i', ...of(c) }))
    const read = (over: object): (string | number)[] => {
      const r = normalizeScore(role, { categories: scores((c) => ({ key: c.key, score: c.max - 4 })), bonuses: [], deductions: [], summary: 's', topFixes: ['a'], ...over })
      expect(JSON.stringify([r.categories, r.bonuses, r.deductions, r.total])).not.toContain('null')
      return [r.total, lacking(r)]
    }
    const [whole] = read({})
    expect(read({})[1]).toBe('')
    // The same in other words.
    expect(read({ categories: scores((c) => ({ key: c.label, score: `${c.max - 4}/${c.max}` })) })).toEqual([whole, ''])
    expect(read({ bonuses: [{ label: 'LinkedIn', points: '+1' }], deductions: [{ label: 'Padding', points: '3' }], summary: null })).toEqual([Number(whole) - 2, ''])
    // A score is missing, or is out of something else.
    expect(read({ categories: scores((c) => (c === first ? {} : { key: c.key, score: 1 })) })).toEqual([others.length, `a score for “${first.label}”`])
    expect(read({ categories: scores((c) => ({ key: c.key, score: c === first ? '80/100' : c === others[0] ? {} : 1 })) })).toEqual([others.length - 1, '2 of its scores'])
    for (const categories of [undefined, 'none', { impact: { score: 24 } }, [null, 'impact']]) expect(read({ categories })).toEqual([0, 'any scores'])
    // What can't be read isn't shown.
    expect(read({ topFixes: [{ fix: 'Add numbers' }], summary: { text: 'Solid' }, bonuses: { label: 'LinkedIn', points: 1 }, deductions: [{ label: 'Padding', points: 'many' }, null] })).toEqual([whole, 'the bonuses, the deductions, the top fixes and the summary'])
    // Never less than nothing.
    expect(read({ deductions: [{ label: 'Padding', points: -500, reason: '' }] })).toEqual([0, ''])
  })
})

import { fuzzy } from '../src/renderer/src/lib/fuzzy'

describe('command palette search', () => {
  it('ranks whole-word matches above scattered letters', () => {
    expect(fuzzy('ats', 'ATS parser view')!).toBeGreaterThan(fuzzy('ats', 'Use template: Classic')!)
    expect(fuzzy('exp pdf', 'Export PDF')).not.toBeNull()
    expect(fuzzy('xyz', 'Export PDF')).toBeNull()
  })
})

describe('bulletHint', () => {
  const hint = (t: string, all: string[] = [t], s = 'Experience'): string | null => bulletHint(t, all, s)
  it('says the most useful thing first', () => {
    expect(hint('Responsible for the billing platform and its 4 services')).toMatch(/Say what you did/)
    expect(hint('The billing platform used by 4 teams every day')).toMatch(/Start with a verb/)
    expect(hint('Built the billing platform for all our teams')).toMatch(/Add a number/)
    expect(hint(`Built the billing platform for 4 teams ${'and more '.repeat(30)}`)).toMatch(/Split or trim/)
  })
  it('notices a verb used again and again', () => {
    const all = ['Built A for 3 teams in one quarter', 'Built B for 5 teams in one quarter', 'built C for 9 teams in one quarter']
    expect(hint(all[0], all)).toMatch(/“Built” starts several/)
    expect(hint(all[0], all.slice(0, 2))).toBeNull()
  })
  it('stays quiet when there is nothing to say', () => {
    expect(hint('Cut API latency 40% by redesigning the caching layer')).toBeNull()
    expect(hint('Built')).toBeNull()
    expect(hint('Dissertation on clinical language models', undefined, 'Education')).toBeNull()
    expect(hint('Open-source dashboard for 30 contributors', undefined, 'Projects')).toBeNull()
  })
})

describe('a resume just started', () => {
  const fresh = (): ResumeDoc => ({ format: 'resume-builder', version: 1, template: 'classic', font: null, data: blankData() })
  it('has steps instead of a score, each leading to a field', () => {
    const doc = fresh()
    expect(isDraft(doc)).toBe(true)
    const steps = firstSteps(doc)
    expect(steps.map((s) => s.done)).toEqual([false, false, false, false, false])
    expect(steps[0].at).toBe('basics.name')
    for (const s of steps) expect(s.at).toMatch(/^(basics\.\w+|[\w-]+\.(title|subtitle|value|bullet\.\d+))$/)
  })
  it('ticks them off as they are filled in', () => {
    const doc = fresh()
    Object.assign(doc.data.basics, { name: 'Sam Rivera', email: 'sam@example.net' })
    const work = doc.data.sections[0]
    if (work.kind !== 'entries') throw 0
    Object.assign(work.items[0], { title: 'Nurse', subtitle: 'City Hospital', bullets: ['Cared for 12 patients a shift.', 'Trained 4 new nurses.', ''] })
    expect(firstSteps(doc).map((s) => s.done)).toEqual([true, true, false, false, false])
    expect(firstSteps(doc)[2].at).toBe(`${work.items[0].id}.bullet.2`)
  })
  it('scores every sample as before', () => {
    for (const id of Object.keys(renderers)) expect(isDraft({ ...fresh(), template: id, data: sampleFor(id) }), id).toBe(false)
  })
  it('does not count a heading with nothing under it', () => {
    const doc = { ...fresh(), data: sampleFor('classic') }
    const skills = doc.data.sections.find((s) => s.kind === 'skills')!
    if (skills.kind === 'skills') skills.items = []
    const s = offlineScore(doc, null).categories.find((c) => c.key === 'structure')!
    expect(s.tips.join()).toContain('still empty')
  })
})

it('knows a resume with nothing filled in, whatever empty sections it has', () => {
  expect(isBlank(doc(blankData()))).toBe(true)
  const named = blankData()
  named.basics.name = 'A'
  expect(isBlank(doc(named))).toBe(false)
  expect(isBlank(doc())).toBe(false)
})

it('gives no marks for skills nobody listed, whatever the job', () => {
  const d = blankData()
  d.basics = { ...d.basics, name: 'Alex Morgan', headline: 'Operations Manager', email: 'a@b.test', phone: '1', location: 'Denver, CO' }
  const job = d.sections[0]
  if (job.kind === 'entries') Object.assign(job.items[0], { title: 'Operations Manager', subtitle: 'Ridgeline', date: '2021', bullets: ['Cut shipping errors by 38% by redesigning the pick list', 'Negotiated carrier rates, saving $120k a year'] })
  const score = (): ReturnType<typeof offlineScore> => offlineScore(doc(d), { pages: 1, lastPageLines: 12, lastPageFill: 0.29 })
  const skills = (): number => score().categories.find((c) => c.key === 'skills')!.score
  expect(skills()).toBe(0)
  // Said once, where it costs the most.
  expect(score().categories.filter((c) => c.tips.some((t) => /Skills/.test(t))).map((c) => c.key)).toEqual(['skills'])
  expect(score().total).toBeLessThan(70)
  const s = d.sections.find((x) => x.kind === 'skills')
  if (s?.kind === 'skills') s.items[0].value = 'Forecasting, Excel, SAP, Budgeting, Hiring, Procurement'
  expect(skills()).toBe(15)
})


describe('advice for work that is not software', () => {
  const at = (title: string, bullets: string[], skills: string): ReturnType<typeof offlineScore> => {
    const d = structuredClone(samples.classic)
    d.basics.headline = ''
    d.basics.links = [{ id: 'l', label: 'LinkedIn', url: 'https://www.linkedin.com/ninareyes' }]
    d.sections = d.sections.filter((s) => s.kind !== 'text')
    for (const s of d.sections) {
      if (s.kind === 'entries') s.items = s.items.slice(0, 1).map((e) => ({ ...e, url: '', title: /experience/i.test(s.title) ? title : e.title, bullets: /experience/i.test(s.title) ? bullets : [] }))
      if (s.kind === 'skills') s.items = [{ id: 's', label: '', value: skills }]
    }
    return offlineScore(doc(d), full)
  }
  const tips = (s: ReturnType<typeof offlineScore>): string => s.categories.flatMap((c) => c.tips).join(' ')

  it('asks an environmental engineer for neither GitHub nor code', () => {
    const s = at('Environmental Engineering Intern', ['Sampled 40 wells a week', 'Drafted 3 site plans'], 'AutoCAD, ArcGIS, SAP2000, SolidWorks, Inventor, Technical writing')
    expect(tips(s)).not.toMatch(/GitHub|code|technologies|LinkedIn/)
    expect(s.categories.find((c) => c.key === 'skills')!.score).toBe(15)
    expect(tips(at('Mechanical Engineer', ['Cut scrap 12%'], 'CAD'))).not.toMatch(/GitHub/)
  })
  it('still asks a software engineer for them', () => {
    expect(tips(at('Software Engineer', ['Cut latency 40%'], 'Go'))).toMatch(/GitHub/)
    expect(tips(at('Senior Engineer', ['Cut latency 40% with Redis and Kafka'], 'Python, PostgreSQL, Docker'))).toMatch(/GitHub/)
  })
  it('counts everyday verbs, also after an adverb', () => {
    const verbs = ['Performed 12 audits', 'Conduct weekly tours for 30 guests', 'Sold $40k of furniture', 'Oversaw 6 cashiers', 'Successfully negotiated 4 leases', 'Directly manage 25 leaders']
    expect(tips(at('Store Manager', verbs, 'Sales'))).not.toMatch(/action verb/)
    expect(tips(at('Store Manager', ['Assisted with closing the shop each night', 'Duties at the till and the front desk', 'Friendly service to everyone who came in'], 'Sales'))).toMatch(/“Assisted with closing the…” hides.*action verb/)
    // Helping people is the work itself.
    expect(tips(at('Nurse', ['Assisted 40 patients a day', 'Helped new residents settle in on 3 wards', 'Motivated campers, 20 at a time'], 'Care'))).not.toMatch(/hides|action verb/)
  })
})

describe('hints beside a bullet', () => {
  const hint = (t: string, ...others: string[]): string | null => bulletHint(t, [t, ...others], 'Experience')
  it('says what to write, for the slip that was made', () => {
    expect(hint('Responsible for opening and closing the shop')).toMatch(/^Say what you did/)
    expect(hint('Managing a team of four in the front office')).toBe('Write “Managed”, not “Managing”.')
    expect(hint('Teaching reading to first graders each week')).toBe('Write “Taught”, not “Teaching”.')
    expect(hint('Trained my replacement before I left the job')).toBe('Leave out “I” and “my”.')
    expect(hint('Friendly face at the front desk every day')).toMatch(/^Start with a verb/)
  })
  it('asks for the number that is missing', () => {
    expect(hint('Trained new volunteers at the food bank')).toBe('Add a number: how many volunteers?')
    expect(hint('Reduced waste in the kitchen by changing orders')).toBe('Add a number: by how much?')
    // A year is when, not how much; and one bullet in two is enough.
    expect(hint('Joined the safety committee in spring 2019')).toMatch(/number/)
    expect(hint('Trained new volunteers at the food bank', 'Served 200 meals a night')).toBeNull()
  })
  it('knows a Level I trauma centre is not first person', () => {
    expect(hint('Triaged 30 patients a shift at a Level I trauma center')).toBeNull()
  })
})

it('asks when a job was and who it was for', () => {
  const d = structuredClone(samples.timeline)
  const jobs = d.sections.flatMap((s) => (s.kind === 'entries' && /experience/i.test(s.title) ? s.items : []))
  const structure = (x = d): ScoreCategory => offlineScore({ format: 'resume-builder', version: 1, template: 'classic', font: null, data: x }, null).categories.find((c) => c.key === 'structure')!
  expect(structure()).toMatchObject({ score: 15, tips: [] })
  jobs[1].date = ''
  expect(structure()).toMatchObject({ score: 12, tips: ['Add dates to “Charge Nurse, Intensive Care Unit”. Years are enough.'] })
  expect(Object.values(structure().where)).toContainEqual([`${jobs[1].id}.date`])
  jobs[2].date = ''
  jobs[2].subtitle = ''
  expect(structure()).toMatchObject({ score: 10, tips: ['Add dates to 2 jobs. Years are enough.', 'Say who “Staff Nurse, Emergency Department” was for.'] })
  // Each is worth its own share.
  expect(structure().worth).toEqual({ 'Add dates to 2 jobs. Years are enough.': 3, 'Say who “Staff Nurse, Emergency Department” was for.': 2 })
  // Nobody else to name, or named in the title.
  for (const title of ['Freelance Photographer', 'Cashier at Target', 'Owner, Corner Bakery']) {
    jobs[2].title = title
    expect(structure().tips, title).toEqual(['Add dates to 2 jobs. Years are enough.'])
  }
  // A short list of what came long before.
  const early = structuredClone(samples.timeline)
  early.sections.push({ id: 'old', kind: 'entries', title: 'Earlier Experience', items: [{ id: 'o', title: 'Barista', subtitle: 'Copper Kettle', date: '', location: '', url: '', urlLabel: '', bullets: [] }] })
  expect(structure(early).tips).toEqual([])
})

describe('sections under other names, and other ways to put things', () => {
  const tips = (d: ResumeDoc): string => offlineScore(d, full).categories.flatMap((c) => c.tips).join(' | ')
  const renamed = (from: RegExp, to: string): ResumeDoc => {
    const d = doc()
    d.data.sections = d.data.sections.map((s) => (from.test(s.title) ? { ...s, title: to } : s))
    return d
  }
  it('sees the skills, jobs and schools that are there', () => {
    for (const t of ['Tech Stack', 'Tools', 'Software', 'Proficiencies', 'IT', 'What I use']) expect([t, offlineScore(renamed(/skill/i, t), full).total]).toEqual([t, offlineScore(doc(), full).total])
    for (const t of ['Job History', 'Professional History', 'Teaching', 'Military Service']) expect([t, /Add an “Experience”/.test(tips(renamed(/experience/i, t)))]).toEqual([t, false])
    for (const t of ['Qualifications', 'Academic Background', 'Schooling']) expect([t, /Add an “Education”/.test(tips(renamed(/education/i, t)))]).toEqual([t, false])
    expect(tips({ ...doc(), data: { ...doc().data, sections: doc().data.sections.filter((s) => !/education/i.test(s.title)) } })).toContain('Add an “Education” section.')
    expect(firstSteps(renamed(/education/i, 'Academic Background')).find((s) => s.label === 'Your education')!.done).toBe(true)
  })
  it('knows verbs of every trade, and how they are told of the past', () => {
    const hint = (t: string): string | null => bulletHint(t, [t], 'Experience')
    for (const t of ['Hit 120% of the sales target last year', 'Hung drywall in 40 new homes', 'Dug trenches for 3 miles of pipe', 'Flew 1,200 hours without an incident', 'Told 30 families the news each month', 'Chopped 60 lb of vegetables a day']) expect([t, hint(t)]).toEqual([t, null])
    expect(['Sending invoices to 40 clients each month', 'Feeding 200 calves twice a day', 'Paying 60 suppliers on time', 'Shipping 300 parcels a day', 'Mopping 12 floors a night', 'Carrying loads of up to 40 kg'].map(hint)).toEqual(
      ['Sent', 'Fed', 'Paid', 'Shipped', 'Mopped', 'Carried'].map((now, i) => `Write “${now}”, not “${['Sending', 'Feeding', 'Paying', 'Shipping', 'Mopping', 'Carrying'][i]}”.`)
    )
  })
  it('counts numbers in words, and not those in names', () => {
    for (const t of ['Managed forty staff', 'Cut waste by a third', 'Trained fifteen new hires', 'Led a team of eleven', 'Served 200 meals', 'Grew sales by two thirds']) expect([t, hasNumber(t)]).toEqual([t, true])
    for (const t of ['Taught Year 7 and Year 8', 'Ran the COVID-19 ward', 'Moved the office to Office 365', 'Sold to B2B clients', 'Taught grades 3-5', 'Passed ISO 9001', 'Third shift lead']) expect([t, hasNumber(t)]).toEqual([t, false])
  })
})
