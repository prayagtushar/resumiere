import { describe, expect, it } from 'vitest'
import { earlier, sameJob, saysEarlier } from '../src/shared/resume/before'
import { emptyJob } from '../src/shared/resume/job'
import type { JobInfo } from '../src/shared/resume/types'

const app = (abs: string, job: Partial<JobInfo>): { abs: string; job: JobInfo } => ({ abs, job: { ...emptyJob(), status: 'sent', ...job } })
const now = (company: string, role = '', link = ''): Pick<JobInfo, 'company' | 'role' | 'link'> => ({ company, role, link })
const found = (apps: { abs: string; job: JobInfo }[], n: Pick<JobInfo, 'company' | 'role' | 'link'>): string => ((e) => (e ? `${e.same ? 'same' : 'there'} ${e.abs}` : 'none'))(earlier(apps, n))

describe('an application there was before', () => {
  const apps = [
    app('harbor', { company: 'Harbor House', role: 'Shift Supervisor', sent: '2026-12-03', link: 'https://www.linkedin.com/jobs/view/4012345678/?refId=abc&trk=x' }),
    app('harbor2', { company: 'Harbor House, Inc.', role: 'Host', sent: '2026-12-10' }),
    app('cedar', { company: 'The Cedar Group', role: 'Line Cook (Evenings)', sent: '2026-11-20', link: 'jobs.example.com/cedar/line-cook?utm_source=mail' })
  ]
  it('is found by the employer and the title, however they are written', () => {
    expect(found(apps, now('harbor house', 'Shift supervisor'))).toBe('same harbor')
    expect(found(apps, now('Cedar', 'Line Cook'))).toBe('same cedar')
    expect(found(apps, now('Harbor House', 'General Manager'))).toBe('there harbor2')
    expect(found(apps, now('Harbor'))).toBe('none')
    expect(found(apps, now('', 'Shift Supervisor'))).toBe('none')
  })
  it('is found by its link, whichever way it was reached', () => {
    expect(found(apps, now('', '', 'https://www.linkedin.com/jobs/collections/recommended/?currentJobId=4012345678'))).toBe('same harbor')
    expect(found(apps, now('', '', 'https://uk.linkedin.com/jobs/view/shift-supervisor-at-harbor-house-4012345678'))).toBe('same harbor')
    expect(found(apps, now('', '', 'https://jobs.example.com/cedar/line-cook/'))).toBe('same cedar')
    expect(found(apps, now('', '', 'https://jobs.example.com/cedar/dishwasher'))).toBe('none')
    expect(found(apps, now('', '', 'https://jobs.example.com'))).toBe('none')
  })
  it('tells two employers apart whose pages look alike', () => {
    for (const [a, b] of [['https://harborhouse.co.uk/careers', 'https://cedarclinic.co.uk/careers'], ['https://www.harborhouse.com.au/jobs/12', 'https://www.cedarclinic.com.au/jobs/12'], ['https://harbor.bamboohr.com/careers/27', 'https://cedar.bamboohr.com/careers/27'], ['https://harbor.wd5.myworkdayjobs.com/en-US/Careers/job/Host_R-012345', 'https://cedar.wd5.myworkdayjobs.com/en-US/Careers/job/Host_R-012345']])
      expect([a, sameJob(a, b), sameJob(a, a)]).toEqual([a, false, true])
    for (const [a, b] of [['https://harborhouse.co.uk/careers/12', 'http://www.harborhouse.co.uk/careers/12/'], ['https://secure.indeed.com/viewjob?jk=abc123def456', 'https://uk.indeed.com/viewjob?jk=abc123def456&from=mail'], ['https://boards.greenhouse.io/harbor/jobs/4012345', 'https://job-boards.greenhouse.io/harbor/jobs/4012345'], ['https://m.naukri.com/job-listings-host-reno-120112345678', 'https://www.naukri.com/job-listings-host-reno-120112345678']]) expect([a, sameJob(a, b)]).toEqual([a, true])
    expect(sameJob('https://hp.co.uk/careers', 'https://ge.co.uk/careers')).toBe(false)
  })
  it('knows one post from another for the same work in the next town', () => {
    expect(found(apps, now('Harbor House', 'Shift Supervisor', 'https://www.linkedin.com/jobs/view/4099999999'))).toBe('there harbor2')
    // The same job seen on the employer's own page.
    expect(found(apps, now('Harbor House', 'Shift Supervisor', 'https://harborhouse.example/careers/12'))).toBe('same harbor')
  })
  it('is told in a sentence', () => {
    const day = new Date(2026, 11, 26)
    const say = (job: Partial<JobInfo>, same: boolean, a4 = false): string => saysEarlier({ ...app('x', job), same }, a4, day)
    expect(say({ sent: '2026-12-03' }, true)).toBe('You already applied for this one on Thu, Dec 3.')
    expect(say({ sent: '2026-12-03' }, true, true)).toBe('You already applied for this one on Thu 3 Dec.')
    expect(say({ sent: '2026-12-25', role: 'Host', status: 'closed' }, false)).toBe('You also applied there as Host yesterday, and it’s marked “Closed”.')
    expect(say({ sent: '2025-03-02', role: 'Host' }, false)).toBe('You also applied there as Host on Mar 2, 2025.')
    expect(say({ sent: '' }, true)).toBe('You already applied for this one.')
    expect(say({ status: 'preparing' }, true)).toBe('You already have this one. It isn’t sent yet.')
    expect(say({ status: 'preparing', role: 'Host' }, false)).toBe('You’re preparing another one there: Host.')
  })
})

describe('two links to one job', () => {
  it('are one, whatever else is in them', () => {
    expect(sameJob('https://www.linkedin.com/jobs/view/4099887766/', 'https://in.linkedin.com/jobs/search/?keywords=cook&currentJobId=4099887766')).toBe(true)
    expect(sameJob('https://jobs.example.com/cook', 'jobs.example.com/cook/')).toBe(true)
    expect(sameJob('https://www.linkedin.com/jobs/view/4099887766/', 'https://www.linkedin.com/jobs/view/4099887767/')).toBe(false)
    for (const [a, b] of [['', ''], ['https://jobs.example.com', 'https://jobs.example.com'], ['x', 'x']]) expect(sameJob(a, b)).toBe(false)
  })
})
