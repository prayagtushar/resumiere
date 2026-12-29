// @vitest-environment happy-dom
import { describe, expect, it, test } from 'vitest'
import { against, cameIn, closedSite, jobLink, jobLinkIn, kin, namedJobLink, onlyLink, postOf, samePost, sentPost, withPost } from '../src/renderer/src/lib/postPage'
import { emptyJob, today } from '../src/shared/resume/job'
import { readPost } from '../src/shared/resume/readPost'
import { extractKeywords } from '../src/shared/resume/jd'

const text = '<p>We run nine coffee shops and are looking for a shift supervisor.</p><h2>What you will do</h2><ul><li>Open and close the shop</li><li>Train new baristas and schedule a team of eight</li><li>Handle cash and the nightly close</li></ul><h2>Requirements</h2><ul><li>2 years of experience behind a bar</li><li>ServSafe</li></ul>'
const lines = 'We run nine coffee shops and are looking for a shift supervisor.\nWhat you will do\n• Open and close the shop\n• Train new baristas and schedule a team of eight\n• Handle cash and the nightly close\nRequirements\n• 2 years of experience behind a bar\n• ServSafe'
const job = { '@context': 'https://schema.org', '@type': 'JobPosting', title: 'Shift Supervisor', description: text, hiringOrganization: { '@type': 'Organization', name: 'Mapleway Coffee' }, jobLocation: { '@type': 'Place', address: { addressLocality: 'Austin', addressRegion: 'TX', addressCountry: 'US' } } }
const page = (data: unknown, body = ''): string => `<!doctype html><html><head><title>Careers</title><script type="application/ld+json">${typeof data === 'string' ? data : JSON.stringify(data)}</script></head><body><nav>Home Jobs</nav>${body}</body></html>`

