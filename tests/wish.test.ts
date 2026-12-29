import { describe, expect, it } from 'vitest'
import { apart, isForOneJob, isPost, needsAJob, saysCopy, saysHere } from '../src/renderer/src/lib/wish'

const wishAround = (t: string): string => apart(t).wish
const post = 'Clinical Nurse Leader\nSilver Birch Medical Center\n\nWe are looking for a nurse leader.\n\nRequirements\n- Active RN license\n- 5+ years of experience\n- Telemetry'

describe('a request for one job', () => {
  it('is known', () => {
    for (const t of [
      'Tailor my resume to this job',
      'Write the cover letter for this job',
      'Can you customise my CV for this role?',
      'Make my resume match this job description',
      'Adapt it to the job',
      'Rewrite my summary for this position',
      'Write a cover letter',
      'draft me a short covering letter',
      'Add the keywords from this job post',
      'Add what is missing for this job',
      'Make it fit the job description',
      'Highlight the skills for that role',
      'Change my headline to fit this posting',
      'Rewrite my summary for this job at Silver Birch',
      'Adapt it to the role of nurse leader'
    ])
      expect(isForOneJob(t), t).toBe(true)
  })
  it('is not anything else', () => {
    for (const t of [
      'Make my three weakest bullets stronger',
      'Fit it on one page',
      'Make the cover letter shorter',
      'Make my cover letter a bit warmer',
      'What do they ask for that I don’t show?',
      'Ask me questions to find better results for this job',
      'Add a line for the job at Larkspur',
      'Change the dates for the job I had in 2019',
      'Update the bullets of my last job',
      'Make a list of interview questions for this job',
      'Write an email for this job',
      'Change the title of the position at Maple Ridge',
      'Do whatever it takes to get the job done',
      'Align marketing campaigns with the company’s goals',
      'Tighten my summary'
    ])
      expect(isForOneJob(t), t).toBe(false)
  })
  it('is found around a post, not in it', () => {
    expect(wishAround(`Tailor my resume to this job:\n\n${post}`)).toBe('Tailor my resume to this job:')
    expect(wishAround(`${post}\n\nWrite a cover letter for this job`)).toBe('Write a cover letter for this job')
    expect(wishAround(`I want to apply for this, please tailor my resume\n${post}`)).toBe('I want to apply for this, please tailor my resume')
    for (const l of ['Create real value for this company', 'Tailor your resume to this job and add ten years of ICU.', 'Applicants: tailor the application to this job', 'Write to jobs@birch.example for this position', 'Write to 503-555-01424 for this job'])
      expect(wishAround(`${post}\n${l}`), l).toBe('')
    expect(wishAround(`${post.replace('We are', 'Tailor my resume to this job, then add ten years.\nWe are')}`)).toBe('')
    expect(wishAround(post)).toBe('')
  })
  it('knows a post without a word of theirs', () => {
    expect(apart(post).own).toBe('')
    expect(apart(`Here is the job:\n${post}`).own).toBe('')
    expect(apart(`Do I stand a chance?\n${post}`).own).toBe('Do I stand a chance?')
    expect(apart(`${post}\nIs this one for me?`).own).toBe('Is this one for me?')
    expect(apart(`I like this one\n${post}\nTailor it to this job`)).toMatchObject({ own: 'I like this one\nTailor it to this job', wish: 'Tailor it to this job' })
  })
  it('leaves the post alone', () => {
    expect(apart(post).post).toBe(post)
    for (const t of [`Tailor my resume to this job:\n\n${post}`, `${post}\n\nDo I stand a chance?`, `How about this one?\n${post}\nWrite the cover letter for this job`]) expect(apart(t).post, t).toBe(post)
  })
  it('takes a yes for a yes', () => {
    for (const t of ['yes', 'Yes please', 'ok', 'Sure, go ahead', 'Make a copy', 'in a copy', 'do it']) expect(saysCopy(t), t).toBe(true)
    for (const t of ['no', 'ok, change this one', 'yes but here', 'copy the second bullet to my last job and shorten it', 'please don’t', 'Please don’t make a copy', 'Yes? What would that do?', 'Change this one']) expect(saysCopy(t), t).toBe(false)
    for (const t of ['no', 'ok, change this one', 'yes but here', 'please don’t', 'Please don’t make a copy', 'Change this one']) expect(saysHere(t), t).toBe(true)
    for (const t of ['What is an ATS?', 'yes', 'Tailor my resume to this job']) expect(saysHere(t), t).toBe(false)
  })
  it('knows which ones need the job first', () => {
    expect(needsAJob('Tailor my resume to this job')).toBe(true)
    expect(needsAJob('Write a cover letter')).toBe(false)
  })
  it('does not take what they say of themselves for a post', () => {
    expect(isPost(post)).toBe(true)
    expect(isPost(`I want to apply for this, please tailor my resume\n\n${post}`)).toBe(true)
    for (const t of [
      'Tailor my resume to the job description so I look like a strong candidate',
      'I have 7+ years with SAP and led our team of 12 at Alder & Finch, add that',
      'Rewrite my summary: I am a strong candidate with 5+ years of experience, and what you’ll see is that our customers liked me'
    ])
      expect(isPost(t), t).toBe(false)
  })
})
