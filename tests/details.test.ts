import { describe, expect, it } from 'vitest'
import { askDetails, calledDetails, changedDetails, outdated, retired, saysChanged, saysSent, stillOld, withDetails, type Detail } from '../src/shared/resume/details'
import { emptyJob } from '../src/shared/resume/job'
import type { Basics, JobStatus, ResumeDoc } from '../src/shared/resume/types'

const me: Basics = { name: 'Priya Raman', headline: 'Charge Nurse', email: 'priya.raman@mail.test', phone: '(206) 555-0144', location: 'Leeds, UK', links: [{ id: 'l1', label: '', url: 'linkedin.com/in/priyaraman' }] }
const doc = (over: Partial<Basics> = {}, more: Partial<ResumeDoc> = {}): ResumeDoc => ({ format: 'resume-builder', version: 1, template: 'classic', font: null, data: { basics: { ...me, ...over }, sections: [] }, ...more })
const at = (company: string, status: JobStatus, over: Partial<Basics> = {}): ResumeDoc => doc(over, { job: { ...emptyJob(), company, status } })
const phone: Detail = { kind: 'phone', was: '(206) 555-0144', now: '(206) 555-0199' }
const email: Detail = { kind: 'email', was: 'priya.raman@mail.test', now: 'priya@raman.test' }

describe('contact details that were changed', () => {
  it('are told from the ones only written another way', () => {
    expect(changedDetails(me, { ...me, phone: '(206) 555-0199' })).toEqual([phone])
    expect(changedDetails(me, { ...me, phone: '+1 206 555 0144', email: 'Priya.Raman@mail.test ', name: 'Priya  Raman', links: [{ ...me.links[0], url: 'https://www.linkedin.com/in/priyaraman/' }] })).toEqual([])
    expect(changedDetails(me, { ...me, headline: 'Night Nurse' })).toEqual([])
    // The first digit counts too.
    expect(changedDetails(me, { ...me, phone: '(106) 555-0144' })).toHaveLength(1)
    expect(changedDetails({ ...me, phone: '07700 900123' }, { ...me, phone: '+44 7700 900123' })).toEqual([])
  })
  it('are not half typed, taken out, or filled in for the first time', () => {
    expect(changedDetails(me, { ...me, phone: '(206) 5', email: 'priya@', name: 'P', links: [{ ...me.links[0], url: 'linkedin' }] })).toEqual([])
    expect(changedDetails(me, { ...me, phone: '', email: '', links: [] })).toEqual([])
    expect(changedDetails({ ...me, phone: '' }, me)).toEqual([])
  })
  it('can be a link that is new, and one that leads somewhere else', () => {
    const site = { id: 'l2', label: '', url: 'priyaraman.test' }
    expect(changedDetails(me, { ...me, links: [...me.links, site] })).toEqual([{ kind: 'link', was: '', now: 'priyaraman.test' }])
    expect(changedDetails(me, { ...me, links: [{ ...me.links[0], url: 'linkedin.com/in/priya-raman-rn' }] })).toEqual([{ kind: 'link', was: 'linkedin.com/in/priyaraman', now: 'linkedin.com/in/priya-raman-rn' }])
    // Taken out and typed again in a new row.
    expect(changedDetails(me, { ...me, links: [{ id: 'l9', label: '', url: 'https://linkedin.com/in/priyaraman' }] })).toEqual([])
  })
  it('are not the sample ones a new resume starts with', () => {
    const sample: Basics = { name: 'Lina Haddad', headline: '', email: 'lina.haddad@example.com', phone: '+1 (555) 019-6630', location: 'Austin, TX', links: [{ id: 'l1', label: '', url: 'linkedin.com/in/example' }] }
    expect(changedDetails(sample, me)).toEqual([])
    expect(changedDetails({ name: '', headline: '', email: '', phone: '', location: '', links: [{ id: 'l1', label: '', url: '' }] }, me)).toEqual([])
    // The email first, the rest later.
    expect(changedDetails({ ...sample, name: me.name, email: me.email }, { ...me, links: [] })).toEqual([{ kind: 'location', was: 'Austin, TX', now: 'Leeds, UK' }])
    expect(changedDetails({ ...me, links: [{ id: 'l1', label: '', url: 'example.com' }] }, me)).toEqual([{ kind: 'link', was: '', now: 'linkedin.com/in/priyaraman' }])
  })
  it('for one job, a town or a new link is meant for that job', () => {
    const now = { ...me, phone: phone.now, location: 'York, UK', links: [...me.links, { id: 'l2', label: '', url: 'priyaraman.test' }] }
    expect(changedDetails(me, now).map((d) => d.kind)).toEqual(['phone', 'location', 'link'])
    expect(changedDetails(me, now, true)).toEqual([phone])
  })
})