describe('a job post behind a link', () => {
  it('keeps the address to write to, however the page hides it', () => {
    const says = (html: string): string => postOf(page({ ...job, description: `${text}<p>${html}</p>` }))!.post.split('\n').at(-1)!
    expect(says('To apply, <a href="mailto:jobs@mapleway.example?subject=Resume">send us your resume</a>.')).toBe('To apply, send us your resume (jobs@mapleway.example).')
    expect(says('Resumes to <a href="mailto:%6aobs%40mapleway.example">jobs@mapleway.example</a>')).toBe('Resumes to jobs@mapleway.example')
    expect(says('Resumes to <a href="/cdn-cgi/l/email-protection" class="__cf_email__" data-cfemail="5a303538291a373b2a363f2d3b23743f223b372a363f">[email&#160;protected]</a>')).toBe('Resumes to jobs@mapleway.example')
    expect(says('<a href="/cdn-cgi/l/email-protection#5a303538291a373b2a363f2d3b23743f223b372a363f">Email your resume</a>')).toBe('Email your resume (jobs@mapleway.example)')
    expect(says('<a href="/apply">Apply here</a>')).toBe('Apply here')
    // The same on a page that says nothing to search engines.
    expect(postOf(`<title>Shift Supervisor at Mapleway Coffee</title><main><h1>Shift Supervisor</h1>${text}<p>What you will need: experience, skills and patience with people who have not had their coffee yet.</p><p><a href="mailto:jobs@mapleway.example">Email us your resume</a></p></main>`)!.post).toContain('Email us your resume (jobs@mapleway.example)')
  })
  it('is read from what the page tells search engines', () => {
    expect(postOf(page(job))).toEqual({ role: 'Shift Supervisor', company: 'Mapleway Coffee', post: `Shift Supervisor\nMapleway Coffee\nAustin, TX\n\n${lines}` })
    // Among other things, as one of its kinds, with the source of the text as text, or with line breaks JSON doesn't allow.
    expect(postOf(page({ '@graph': [{ '@type': 'WebSite', name: 'x' }, job] }))?.role).toBe('Shift Supervisor')
    expect(postOf(page([{ '@type': 'BreadcrumbList' }, { ...job, '@type': ['JobPosting', 'Thing'] }]))?.company).toBe('Mapleway Coffee')
    expect(postOf(page({ ...job, description: text.replace(/</g, '&lt;').replace(/>/g, '&gt;') }))?.post).toContain('• Train new baristas')
    expect(postOf(page(JSON.stringify(job).replace('</p>', '</p>\n')))?.post).toContain('• ServSafe')
    expect(postOf(page({ ...job, description: lines }))?.post).toContain('\nRequirements\n')
  })
  it('comes with the pay, the place and what is kept apart', () => {
    const more = postOf(page({ ...job, jobLocationType: 'TELECOMMUTE', baseSalary: { currency: 'USD', value: { minValue: 19, maxValue: 22, unitText: 'HOUR' } }, qualifications: 'Food handler card, and a car of your own', hiringOrganization: 'Mapleway Coffee' }))!
    expect(more.post).toContain('Austin, TX · Remote\nPay: USD 19 – 22 an hour\n')
    expect(more.post).toMatch(/Food handler card, and a car of your own$/)
    expect(more.company).toBe('Mapleway Coffee')
    expect(postOf(page({ ...job, baseSalary: { currency: 'GBP', value: 26500 } }))?.post).toContain('Pay: GBP 26,500\n')
  })
  it('comes with the last day to apply, if that is still to come and not far off', () => {
    const on = (days: number): string => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
    expect(postOf(page({ ...job, validThrough: `${on(20)}T23:59:59Z` }))?.closes).toBe(on(20))
    for (const d of [on(-20), on(400), '2050-01-01', 'soon', 5]) expect(postOf(page({ ...job, validThrough: d }))?.closes).toBeUndefined()
  })
  it('is read from the marks in the page', () => {
    const marked = `<main itemscope itemtype="http://schema.org/JobPosting"><h1 itemprop="title">Shift Supervisor</h1><div itemprop="hiringOrganization"><meta itemprop="name" content="Mapleway Coffee"></div><meta itemprop="addressLocality" content="Austin"><section itemprop="description">${text}${text}</section></main>`
    expect(postOf(`<body>${marked}</body>`)).toMatchObject({ role: 'Shift Supervisor', company: 'Mapleway Coffee' })
  })
  it('is read from the page itself where nothing else says it', () => {
    const p = postOf(`<html><head><title>Job Application for Shift Supervisor at Mapleway Coffee</title></head><body><nav>Products</nav><main><a href="/">Back to jobs</a><h1>Shift Supervisor</h1><div>Austin, TX</div>${text}<h2>Apply for this job</h2><p>* indicates a required field</p><form><label>First name</label><input></form></main><footer>Privacy</footer></body></html>`)!
    expect(p).toMatchObject({ role: 'Shift Supervisor', company: 'Mapleway Coffee' })
    expect(p.post).toBe(`Shift Supervisor\nMapleway Coffee\n\nAustin, TX\n${lines}`)
    expect(readPost(p.post)).toEqual({ role: 'Shift Supervisor', company: 'Mapleway Coffee' })
    expect(extractKeywords(p.post).map((k) => k.name)).toEqual(expect.arrayContaining(['ServSafe', 'staff training', 'cash handling']))
  })
  it('is not made up from a page without one', () => {
    for (const p of ['', '<div id="root"></div><script>start()</script>', '<h1>Sign in</h1><p>Sign in to see this job. New here? Join now.</p>', page('{ not json'), page({ '@type': 'JobPosting', title: 'Cook' })]) expect(postOf(p), p).toBeNull()
  })
})

describe('a link pasted in place of a post', () => {
  it('is told from a post', () => {
    expect(onlyLink(' https://jobs.example.com/1?a=b \n')).toBe('https://jobs.example.com/1?a=b')
    expect(onlyLink('www.example.com/careers/2')).toBe('https://www.example.com/careers/2')
    expect(onlyLink('jobs.example.com/shift-supervisor')).toBe('https://jobs.example.com/shift-supervisor')
    for (const x of ['', 'Cook', 'example.com', 'Apply at https://jobs.example.com/1', 'https://a.example/1 https://a.example/2', 'me@example.com', 'file:///etc/passwd', 'javascript:alert(1)']) expect(onlyLink(x), x).toBeNull()
  })
  it('knows the sites that only answer a browser', () => {
    expect(closedSite('https://www.linkedin.com/jobs/view/1')).toBe('LinkedIn')
    expect(closedSite('https://uk.indeed.com/viewjob?jk=1')).toBe('Indeed')
    expect(closedSite('https://www.glassdoor.co.uk/job/1')).toBe('Glassdoor')
    for (const x of ['https://jobs.lever.co/x', 'https://notlinkedin.com/1', 'https://linkedin.com.example.org/1', 'nonsense']) expect(closedSite(x), x).toBeNull()
  })
})

