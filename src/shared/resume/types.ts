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
  page?: PageSetup
  data: ResumeData
}

export interface PageSetup {
  paper: 'letter' | 'a4'
  fit: 0 | 1 | 2 | 3
  /** Keep this resume on one page: fit tightens and loosens on its own as it changes. */
  onePage?: boolean
}

export const newId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)