describe('the other resumes', () => {
  it('are changed while they are being prepared, and stay as they are once sent', () => {
    const files: [string, ResumeDoc][] = [
      ['general', doc()],
      ['new format', doc({ phone: '206.555.0144' })],
      ['has it already', doc({ phone: phone.now })],
      ['preparing', at('Riverside Clinic', 'preparing')],
      ['sent', at('Harbor Health', 'sent')],
      ['interview', at('Cedar Clinic', 'interview')],
      ['closed', at('Old Mill', 'closed')],
      ['somebody else', doc({ name: 'Tom Raman', email: 'tom@raman.test' })],
      ['another way to write her', doc({ name: 'Priya K. Raman, RN' })],
      ['no name yet', doc({ name: '' })]
    ]
    expect(stillOld(files, [phone], me, { ...me, phone: phone.now })).toEqual({ change: ['general', 'new format', 'preparing', 'another way to write her', 'no name yet'], sent: ['sent', 'interview'] })
  })
  it('that went out matter for how to reach you, not for a link', () => {
    const link: Detail = { kind: 'link', was: 'linkedin.com/in/priyaraman', now: 'linkedin.com/in/priya' }
    expect(stillOld([['sent', at('Harbor Health', 'sent')], ['general', doc()]], [link], me, me)).toEqual({ change: ['general'], sent: [] })
  })
  it('after a new name are still yours', () => {
    const now = { ...me, name: 'Priya Shah' }
    const [name] = changedDetails(me, now)
    expect(name).toEqual({ kind: 'name', was: 'Priya Raman', now: 'Priya Shah' })
    expect(stillOld([['a', doc()], ['b', doc({ name: 'Priya Shah' })]], [name], me, now).change).toEqual(['a'])
  })
  it('get a new link once', () => {
    const add: Detail = { kind: 'link', was: '', now: 'priyaraman.test' }
    const other = doc()
    expect(outdated(other, [add])).toEqual([add])
    const then = withDetails(other, [add])
    expect(then.data.basics.links.map((l) => l.url)).toEqual(['linkedin.com/in/priyaraman', 'priyaraman.test'])
    expect(outdated(then, [add])).toEqual([])
    expect(withDetails(then, [add]).data.basics.links).toHaveLength(2)
    // One that has another page of that site has it on purpose.
    const profile: Detail = { kind: 'link', was: '', now: 'https://www.linkedin.com/in/priya-raman-rn' }
    expect(outdated(other, [profile])).toEqual([])
    expect(withDetails(other, [profile]).data.basics.links).toHaveLength(1)
  })
})

describe('putting the new ones in', () => {
  it('changes only what was the old one, and leaves everything else in the file', () => {
    const file = { ...doc({ headline: 'Ward Sister' }), somethingNew: { kept: true } }
    const then = withDetails(file, [phone, email])
    expect(then).toEqual({ ...file, data: { ...file.data, basics: { ...file.data.basics, phone: phone.now, email: email.now } } })
    expect(withDetails(doc({ phone: '(206) 555-0177' }), [phone]).data.basics.phone).toBe('(206) 555-0177')
    expect(file.data.basics.phone).toBe('(206) 555-0144')
  })
  it('does the letter too, however the number is written there', () => {
    const body = 'Call me on +1 206.555.0144 or 206 555 0144, or write to priya.raman@mail.test.\n\nMy work: https://www.linkedin.com/in/priyaraman, and [here](https://linkedin.com/in/priyaraman).'
    const link: Detail = { kind: 'link', was: 'https://linkedin.com/in/priyaraman/', now: 'https://linkedin.com/in/priya' }
    const then = withDetails(doc({}, { letter: { to: 'Dana Cole', greeting: 'Dear Ms. Cole,', body, closing: 'Kind regards,\nPriya Raman' } }), [phone, email, link, { kind: 'name', was: 'Priya Raman', now: 'Priya Shah' }])
    expect(then.letter).toEqual({
      to: 'Dana Cole',
      greeting: 'Dear Ms. Cole,',
      body: 'Call me on (206) 555-0199 or (206) 555-0199, or write to priya@raman.test.\n\nMy work: https://linkedin.com/in/priya, and [here](https://linkedin.com/in/priya).',
      closing: 'Kind regards,\nPriya Shah'
    })
  })
  it('finds an old number that is only left in the letter', () => {
    const d = doc({ phone: phone.now }, { letter: { to: '', greeting: '', body: 'Call 206-555-0144.', closing: '' } })
    expect(outdated(d, [phone])).toEqual([phone])
    expect(withDetails(d, [phone]).letter!.body).toBe('Call (206) 555-0199.')
  })
  it('never takes a longer address or number for the old one', () => {
    const letter = { to: '', greeting: '', body: 'Not xpriya.raman@mail.test, priya.raman@mail.test.example or 1206555014499.', closing: '' }
    const d = doc({ phone: phone.now, email: email.now }, { letter })
    expect(outdated(d, [phone, email])).toEqual([])
    expect(withDetails(d, [phone, email]).letter).toEqual(letter)
  })
  it('copes with a file that has gaps where details should be', () => {
    const bare = { format: 'resume-builder', data: { basics: { name: 'Priya Raman', phone: '(206) 555-0144' }, sections: [] } } as unknown as ResumeDoc
    expect(withDetails(bare, [phone, { kind: 'link', was: '', now: 'priyaraman.test' }]).data.basics).toMatchObject({ phone: phone.now, links: [{ url: 'priyaraman.test' }] })
  })
  it('doesn’t leave the same link twice', () => {
    const d = doc({ links: [{ id: 'a', label: '', url: 'old.test' }, { id: 'b', label: '', url: 'new.test' }, { id: 'c', label: '', url: '' }] })
    expect(withDetails(d, [{ kind: 'link', was: 'old.test', now: 'https://new.test' }]).data.basics.links.map((l) => l.id)).toEqual(['a', 'c'])
  })
})

