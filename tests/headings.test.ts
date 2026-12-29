import { describe, expect, it } from 'vitest'
import { kindOf } from '../src/shared/resume/headings'

describe('what a heading says the section is about', () => {
  it.each([
    ['work', 'Experience|Work Experience|Employment History|Work History|Job History|Jobs|Professional History|Professional Background|Career Highlights|Internships|Customer Service Experience|Food Service Experience|Field Service Experience|Project Management Experience|School Counseling Experience|High School Teaching Experience|Teaching|Military Service|Clinical Rotations|Academic Appointments|Positions Held|Community Pharmacy Experience|Community Nursing Experience|Community Care Experience|Community Health Work'],
    ['education', 'Education|EDUCATION & TRAINING|Academic Background|Academic Qualifications|Qualifications|High School|Schooling|Degrees|Relevant Coursework'],
    ['projects', 'Projects|Personal Projects|Course Projects|Academic Projects|School Projects|Project Work|Project Experience|Portfolio|Open-Source Contributions'],
    ['volunteer', 'Volunteering|Volunteer Experience|Leadership|Leadership Experience|Community Service|Community Work|Community Involvement|Extracurricular Activities|Positions of Responsibility|Professional Service'],
    [null, 'Awards|Publications|Certifications|Research|International Exposure|Networking|Career Objective|References|']
  ] as const)('%s', (kind, headings) => {
    for (const h of headings.split('|')) expect([h, kindOf(h)]).toEqual([h, kind])
  })
})