describe('a page the button in the browser sent', () => {
  // As button.html writes it: tags without anything on them, and a mark on a box that scrolls by itself.
  const says = '<h2>About the job</h2><div><p>Mapleway Coffee runs nine shops and is looking for somebody to lead a shift.</p><p>What you will do</p><ul><li>Open and close the shop</li><li>Train new baristas</li></ul><p>Requirements</p><ul><li>2 years of experience behind a bar</li></ul></div>'
  const card = (t: string, c: string): string => `<li><a>${t}</a><div>${c}</div><div>Austin, TX (On-site)</div><div>Promoted</div></li>`
  const list = `<h2>Jobs for you</h2><ul>${[['Line Cook', 'Cedar Grill'], ['Store Manager', 'Marigold Toys'], ['Bookkeeper', 'Copperleaf Foods'], ['Night Baker', 'Northline Bread'], ['Host', 'Marlow Hotel'], ['Dishwasher', 'Pine Diner']].map(([t, c]) => card(t, c)).join('')}</ul>`
  const top = '<div><a>Mapleway Coffee</a><button>Share</button></div><h1><a>Shift Supervisor</a></h1><div>Austin, TX · 2 days ago · 40 applicants</div><button>Easy Apply</button>'
  const job = 'Shift Supervisor\nMapleway Coffee\nAustin, TX\n\nMapleway Coffee runs nine shops and is looking for somebody to lead a shift.\nWhat you will do\n• Open and close the shop\n• Train new baristas\nRequirements\n• 2 years of experience behind a bar'
  const it = { role: 'Shift Supervisor', company: 'Mapleway Coffee', post: job }
  const about = '<section><h2>About the company</h2><p>12,345 followers</p></section>'
  test('is the open job, not the list beside it', () => {
    expect(sentPost(`<title>(3) cook Jobs | LinkedIn</title><nav>Home Jobs</nav><main><div data-pane>${list}</div><div data-pane>${top}${says}${about}</div></main>`)).toEqual(it)
    // Too short to scroll.
    expect(sentPost(`<title>cook Jobs | LinkedIn</title><main><div><div>${list}</div><div>${top}${says}${about}</div></div></main>`)).toEqual(it)
    // Its title stands above what scrolls, or it lies over the list.
    expect(sentPost(`<main><div>${list}</div><div><div><h2>Shift Supervisor<span> - job post</span></h2><div><a>Mapleway Coffee</a></div><div>Austin, TX</div></div><div data-pane>${says.replace('About the job', 'Full job description')}</div></div></main>`)).toEqual(it)
    expect(sentPost(`<main>${list}</main><div role="dialog">${top}${says}</div>`)).toEqual(it)
  })
  test('has its title and employer from the page’s own title too', () => {
    const plain = '<div>Shift Supervisor</div><div>4.1 (312 Reviews)</div><div>What you will do: open the shop, train new people, and look after the skills of a team of eight. Experience is welcome.</div>'
    for (const title of ['Shift Supervisor | Mapleway Coffee | LinkedIn', '(12) Shift Supervisor at Mapleway Coffee', 'Mapleway Coffee hiring Shift Supervisor in Austin, TX | LinkedIn', 'Job Application for Shift Supervisor at Mapleway Coffee'])
      expect(sentPost(`<title>${title}</title><div>${plain}</div><footer>Mapleway Coffee</footer>`), title).toMatchObject({ role: 'Shift Supervisor', company: 'Mapleway Coffee' })
    expect(sentPost(`<title>Shift Supervisor - Nights - Aéropostale - Austin</title><h1>Shift Supervisor - Nights</h1><div>Aéropostale</div>${says}`)).toMatchObject({ role: 'Shift Supervisor - Nights', company: 'Aéropostale' })
  })
  test('is what the page tells search engines, unless that is about another job by now', () => {
    const told = (title: string): string => `<script type="application/ld+json">${JSON.stringify({ '@type': 'JobPosting', title, description: text, hiringOrganization: { name: 'Mapleway Coffee' } })}</script>`
    expect(sentPost(`${told('Night Manager')}<h1>Night Manager</h1><p>${'Coffee and more. '.repeat(30)}</p>`)).toMatchObject({ role: 'Night Manager', post: expect.stringContaining('ServSafe') })
    expect(sentPost(`${told('Night Manager')}<main>${top}${says}</main>`)).toEqual(it)
    // A page that is still empty says nothing else.
    expect(sentPost(told('Night Manager'))).toMatchObject({ role: 'Night Manager', company: 'Mapleway Coffee' })
  })
  test('is what they picked, and never nothing', () => {
    expect(sentPost('<main data-picked>Shift Supervisor<br>Mapleway Coffee<br>Austin, TX<br><br>Open and close the shop.</main>')).toEqual({ role: 'Shift Supervisor', company: 'Mapleway Coffee', post: 'Shift Supervisor\nMapleway Coffee\nAustin, TX\n\nOpen and close the shop.' })
    expect(sentPost(`<form><table><tr><td><h1>Shift Supervisor</h1>${says}</td></tr></table></form>`)).toMatchObject({ role: 'Shift Supervisor', post: expect.stringContaining('Open and close') })
    expect(sentPost('<p>Just a moment…</p>')).toEqual({ role: '', company: '', post: 'Just a moment…', doubt: true })
    expect(sentPost('')).toEqual({ role: '', company: '', post: '', doubt: true })
  })
  test('is doubted when it is a list, a company or a page to sign in', () => {
    const doubt = (html: string): boolean => !!sentPost(html).doubt
    for (const no of [`<title>cook Jobs | LinkedIn</title><main><h1>214 cook jobs in Austin</h1>${list}</main>`, '<main><h1>Mapleway Coffee</h1><p>Food and drink · Austin, TX · 12K followers</p><h2>Overview</h2><p>Mapleway Coffee runs nine shops. We believe in kind service and good bread.</p></main>', '<h1>Sign in</h1><p>Stay updated on your professional world</p>'])
      expect(doubt(no), no.slice(0, 60)).toBe(true)
    // Nobody means the first job of a list, and "Sign in" is no job.
    expect(sentPost(`<main><h1>214 cook jobs in Austin</h1>${list.replace(/<a>([^<]+)<\/a>/g, '<h3><a>$1</a></h3>')}</main>`)).toMatchObject({ role: '', company: '' })
    expect(sentPost('<title>Sign in</title><main><h1>Sign in</h1><p>Email</p><p>Password</p></main>')).toMatchObject({ role: '', company: '' })
    expect(doubt(`<main>${top}${says}</main>`)).toBe(false)
  })
  test('comes with the link to the job, not to the search it was found with', () => {
    expect(jobLink('https://www.linkedin.com/jobs/search/?currentJobId=4099887766&keywords=cook&origin=X')).toBe('https://www.linkedin.com/jobs/view/4099887766/')
    expect(jobLink('https://in.linkedin.com/jobs/view/shift-supervisor-at-mapleway-coffee-4099887766?trk=public_jobs')).toBe('https://www.linkedin.com/jobs/view/4099887766/')
    expect(jobLink('https://www.indeed.com/jobs?q=cook&l=Austin&vjk=0123456789abcdef')).toBe('https://www.indeed.com/viewjob?jk=0123456789abcdef')
    expect(jobLink('https://jobs.example.com/77?utm_source=x&gh_jid=123&fbclid=y')).toBe('https://jobs.example.com/77?gh_jid=123')
    for (const l of ['https://www.linkedin.com/feed/', 'https://jobs.example.com/a?b=c#d', 'not a link', '']) expect(jobLink(l)).toBe(l)
  })
})

