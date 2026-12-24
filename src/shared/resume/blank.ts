import { newId, type Entry, type ResumeData } from './types'

export const emptyEntry = (): Entry => ({ id: newId(), title: '', subtitle: '', date: '', location: '', url: '', urlLabel: '', bullets: [''] })

/** An empty resume with the sections almost everyone needs. Blank parts never print. */
export const blankData = (): ResumeData => ({
  basics: { name: '', headline: '', email: '', phone: '', location: '', links: [{ id: newId(), label: '', url: '' }] },
  sections: [
    { id: newId(), kind: 'entries', title: 'Experience', items: [emptyEntry()] },
    { id: newId(), kind: 'entries', title: 'Education', items: [emptyEntry()] },
    { id: newId(), kind: 'skills', title: 'Skills', items: [{ id: newId(), label: '', value: '' }] }
  ]
})
