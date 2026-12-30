export interface Link {
  id: string
  label: string
  url: string
}

export interface Basics {
  name: string
  headline: string
  email: string
  phone: string
  location: string
  links: Link[]
}

export interface Entry {
  id: string
  title: string
  subtitle: string
  date: string
  location: string
  url: string
  urlLabel: string
  bullets: string[]
  /** Kept in the file but left out of the resume. */
  hidden?: boolean
  /** Bullets set aside for this version; they stay with the entry to put back. */
  aside?: string[]
}

export interface SkillRow {
  id: string
  label: string
  value: string
}

export interface ListItem {
  id: string
  text: string
}

export type Column = 'main' | 'side'

interface SectionBase {
  id: string
  title: string
  column?: Column
  /** Kept in the file but left out of the resume. */
  hidden?: boolean
}

export type Section =
  | (SectionBase & { kind: 'text'; body: string })
  | (SectionBase & { kind: 'entries'; items: Entry[] })
  | (SectionBase & { kind: 'skills'; items: SkillRow[] })
  | (SectionBase & { kind: 'list'; items: ListItem[] })

export type SectionKind = Section['kind']

export interface ResumeData {
  basics: Basics
  sections: Section[]
}

export type FontSource = 'template' | 'bundled' | 'system' | 'custom'

export interface FontChoice {
  family: string
  source: FontSource
  files?: FontFiles
  dir?: string
}

export interface FontFiles {
  regular: string
  bold?: string
  italic?: string
  boldItalic?: string
}

export interface ResumeDoc {
  format: 'resume-builder'
  version: 1
  template: string
  font: FontChoice | null
  /** Accent color as RRGGBB, for templates that use one. Unset keeps the template's own. */
  accent?: string
  page?: PageSetup
  /** The job this version is for. */
  job?: JobInfo
  /** The cover letter that goes with it. */
  letter?: Letter
  /** What the assistant is always to keep to in this one. */
  instructions?: string
  data: ResumeData
}

export interface Letter {
  /** Who it goes to, a line each: name, title, company. */
  to: string
  greeting: string
  /** Paragraphs with a blank line between; lines starting with "- " are bullets. */
  body: string
  closing: string
}

export type JobStatus = 'preparing' | 'sent' | 'interview' | 'offer' | 'closed'

export interface JobInfo {
  company: string
  role: string
  link: string
  status: JobStatus
  /** YYYY-MM-DD, or empty. */
  sent: string
  /** The day it was set back to "Preparing": the one above doesn't count then. */
  unsent?: string
  /** The last day to apply, if there is one. */
  closes?: string
  /** The last day you followed up, once you have. */
  followed?: string
  /** They said no themselves, or have written back after one: there is nothing left to write. */
  done?: boolean
  /** The day of the next interview, once it is known. */
  interview?: string
  /** When it starts, "14:30", once that is known too. */
  interviewAt?: string
  notes: string
  /** The job post's text, for keyword matching. */
  post: string
}

export interface PageSetup {
  paper: 'letter' | 'a4'
  /** Margins and space between lines: 0 is the template's own, -1 has more and 1 to 3 have less. */
  fit: -1 | 0 | 1 | 2 | 3
  /** Of the text. Without it, the template's own. */
  size?: 'small' | 'large'
  /** Keep this resume on one page: fit tightens and loosens on its own as it changes. */
  onePage?: boolean
  /** The name and the page number at the foot of every page after the first. */
  numbers?: boolean
}

export const newId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)
