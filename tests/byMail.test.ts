import { describe, expect, it } from 'vitest'
import { applyAddress, askedReference, askedSubject } from '../src/shared/resume/byMail'

describe('the address to apply at', () => {
  const at = (post: string): string | null => applyAddress(post)
  it('is found where a post asks for the resume', () => {
    expect(at('To apply, send your resume to ana.ruiz@harborhouse.example.')).toBe('ana.ruiz@harborhouse.example')
    expect(at('Interested? Email Ana at ana@harborhouse.example or call (312) 555-0142.')).toBe('ana@harborhouse.example')
    expect(at('How to apply\nPlease send your CV and a cover letter to:\nMs. Ana Ruiz\nana@harborhouse.example')).toBe('ana@harborhouse.example')
    expect(at('Questions about parking: desk@harborhouse.example\nResumes: jobs@harborhouse.example')).toBe('jobs@harborhouse.example')
    expect(at('Drop us a line at careers.chicago@harborhouse.example')).toBe('careers.chicago@harborhouse.example')
    expect(at('Send resumes to jobs [at] harborhouse (dot) example')).toBe('jobs@harborhouse.example')
    expect(at('Bitte senden Sie Ihren CV an team@harborhouse.example')).toBe('team@harborhouse.example')
  })
  it('is not one that is there for something else', () => {
    expect(at('If you need an accommodation to apply, email hr@harborhouse.example.')).toBeNull()
    expect(at('Beware of job scams: we only write from @harborhouse.example addresses. Report fraud to security@harborhouse.example')).toBeNull()
    expect(at('No unsolicited resumes from agencies, please. Reach talent@harborhouse.example only with a signed agreement with our agency team.')).toBeNull()
    expect(at('Our privacy notice explains how we use your application. Write to privacy@harborhouse.example.')).toBeNull()
    expect(at('Harbor House, hello@harborhouse.example, is a family business.')).toBeNull()
    expect(at('Apply on our website.')).toBeNull()
  })
  it('is the right one of two', () => {
    expect(at('For accommodations write to hr@harborhouse.example. To apply, send your resume to kitchen@harborhouse.example. Privacy: privacy@harborhouse.example')).toBe('kitchen@harborhouse.example')
    expect(at('Contact Ben (ben@harborhouse.example) with questions about the job. Send applications to jobs@harborhouse.example.')).toBe('jobs@harborhouse.example')
  })
})

describe('what the subject has to say', () => {
  it('is taken from the post when it is spelled out', () => {
    expect(askedSubject('Email us with the subject line “Line Cook – Evenings”.')).toBe('Line Cook – Evenings')
    expect(askedSubject('Send your resume with "Host 2026" in the subject line.')).toBe('Host 2026')
    expect(askedSubject('Use the subject: "Night Baker"')).toBe('Night Baker')
    expect(askedSubject('Subject matter experts in “food safety” are welcome.')).toBe('')
    expect(askedSubject('Please put the job title in the subject line.')).toBe('')
  })
  it('has the reference they ask for', () => {
    expect(askedReference('Please quote reference HR/204 when applying.')).toBe('HR/204')
    expect(askedReference('Quoting ref: AB-1207')).toBe('AB-1207')
    expect(askedReference('Ask for a quote. Reference checks are required.')).toBe('')
  })
})
