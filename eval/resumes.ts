import type { ResumeDoc } from '../src/shared/resume/types'

/** Two invented people. Every figure on these pages is listed here, so a new one in an answer is the model's own. */
export const dana: ResumeDoc = {
  format: 'resume-builder',
  version: 1,
  template: 'modern',
  font: null,
  data: {
    basics: {
      name: 'Dana Whitlock',
      headline: 'Warehouse Supervisor',
      email: 'dana@mail.example',
      phone: '(503) 555-0148',
      location: 'Portland, OR',
      links: []
    },
    sections: [
      {
        id: 'sum',
        title: 'Summary',
        kind: 'text',
        body: 'Warehouse supervisor who runs two shifts at a regional distribution centre. I have spent most of my career on the floor and I know the picking process well. I like training people and keeping the dock moving.'
      },
      {
        id: 'exp',
        title: 'Experience',
        kind: 'entries',
        items: [
          {
            id: 'a',
            title: 'Warehouse Supervisor',
            subtitle: 'Alder & Finch',
            date: '2021 – Present',
            location: 'Portland, OR',
            url: '',
            urlLabel: '',
            bullets: [
              'Lead 14 pickers across two shifts',
              'Trained new hires',
              'Reduced mis-picks by introducing a second scan at the dock'
            ]
          },
          {
            id: 'b',
            title: 'Forklift Operator',
            subtitle: 'Juniper Freight',
            date: '2018 – 2021',
            location: 'Portland, OR',
            url: '',
            urlLabel: '',
            bullets: ['Loaded trucks', 'Kept the yard log up to date']
          }
        ]
      },
      {
        id: 'ski',
        title: 'Skills',
        kind: 'skills',
        items: [{ id: 'k1', label: 'Tools', value: 'SAP, Excel' }]
      },
      {
        id: 'cer',
        title: 'Certifications',
        kind: 'list',
        items: [{ id: 'c1', text: 'Forklift license' }]
      }
    ]
  }
}

export const arjun: ResumeDoc = {
  format: 'resume-builder',
  version: 1,
  template: 'modern',
  font: null,
  data: {
    basics: {
      name: 'Arjun Mehta',
      headline: 'Backend Engineer',
      email: 'arjun@mail.example',
      phone: '+91 98200 55501',
      location: 'Pune, India',
      links: []
    },
    sections: [
      {
        id: 'sum',
        title: 'Summary',
        kind: 'text',
        body: 'Backend engineer with experience in building and maintaining various different APIs and services for payments. I am very passionate about reliability and about writing code that other people can read and maintain over time.'
      },
      {
        id: 'exp',
        title: 'Experience',
        kind: 'entries',
        items: [
          {
            id: 'n',
            title: 'Backend Engineer',
            subtitle: 'Nimbus Labs',
            date: '2022 – Present',
            location: 'Pune, India',
            url: '',
            urlLabel: '',
            bullets: [
              'Was responsible for the payments API that the mobile app and the web checkout both use',
              'Added a caching layer in front of the pricing service',
              'Me and the team was on-call for the checkout services and writes the runbooks'
            ]
          },
          {
            id: 'k',
            title: 'Software Engineer',
            subtitle: 'Kestrel Systems',
            date: '2020 – 2022',
            location: 'Mumbai, India',
            url: '',
            urlLabel: '',
            bullets: [
              'Built internal tools for the support team',
              'Moved the nightly reports from cron scripts to a job queue'
            ]
          }
        ]
      },
      {
        id: 'ski',
        title: 'Skills',
        kind: 'skills',
        items: [
          { id: 'k1', label: 'Languages', value: 'Python, TypeScript, SQL' },
          { id: 'k2', label: 'Infrastructure', value: 'PostgreSQL, Redis, Docker' }
        ]
      },
      {
        id: 'edu',
        title: 'Education',
        kind: 'entries',
        items: [
          {
            id: 'e',
            title: 'B.E. Computer Engineering',
            subtitle: 'University of Pune',
            date: '2016 – 2020',
            location: 'Pune, India',
            url: '',
            urlLabel: '',
            bullets: []
          }
        ]
      }
    ]
  }
}
