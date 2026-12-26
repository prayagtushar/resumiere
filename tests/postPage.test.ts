// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { closedSite, onlyLink, postOf } from '../src/renderer/src/lib/postPage'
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
