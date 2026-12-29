import { describe, expect, it } from 'vitest'
import { draftLetter, draftSummary } from '../src/shared/resume/draft'
import { prepare } from '../src/shared/resume/interview'
import { emptyJob } from '../src/shared/resume/job'
import { letterText, newLetter, renderLetter } from '../src/shared/resume/letter'
import { bareName, calmWords, plainName, signedName } from '../src/shared/resume/name'
import { note } from '../src/shared/resume/note'
import type { ResumeData, ResumeDoc } from '../src/shared/resume/types'

describe('names and employers typed in capitals', () => {
  it.each([
    ['KAREN WHITFIELD, MBA', 'Karen Whitfield, MBA'],
    ['KAREN WHITFIELD, RN, BSN', 'Karen Whitfield, RN, BSN'],
    ['KAREN WHITFIELD MBA', 'Karen Whitfield MBA'],
    ['DR. KAREN WHITFIELD', 'Dr. Karen Whitfield'],
    ['ROBERT MCDONALD JR.', 'Robert McDonald Jr.'],
    ['DANA O’NEIL', 'Dana O’Neil'],
    ['J. R. SMITH III', 'J. R. Smith III'],
    ['MARÍA DE LA CRUZ', 'María de la Cruz'],
    ['Karen McDonald, PhD', 'Karen McDonald, PhD']
  ])('signs %s as %s', (typed, signed) => expect(signedName(typed)).toBe(signed))
  it('a file or the foot of a page has the name alone', () => {
    expect(plainName('ROBERT MCDONALD JR., RN')).toBe('Robert McDonald Jr.')
  })
  it('a last name isn’t taken for a degree', () => {
    for (const [typed, name] of [['KEVIN MA', 'Kevin Ma'], ['Kevin Ma', 'Kevin Ma'], ['AMINATA BA', 'Aminata Ba'], ['CHIDI MBA', 'Chidi Mba'], ['MARIA RN', 'Maria RN'], ['KEVIN MA, RN', 'Kevin Ma'], ['KAREN WHITFIELD MBA', 'Karen Whitfield'], ['Dr. Priya Nair PhD', 'Priya Nair'], ['Sam Okafor BSc MBA', 'Sam Okafor']]) expect([typed, bareName(typed)]).toEqual([typed, name])
  })
  it.each([
    ['REGIONAL SALES MANAGER', 'Regional Sales Manager'],
    ['STAFF NURSE, MEDICAL ICU', 'Staff Nurse, Medical ICU'],
    ['IT SUPPORT SPECIALIST', 'IT Support Specialist'],
    ['HOME HEALTH AIDE', 'Home Health Aide'],
    ['SR. ACCOUNTANT', 'Sr. Accountant'],
    ['BUS DRIVER', 'Bus Driver'],
    ['SUMMIT MEDICAL SUPPLY', 'Summit Medical Supply'],
    ['UNIVERSITY OF TEXAS AT EL PASO', 'University of Texas at El Paso'],
    ['YMCA OF METRO ATLANTA', 'YMCA of Metro Atlanta'],
    ['CVS HEALTH', 'CVS Health'],
    ['H&R BLOCK', 'H&R Block'],
    ['PRECISION PARTS, INC.', 'Precision Parts, Inc.'],
    ['MCDONALD’S', 'McDonald’s'],
    ['IBM', 'IBM'],
    ['UPS', 'UPS'],
    ['UCLA', 'UCLA'],
    ['TARGET', 'Target'],
    ['Target', 'Target'],
    ['iRobot', 'iRobot']
  ])('writes %s as %s in a sentence', (typed, written) => expect(calmWords(typed)).toBe(written))

  const data = (): ResumeData => ({
    basics: { name: 'KAREN WHITFIELD, MBA', headline: '', email: 'karen@mail.test', phone: '404-555-0126', location: 'Atlanta, GA', links: [] },
    sections: [
      {
        id: 'x', kind: 'entries', title: 'Experience',
        items: [{ id: 'a', title: 'REGIONAL SALES MANAGER', subtitle: 'SUMMIT MEDICAL SUPPLY', date: '03/2014 – Present', location: '', url: '', urlLabel: '', bullets: ['Grew territory revenue from $2.1M to $4.8M in three years', 'Hired and trained 9 sales representatives'] }]
      },
      { id: 's', kind: 'skills', title: 'Skills', items: [{ id: 'r', label: '', value: 'Salesforce, Forecasting, Coaching' }] }
    ]
  })
  const doc = (): ResumeDoc => ({ format: 'resume-builder', version: 1, template: 'classic', font: null, data: data(), job: { ...emptyJob(), role: 'Sales Director', company: 'Northgate Foods' }, letter: { ...newLetter(), body: 'I would like to lead your sales team.' } }) as ResumeDoc

  it('says them calmly in a summary, a letter and an email, and leaves the resume as it is', () => {
    const now = new Date(2026, 11, 27)
    expect(draftSummary(data(), now)).toMatch(/^Regional Sales Manager with 12 years of experience, now at Summit Medical Supply\./)
    const letter = draftLetter(data(), { company: 'Northgate Foods', role: 'Sales Director', post: '' }, now)!
    expect(letter).toContain('regional sales manager')
    expect(letter).toContain('Summit Medical Supply')
    expect(letter).not.toMatch(/SUMMIT|REGIONAL/)
    expect(letterText(doc())).toMatch(/Sincerely,\nKaren Whitfield, MBA\n$/)
    const tex = renderLetter(doc())
    expect(tex).toContain('KAREN WHITFIELD, MBA')
    expect(tex).toMatch(/Sincerely,\\\\\[1\.4em\]\nKaren Whitfield, MBA/)
    const mail = note('follow-up', doc())
    expect(mail.body).toMatch(/Kind regards,\nKaren Whitfield, MBA\n404-555-0126$/)
    expect(JSON.stringify(prepare(doc(), now))).not.toMatch(/SUMMIT|REGIONAL/)
  })
})