describe('another post in place of the one there was', () => {
  const day = (n: number): Date => new Date(Date.now() + n * 86_400_000)
  const said = (n: number): string => day(n).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  const end = '\n\nWe are an equal opportunity employer and welcome everybody who wants to work with us, whatever their background.'
  const clinic = `Office Manager\nCedar Clinic\n\nRun the front desk of a clinic with six doctors. You keep the schedule and the books.\n\nApply by ${said(20)}.${end}`
  const dental = `Receptionist\nHarbor Dental\n\nAnswer the phones and greet 60 patients a day. You know Dentrix and stay calm.\n\nApply by ${said(5)}.${end}`
  const old = { ...emptyJob(), post: clinic, company: 'Cedar Clinic', role: 'Office Manager', link: 'https://jobs.example.com/cedar', closes: today(day(20)), notes: 'Ana knows them' }
  const link = 'https://jobs.example.com/harbor'

  it('is told from a change to that one', () => {
    for (const is of [`${clinic}\n\nPay: $22 an hour`, clinic.slice(clinic.indexOf('Run the')), clinic.replace('Office Manager', 'Office manager (m/f)'), clinic.slice(0, 120)]) expect(samePost(clinic, is), is).toBe(true)
    expect(samePost(clinic, dental)).toBe(false)
  })
  it('brings its own names, link and last day', () => {
    expect(withPost(old, old, { post: dental })).toEqual({ ...old, post: dental, company: 'Harbor Dental', role: 'Receptionist', link: '', closes: today(day(5)) })
    // A page may know better than its text.
    expect(withPost(old, old, { post: dental, company: 'Harbor Dental Group', role: 'Front Desk Receptionist', link })).toMatchObject({ company: 'Harbor Dental Group', role: 'Front Desk Receptionist', link })
    expect(withPost(old, old, { post: dental.replace(/Apply by.*/, '') }).closes).toBeUndefined()
  })
  it('leaves what somebody wrote', () => {
    expect(withPost({ ...old, company: 'Harbor Dental, Salem' }, old, { post: dental, link })).toMatchObject({ company: 'Harbor Dental, Salem', role: 'Receptionist', link })
    const mine = { ...old, link: 'https://harbor.example/team', closes: today(day(9)) }
    expect(withPost(mine, old, { post: dental, link })).toMatchObject({ company: 'Harbor Dental', link: mine.link, closes: mine.closes })
    expect(withPost({ ...old, link: 'from Ana' }, { ...old, link: 'from Ana' }, { post: dental, link }).link).toBe('from Ana')
    // They wrote them for the new one, which has other names in its post.
    const next = { company: 'Rosie’s', role: 'Host' }
    expect(withPost({ ...old, ...next }, old, { post: dental })).toMatchObject({ ...next, link: '', closes: today(day(5)) })
  })
  it('never makes one job of two', () => {
    const now = { company: 'Harbor Dental', role: 'Receptionist', link: '', closes: today(day(5)) }
    // Both names were theirs, for the last one.
    const named = { ...old, company: 'Juniper House', role: 'Practice Lead' }
    expect(withPost(named, named, { post: dental })).toMatchObject(now)
    expect(withPost({ ...named, role: old.role }, { ...named, role: old.role }, { post: dental })).toMatchObject(now)
    // The last post didn't say who it was from, so they put it in.
    const unsaid = { ...old, company: '', post: clinic.replace('Cedar Clinic\n', '') }
    expect(withPost({ ...unsaid, company: 'Juniper House' }, unsaid, { post: dental })).toMatchObject(now)
    // Nobody says who the new one is from.
    expect(withPost(named, named, { post: dental.replace('Harbor Dental\n', '') })).toMatchObject({ company: '', role: 'Receptionist' })
  })
  it('is told from more about the same job', () => {
    const job = { ...old, company: 'Cedar Clinic, LLC' }
    const text = 'Six doctors, and a team of four at the front desk.'
    const as = (company: string, role: string, more = {}): string => kin(job, job, text, { company, role, ...more })
    expect([as('Cedar Clinic', 'Office manager'), as('Cedar Clinic Salem', 'Office Manager (m/f)'), as('The Cedar Clinic', 'Office Manager – Salem')]).toEqual(['same', 'same', 'same'])
    // Who or what it is for isn’t said: it can be this one.
    expect([as('', ''), as('', 'Office Manager'), as('Cedar Clinic', '')]).toEqual(['unsure', 'unsure', 'unsure'])
    expect([as('Harbor Dental', 'Office Manager'), as('Cedar Clinic', 'Receptionist'), as('Cedar Clinic', 'Assistant Office Manager'), as('', 'Receptionist')]).toEqual(Array(4).fill('another'))
    // A nurse in one ward isn't one in another.
    const nurse = { company: 'Cedar Clinic', role: 'Registered Nurse – ICU', post: clinic }
    expect(['Registered Nurse', 'Registered Nurse – ER'].map((role) => kin(nurse, nurse, text, { company: 'Cedar Clinic', role }))).toEqual(['same', 'another'])
    // One with no name on it gets them from this.
    const bare = { ...emptyJob(), post: 'Night shifts, weekends off.', link: old.link, closes: old.closes }
    expect(kin(bare, bare, dental)).toBe('same')
    expect(withPost(bare, bare, { post: dental })).toMatchObject({ company: 'Harbor Dental', role: 'Receptionist', link: old.link, closes: old.closes })
    // The names they put in count as well, unless they are for the next one.
    const bakery = { ...old, company: '', role: '', post: 'Rosie’s bakes bread for all of Salem. We need a hand in the mornings.' }
    expect(kin(bakery, { company: 'Rosie’s', role: '' }, text, { company: 'Rosie’s', role: '' })).toBe('unsure')
    expect(kin(old, { company: 'Harbor Dental', role: 'Receptionist' }, dental)).toBe('another')
  })
  it('is another job at the same employer, however much of the text they share', () => {
    const about = 'About Harbor Dental\nHarbor Dental has cared for families in Salem since 1998, with four dentists and two offices.\n\nThe role: '
    const [desk, chair] = [`${about}Office Manager\nYou keep the desk calm and lead a team of five.`, `${about}Dental Assistant\nYou help at the chair and take X-rays.`]
    const job = { ...old, company: 'Harbor Dental', role: 'Office Manager', post: desk }
    expect(kin(job, job, chair)).not.toMatch(/text|same/)
    // Only the title is different.
    const shifts = (title: string): string => `${title}\nHarbor Dental\n\n${'We are open from seven to seven, and everybody works four days a week. '.repeat(3)}${end}`
    const cashier = { ...job, role: 'Cashier', post: shifts('Cashier') }
    expect(kin(cashier, cashier, shifts('Night Shift Lead'))).toBe('another')
    expect(kin(cashier, cashier, `${shifts('Cashier')}\nPay: $22 an hour`)).toBe('text')
    // A chain has one text for all its towns, and a link for each.
    const town = { ...cashier, link: 'https://www.linkedin.com/jobs/view/4099887766/' }
    const as = (link: string): string => kin(town, town, shifts('Cashier'), { company: 'Harbor Dental', role: 'Cashier', link })
    expect([as('https://www.linkedin.com/jobs/view/4099887999/'), as('https://uk.linkedin.com/jobs/view/cashier-at-harbor-4099887766?trk=x'), as('https://harbor.example/jobs/cashier')]).toEqual(['another', 'same', 'text'])
    expect(withPost(town, town, { post: shifts('Cashier'), link: 'https://www.linkedin.com/jobs/view/4099887999/' })).toMatchObject({ company: 'Harbor Dental', role: 'Cashier', link: 'https://www.linkedin.com/jobs/view/4099887999/' })
  })
  it('is told from typing by how much came in at once', () => {
    expect([cameIn('Cook', 'Cooks'), cameIn('Line cook', 'Lead cook'), cameIn('Cook', ''), cameIn('', 'Cook'), cameIn('aaa', 'aaaa'), cameIn('Cook wanted', 'Host needed')]).toEqual([1, 3, 0, 4, 1, 9])
  })
  it('leaves all as it is when it is more about the same job', () => {
    const about = 'About the role\nYou will lead a front desk team of four and look after six physicians.\n\nRequirements\n- Excel\n- Patient scheduling and medical billing'
    for (const post of [about, `Office Manager at Cedar Clinic\n\n${about}`]) {
      expect(withPost(old, old, { post })).toEqual({ ...old, post })
      const mine = { ...old, closes: today(day(40)) }
      expect(withPost(mine, mine, { post: `${post}\n\nApply by ${said(30)}` }).closes).toBe(mine.closes)
      // Put another way by hand, and still the job of the first text.
      const named = { ...old, company: 'Cedar Clinic, Salem', role: 'Front Office Manager' }
      expect(withPost(named, old, { post })).toEqual({ ...named, post })
      // The day it had was the one in the first text.
      expect(withPost(old, old, { post: `${post}\n\nApply by ${said(30)}` })).toMatchObject({ company: 'Cedar Clinic', link: old.link, closes: today(day(30)) })
    }
  })
  it('only fills what is empty when it is the same one, or the first', () => {
    expect(withPost({ ...old, role: '', closes: undefined }, old, { post: `${clinic}\n\nPay: $22 an hour` })).toEqual({ ...old, post: `${clinic}\n\nPay: $22 an hour` })
    // The link they gave last is where this text is from.
    expect(withPost(old, old, { post: `${clinic}\n\nPay: $22 an hour`, link })).toMatchObject({ company: 'Cedar Clinic', link, closes: old.closes })
    expect(withPost({ ...emptyJob(), company: 'Harbor' }, emptyJob(), { post: dental, link })).toMatchObject({ company: 'Harbor', role: 'Receptionist', link, closes: today(day(5)) })
  })
})