describe('what they are called', () => {
  it('says which one, or that there are several', () => {
    expect(calledDetails([phone])).toBe('phone number')
    expect(calledDetails([email, phone])).toBe('email address and phone number')
    expect(calledDetails([email, phone, { kind: 'name', was: 'a', now: 'b' }])).toBe('contact details')
    expect(calledDetails([{ kind: 'link', was: 'linkedin.com/in/a', now: 'linkedin.com/in/b' }])).toBe('LinkedIn link')
    expect(calledDetails([{ kind: 'link', was: 'github.com/a', now: 'github.com/b' }])).toBe('GitHub link')
    expect(calledDetails([{ kind: 'link', was: 'a.test', now: 'b.test' }])).toBe('link')
    expect(calledDetails([{ kind: 'link', was: 'a.test', now: 'b.test' }, { kind: 'link', was: 'c.test', now: 'd.test' }])).toBe('links')
  })
  it('asks about them in a sentence', () => {
    expect(askDetails([phone], ['Riverside Clinic – Charge Nurse'])).toEqual({ text: 'Your phone number is still the old one in “Riverside Clinic – Charge Nurse”.', yes: 'Change it there', no: 'Leave it' })
    expect(askDetails([phone, email], ['a', 'b', 'c'], true)).toEqual({ text: 'Your phone number and email address are still the old ones in 3 other resumes, and in this letter.', yes: 'Change them there', no: 'Leave them' })
    expect(askDetails([phone], [], true).text).toBe('Your letter still has the old phone number.')
    const link: Detail = { kind: 'link', was: '', now: 'https://www.priyaraman.test/' }
    expect(askDetails([link], ['a', 'b'])).toEqual({ text: 'Put priyaraman.test into your 2 other resumes too?', yes: 'Add it', no: 'No' })
    expect(askDetails([link], ['a']).text).toBe('Put priyaraman.test into “a” too?')
    expect(askDetails([link, phone], ['a', 'b']).text).toBe('Your contact details are still the old ones in 2 other resumes.')
  })
  it('says what was done, and who has the old one still', () => {
    expect(saysChanged([phone], ['a', 'b', 'c', 'd'], false, 2)).toBe('Changed in 4 resumes. 2 applications went out with your old phone number: let them know.')
    expect(saysChanged([phone, { kind: 'name', was: 'a', now: 'b' }], ['a'], true, 1)).toBe('Changed in “a” and the letter. One application went out with your old phone number: let them know.')
    expect(saysChanged([phone], [], true, 0)).toBe('Changed in the letter.')
    expect(saysChanged([{ kind: 'link', was: '', now: 'x.test' }], ['a', 'b'], false, 0)).toBe('Added to 2 resumes.')
    expect(saysSent([{ kind: 'link', was: 'a.test', now: 'x.test' }], 3)).toBe('')
  })
})

describe('old ones kept in mind', () => {
  it('lead to the one that counts now, also after a second change', () => {
    const once = retired([], [phone])
    expect(once).toEqual([phone])
    const twice = retired(once, [{ kind: 'phone', was: '(206) 555-0199', now: '(206) 555-0122' }])
    expect(twice.map((d) => [d.was, d.now])).toEqual([['(206) 555-0199', '(206) 555-0122'], ['(206) 555-0144', '(206) 555-0122']])
  })
  it('are forgotten when they are used again', () => {
    expect(retired([phone], [{ kind: 'phone', was: phone.now, now: '206-555-0144' }]).map((d) => d.was)).toEqual([phone.now])
  })
  it('are those that lead astray: not a name, a town or a link that is new', () => {
    expect(retired([], [{ kind: 'name', was: 'a', now: 'b' }, { kind: 'location', was: 'Leeds', now: 'York' }, { kind: 'link', was: '', now: 'x.test' }])).toEqual([])
  })
})
