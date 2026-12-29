import { describe, expect, it } from 'vitest'
import { applyAddress, askedReference, askedSubject, chatNumber, filledSubject, referenceIn, shownNumber, wholeNumber } from '../src/shared/resume/byMail'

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
    // Help with the form, a chat beforehand, a box with another job.
    for (const post of [
      'If you require reasonable adjustments during the process, please contact recruitment@harborhouse.example.',
      'If you have any questions about your application, contact careers@harborhouse.example.',
      'For an informal discussion about the role, email ana.ruiz@harborhouse.example before you apply.',
      'If you would like this pack in another format, email jobs@harborhouse.example.',
      'Trouble with the form? Write to hr@harborhouse.example.',
      'To be removed from our mailing list, write to jobs@harborhouse.example.',
      'We do not accept applications by email. careers@harborhouse.example',
      'Harbor House, hrdesign@harborhouse.example, is a family business.'
    ])
      expect(at(post), post).toBeNull()
  })
  it('is one for questions too when the resume goes there', () => {
    expect(at('Send your CV to ana@harborhouse.example, and write there with any questions.')).toBe('ana@harborhouse.example')
    expect(at('For more information or to submit your resume, email jobs@harborhouse.example.')).toBe('jobs@harborhouse.example')
    expect(at('Interested candidates can share their profile at hr@harborhouse.example. For queries call 98765 43210.')).toBe('hr@harborhouse.example')
    // Copied without its line breaks.
    expect(at('Work location: Pune Please note Email Id: hr@harborhouse.example Please reach us on 98765 43210 For more information log on to harborhouse.example')).toBe('hr@harborhouse.example')
    expect(at('Please reach me if you have any queries. Interested? Refer your friends ASAP. Regards, Priya hr@harborhouse.example')).toBe('hr@harborhouse.example')
  })
  it('is the one for whoever wants to ask or to apply', () => {
    for (const post of [
      'For more information or to apply, please email jobs@harborhouse.example',
      'To apply, or for an informal chat about the role, email jobs@harborhouse.example',
      'If you are interested or have any questions, please email jobs@harborhouse.example.',
      'Interested candidates can contact jobs@harborhouse.example for more information.',
      'Please email jobs@harborhouse.example with your resume and any questions you may have',
      'Please direct questions and applications to jobs@harborhouse.example',
      'Applications and queries to jobs@harborhouse.example',
      'Apply by email to jobs@harborhouse.example or call (312) 555-0142 to discuss the role.',
      'If this sounds like you, email jobs@harborhouse.example for further information.',
      'Please submit a cover letter answering the following questions to jobs@harborhouse.example',
      'Email applications to jobs@harborhouse.example; applications by phone will not be accepted'
    ])
      expect(at(post), post).toBe('jobs@harborhouse.example')
    for (const post of [
      'For more information about how to apply, email jobs@harborhouse.example',
      'If you are unable to apply online, please email jobs@harborhouse.example for a different format',
      'If you need any adjustments to help you apply, please contact jobs@harborhouse.example.',
      'If you have trouble applying online or have questions, email jobs@harborhouse.example',
      'If you would like to discuss the role before you apply, email jobs@harborhouse.example'
    ])
      expect(at(post), post).toBeNull()
  })
  it('is where the resume goes, and not where only questions go', () => {
    for (const post of [
    'Please send your resume and cover letter to ana@x.example.', 'To apply, email Ana at ana@x.example.', 'Interested? Email ana@x.example', 'Having trouble applying? Send your application to ana@x.example instead.',
    'How to apply: send a CV. Queries and applications: ana@x.example', 'CVs to ana@x.example by Friday', 'Email your application to ana@x.example; for questions call (503) 555-0142.', 'Reach out to ana@x.example with your resume',
    'To apply or for more information, email ana@x.example', 'For questions and applications write to ana@x.example', 'To apply, or if you have any questions, please contact ana@x.example', 'To apply or ask questions, email ana@x.example',
    'Apply online or email your CV to ana@x.example', 'Apply online at x.example/jobs or by email to ana@x.example', 'Please apply by email to ana@x.example with your CV; questions are welcome', 'Interested? Apply online or write to ana@x.example',
    'Applications and questions to ana@x.example, please.', 'Apply here: ana@x.example', 'To apply, or for an informal chat, contact Ana at ana@x.example', 'If you are interested in this role, email ana@x.example', 'Interested in joining us? Email ana@x.example'
    ]) expect(applyAddress(post), post).toBe('ana@x.example')
    for (const post of [
    'Questions? Email ana@x.example. Apply at x.example/jobs', 'For questions about this role, contact Ana Ruiz at ana@x.example. Apply online.', 'Applicants with questions can write to ana@x.example.', 'If you have questions before you apply, email ana@x.example',
    'If you are interested in learning more or have questions, email ana@x.example. Applications through our website only.', 'To apply online visit x.example/jobs or email ana@x.example for further information.', 'Apply now via our careers page; questions to ana@x.example',
    'Apply with your LinkedIn profile, or email ana@x.example to discuss the role', 'Interested candidates are welcome to discuss the role informally with Ana Ruiz (ana@x.example) before applying online.', 'Please apply through the portal and direct any questions to ana@x.example',
    'Apply through our website. Interested in a chat first? Email ana@x.example', 'Want to apply but have questions? ana@x.example', 'If you need help with your application, contact ana@x.example', 'Interested candidates should apply online; questions may be sent to ana@x.example.',
    'Interested persons may apply at x.example/careers or contact Ana at ana@x.example with questions.', 'Interested? Apply through our website or contact Ana (ana@x.example) for more information.'
    ]) expect(applyAddress(post), post).toBeNull()
  })
  it('is the right one of two', () => {
    expect(at('For accommodations write to hr@harborhouse.example. To apply, send your resume to kitchen@harborhouse.example. Privacy: privacy@harborhouse.example')).toBe('kitchen@harborhouse.example')
    expect(at('Contact Ben (ben@harborhouse.example) with questions about the job. Send applications to jobs@harborhouse.example.')).toBe('jobs@harborhouse.example')
    expect(at('For adjustments write to recruitment@harborhouse.example. Send your CV to ana@harborhouse.example.')).toBe('ana@harborhouse.example')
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
  it('is not the one for another mail', () => {
    const asks = 'If you need an accommodation, email hr@harborhouse.example with the subject line "Accommodation Request".'
    expect(askedSubject(asks)).toBe('')
    expect(askedSubject(`${asks} To apply, send your resume to jobs@harborhouse.example with the subject "Night Baker".`)).toBe('Night Baker')
    expect(askedSubject('To leave our mailing list, reply with "Remove" in the subject.')).toBe('')
  })
  it('has their name and the job where the post leaves them open', () => {
    const put = (said: string, role = 'Office Manager'): string => filledSubject(said, 'Dana Whitfield', role)
    for (const [said, is] of [
      ['Office Manager - Your Name', 'Office Manager - Dana Whitfield'],
      ['Your Full Name – Job Title', 'Dana Whitfield – Office Manager'],
      ['[Your Name] - [Position]', 'Dana Whitfield - Office Manager'],
      ['Application for <Job Title>: <Name>', 'Application for Office Manager: Dana Whitfield'],
      ['Name_Position Applied For', 'Dana Whitfield_Office Manager'],
      ['Chef (your name)', 'Chef Dana Whitfield'],
      ['Application from YourName', 'Application from Dana Whitfield'],
      ['Office Manager - <Location>', 'Office Manager - [Location]'],
      ['Office Manager - [years of experience]', 'Office Manager - [years of experience]'],
      ['Office Manager - First Last', 'Office Manager - Dana Whitfield'],
      ['Lastname, Firstname - Job Title', 'Dana Whitfield - Office Manager'],
      ['FirstName_LastName_Position', 'Dana Whitfield_Office Manager'],
      ['Office Manager_Your Location', 'Office Manager_[your location]'],
      ['Office Manager_Exp_CTC_Notice Period', 'Office Manager_[exp]_[CTC]_[notice period]'],
      ['Office Manager - Total Experience - Current CTC', 'Office Manager - [total experience] - [current CTC]'],
      // Nothing open.
      ['Host 2026', 'Host 2026'],
      ['Brand Name Manager', 'Brand Name Manager'],
      ['Last Mile Driver', 'Last Mile Driver'],
      ['Customer Experience Lead', 'Customer Experience Lead'],
      ['Sales Executive (Nagpur)', 'Sales Executive (Nagpur)'],
      ['', '']
    ])
      expect(put(said), said).toBe(is)
    expect(put('Name - Position', '')).toBe('Dana Whitfield - [job title]')
    expect(filledSubject('Host - Your Name', '', '')).toBe('Host - [your name]')
  })
  it('has the reference they ask for', () => {
    expect(askedReference('Please quote reference HR/204 when applying.')).toBe('HR/204')
    expect(askedReference('Quoting ref: AB-1207')).toBe('AB-1207')
    expect(askedReference('Ask for a quote. Reference checks are required.')).toBe('')
    for (const [post, ref] of [
      ['Please quote reference no. 4471 in the subject line.', '4471'],
      ['Send your resume with job no. 4471 in the subject line.', '4471'],
      ['Please include job #18641 in the subject line.', '18641'],
      ['Email your resume to jobs@alder.example, and include position code XM24038 in the subject line.', 'XM24038'],
      ['Please reference Job ID 24735.', '24735'],
      ['Reference requisition #001260 in the subject line.', '001260'],
      ['Refer to job number 2649009.', '2649009'],
      ['Send your resume with the job posting# 2021791 referenced in the subject line.', '2021791'],
      ['Indicate the position reference code (Ref# RSPE322AM) for which you are applying.', 'RSPE322AM'],
      ['Experience with posting 360 journal entries a month.', ''],
      ['Works with reference to the 2023-24 budget.', ''],
      ['You will work with the vacancy team in 2026.', '']
    ])
      expect([post, askedReference(post)]).toEqual([post, ref])
  })
  it('finds the number a post goes by', () => {
    for (const [post, ref] of [
      ['Nurse\nJob ID: 2024-23762\nWe care for people.', '2024-23762'],
      ['Auto req ID: 416725BR\nBaker', '416725BR'],
      ['REF: JOB-4319', 'JOB-4319'],
      ['Job#: 2025796', '2025796'],
      ['Vacancy reference: LC-2231. Send your CV to jobs@alder.example.', 'LC-2231'],
      // What they ask to be quoted comes first.
      ['Job ID: 2024-23762\nPlease quote reference HR/204.', 'HR/204'],
      ['Job location: 960 Clear Lake Blvd', ''],
      ['Req: 5-10 years of experience', ''],
      ['References: 3 required', ''],
      ['Posted 2026-12-20', '']
    ])
      expect([post, referenceIn(post)]).toEqual([post, ref])
  })
})

