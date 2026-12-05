import type { FontFiles } from './resume/types'

export interface InstalledFont {
  dir: string
  family: string
  source: 'custom' | 'google'
  files: FontFiles
}

export interface CatalogFont {
  id: string
  family: string
  category: string
  weights: number[]
  styles: string[]
  subsets: string[]
  defSubset: string
  type: 'google' | 'other'
}

export interface FontImportResult {
  installed: InstalledFont[]
  skipped: { file: string; reason: string }[]
}