describe('a link to a job in what somebody writes', () => {
  it('is found', () => {
    for (const [said, link] of [
      ['Tailor my resume to https://jobs.example.com/shift-supervisor.', 'https://jobs.example.com/shift-supervisor'],
      ['https://boards.greenhouse.io/acme/jobs/123?gh_src=a', 'https://boards.greenhouse.io/acme/jobs/123?gh_src=a'],
      ['Is this one for me? (https://acme.example/careers/42)', 'https://acme.example/careers/42'],
      ['www.acme.example/vacancies/7 what do you think', 'https://www.acme.example/vacancies/7'],
      ['Write a letter for https://acme.example/x/77', 'https://acme.example/x/77'],
      ['Tailor it to jobs.lever.co/acme/1a2b', 'https://jobs.lever.co/acme/1a2b'],
      ['Look at https://www.linkedin.com/jobs/view/4012345678/', 'https://www.linkedin.com/jobs/view/4012345678/'],
      ['https://www.linkedin.com/feed/?currentJobId=4012345678', 'https://www.linkedin.com/feed/?currentJobId=4012345678'],
      ['https://in.indeed.com/viewjob?jk=abc123', 'https://in.indeed.com/viewjob?jk=abc123'],
      ['My site is danaw.example/me and the job is https://acme.example/jobs/9', 'https://acme.example/jobs/9']
    ])
      expect(jobLinkIn(said), said).toBe(link)
  })
  it('goes to the AI as the name of its site', () => {
    const link = 'https://jobs.example.com/view/1?email=dana%40mail.example&token=abc'
    expect(namedJobLink(`Tailor it to ${link}, please.`, (l) => l === link)).toBe('Tailor it to the job post on jobs.example.com, please.')
    expect(namedJobLink(`Is ${link} better?`, () => false)).toBe('Is a job post that you can’t open on jobs.example.com better?')
    expect(namedJobLink('Add linkedin.com/in/dana-w to my links', () => true)).toBe('Add linkedin.com/in/dana-w to my links')
  })
  it('is told from another one by its beginning', () => {
    const end = '\n\nMapleway Coffee is an equal opportunity employer and welcomes everybody who wants to work with us.'
    const one = `Shift Supervisor\nMapleway Coffee, 12 shops in and around Austin, TX\n\nOpen and close the shop.${end}`
    expect(against(one, one.replace(/\n/g, '\r\n '))).toBe('text')
    expect(against(one, `${one}\n\nPay: $22 an hour`)).toBe('job')
    expect(against(one, one.replace('Shift Supervisor', 'Head Barista'))).toBeNull()
    expect(against('', one)).toBeNull()
  })
  it('is not one of their own', () => {
    for (const said of [
      'Add my LinkedIn linkedin.com/in/dana-w',
      'Add my LinkedIn https://www.linkedin.com/in/dana-jobs-coach',
      'Put a link to my portfolio, danaw.example/work, under my name',
      'My email for this job is dana@jobs.example',
      'Fit it on one page',
      'I used Node.js/Express for the job',
      'Tailor it: more ASP.NET/C# and CI/CD',
      'See github.com/dana/tools',
      'https://acme.example',
      'Add my project github.com/dana/job-board to my resume',
      'Add https://github.com/dana/job-queue to my projects',
      'Add https://acme.example/case-study to my last job',
      'My portfolio is at https://danaw.example/career-stories',
      'I built https://acme.example/apply for them',
      'https://www.linkedin.com/in/dana-w'
    ])
      expect(jobLinkIn(said), said).toBeNull()
  })
  it('is found behind other words too', () => {
    for (const [said, link] of [
      ['Tailor my resume to this link: https://grnh.se/4f1c2a', 'https://grnh.se/4f1c2a'],
      ['Does my profile fit this job? https://www.harborpoint.example/team/shift-lead', 'https://www.harborpoint.example/team/shift-lead'],
      ['Add the keywords from https://jobs.example.com/1', 'https://jobs.example.com/1'],
      ['Add what is missing for https://jobs.example.com/1', 'https://jobs.example.com/1'],
      ['https://to.indeed.com/aab2c4', 'https://to.indeed.com/aab2c4']
    ])
      expect(jobLinkIn(said), said).toBe(link)
  })
})