describe('the number to apply at on WhatsApp', () => {
  it('is found beside the word or after it', () => {
    for (const [post, number] of [
      ['Interested candidates can WhatsApp their CV to 98765 43210.', '98765 43210'],
      ['WhatsApp your resume on +91-9876543210', '+91-9876543210'],
      ['Contact: Priya - 9876543210 (WhatsApp)', '9876543210'],
      ['98765 43210 (WhatsApp only). Office: 0120 456 7890', '98765 43210'],
      ['Call 011-71227122 Whats App number- 98765 43210, 91234 56780 Send CV and photos', '98765 43210'],
      ['WhatsApp 98765 43210 91234 56780', '98765 43210'],
      ['WhatsApp us @ 09789004777DIAL - 09952996611', '09789004777'],
      ['WhatsApp (10 AM to 6 PM) your CV before 28.12.2026 to 98765-43210', '98765-43210'],
      ['For queries WhatsApp 91234 56780. Send your resume on WhatsApp to 98765 43210', '98765 43210'],
      ['WhatsApp your CV.\n\nHR Team\n98765 43210', '98765 43210'],
      ['Apply here: https://wa.me/919876543210?text=Hi', '+919876543210'],
      ['https://api.whatsapp.com/send?text=Hello&phone=919876543210', '+919876543210'],
      // As it comes off the clipboard of a phone.
      ['WhatsApp – \u202a+91\u00a098765\u00a043210\u202c', '+91 98765 43210']
    ])
      expect(chatNumber(post), post).toBe(number)
  })
  it('is not any number near the word', () => {
    for (const post of [
      'Join our WhatsApp group for job updates. Tel 022 2345 6789',
      'https://chat.whatsapp.com/Kj8sTy2Lq',
      'Experience with the WhatsApp Business API, 3 years',
      'WhatsApp us. Salary 25000 - 35000',
      'We never contact applicants on WhatsApp. Report fake offers at 98765 43210',
      'WhatsApp your CV. Freephone (800) 555-0142',
      'WhatsApp your CV.\n\nHR Team\n98765 43210\n91234 56780',
      'Call 98765 43210 to apply.'
    ])
      expect(chatNumber(post), post).toBeNull()
  })
  it('gets its country from the post, the resume or the paper', () => {
    expect(wholeNumber('+44 (0)7911 123456')).toBe('447911123456')
    expect(wholeNumber('0091 98765 43210')).toBe('919876543210')
    expect(wholeNumber('98765 43210')).toBe('919876543210')
    expect(wholeNumber('09876543210', { a4: true })).toBe('919876543210')
    expect(wholeNumber('(312) 555-0142')).toBe('13125550142')
    expect(wholeNumber('07911 123456', { a4: true })).toBe('447911123456')
    expect(wholeNumber('07738 766644', { a4: true, post: 'Pay: INR 25,000' })).toBe('917738766644')
    expect(wholeNumber('050 123 4567', { a4: true, own: '+971 52 765 4321' })).toBe('971501234567')
    expect(wholeNumber('98765 43210', { a4: true, own: '+44 7911 123456' })).toBe('919876543210')
    // Nobody can tell, so you are asked.
    for (const said of ['050 123 4567', '12345', '', 'priya']) expect(wholeNumber(said, { a4: true }), said).toBe('')
  })
  it('is shown in the way people read it', () => {
    expect(['919876543210', '13125550142', '447911123456', '971501234567', ''].map(shownNumber)).toEqual(['+91 98765 43210', '+1 (312) 555-0142', '+44 7911 123456', '+971501234567', ''])
  })
})
