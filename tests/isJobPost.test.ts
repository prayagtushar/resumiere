import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { resumeText } from '../src/shared/resume/jd'
import { isJobPost, withoutPhone } from '../src/shared/resume/readPost'
import { samples } from '../src/shared/resume/samples'
import type { ResumeDoc } from '../src/shared/resume/types'

describe('a file that is a job post', () => {
  it('is known by how an employer writes', () => {
    expect(isJobPost('Office Manager\nHarbor House\n\nWe are looking for an organized person to join our team.\nWhat you will do\n- Order supplies\nTo apply, send your resume to jobs@harborhouse.example.')).toBe(true)
    expect(isJobPost('Staff Nurse, ICU\n\nPosition Summary\nProvides care to critically ill patients.\nBSN is required. BLS must have.\nPay range: $42 - $61')).toBe(true)
  })
  it('is never a resume', () => {
    const fixtures = `${import.meta.dirname}/fixtures/import/`
    for (const f of readdirSync(fixtures).filter((f) => f.endsWith('.txt'))) expect(isJobPost(readFileSync(fixtures + f, 'utf8')), f).toBe(false)
    for (const [name, data] of Object.entries(samples)) expect(isJobPost(resumeText({ data } as ResumeDoc)), name).toBe(false)
  })
  it('is not a resume that talks of clients and duties', () => {
    const lines = '- Reports to the owner and runs our clients’ events\n- Essential duties: scheduling. A driver’s license is required\n- You will find my work at the link'
    expect(isJobPost(`Dana Whitfield\ndana@mail.example, (503) 555-0142\n\n${lines}`)).toBe(false)
    expect(isJobPost(`Dana Whitfield\n\nEvent Planner, 2019 – Present\n${lines}\nAssistant, 06/2016 - 08/2019`)).toBe(false)
  })
  it('is not a template that nobody has filled in', () => {
    const advice = 'PROFESSIONAL PROFILE\n1-2 sentences on who you are and your top qualifications for the position you are applying to.\nEXPERIENCE\nDescribe what you did. Start with a verb. Must be true.'
    expect(isJobPost(`YOUR NAME\nCity, ST | your.email@college.example | (your) phone number\n\n${advice}`)).toBe(false)
    expect(isJobPost(`First Name Last Name\nStreet Address\n\n${advice}`)).toBe(false)
    expect(isJobPost(`NAME\n[Phone Number] | [College Email Address] | [City, State]\n\n${advice}`)).toBe(false)
  })
})

describe('a picture of a phone', () => {
  it('gives the post without the clock and the buttons', () => {
    expect(withoutPhone('9:41\nSilver Birch\nNurse Leader\nPortland, OR • 3 days ago\nEasy Apply\n• Save •\nAbout the job\nApply by 9:41 on Friday, or save the date\n12:30\nShare')).toBe('Silver Birch\nNurse Leader\nPortland, OR • 3 days ago\nAbout the job\nApply by 9:41 on Friday, or save the date\n12:30')
    expect(withoutPhone('Save')).toBe('Save')
  })
})
