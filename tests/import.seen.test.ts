import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseResumeText, pdfResumeText } from '../src/shared/resume/importer'
import { seenItems, type Seen } from '../src/shared/resume/seen'
import type { Entry } from '../src/shared/resume/types'

/** What macOS makes out on scan.jpg (src-tauri/src/ocr.rs reads the same file): an invented resume, a little crooked. */
const scan = JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures/import/scan.json'), 'utf8')) as Seen[]
const read = (lines: Seen[]): ReturnType<typeof parseResumeText> => parseResumeText(pdfResumeText([seenItems(lines, 612, 792)]), true)
/** The same page, turned by some more degrees about its corner. */
const turned = (lines: Seen[], degrees: number): Seen[] => {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)]
  const at = (x: number, y: number): [number, number] => [(x * 612 * cos - y * 792 * sin) / 612, (x * 612 * sin + y * 792 * cos) / 792]
  return lines.map((l) => {
    const [[x1, y1], [x2, y2]] = [at(l.x1, l.y1), at(l.x2, l.y2)]
    return { ...l, x1, y1, x2, y2, words: l.words && at(l.words, l.y1)[0] }
  })
}

describe('a resume read off a picture', () => {
  for (const [how, lines] of [['as it was scanned', scan], ['laid down straight', turned(scan, 1.5)], ['more crooked still', turned(scan, -2)]] as const)
    it(`is taken apart like any other, ${how}`, () => {
      const { basics, sections } = read(lines)
      expect(basics).toMatchObject({ name: 'MARIA LOPEZ-GARCIA, RN, BSN', email: 'maria.lopez@example.com', phone: '(512) 555-0148', location: 'Austin, TX 78704' })
      expect(sections.map((s) => s.title)).toEqual(['Summary', 'Experience', 'Education', 'Licenses & Certifications', 'Skills', 'References'])
      const jobs = (sections[1] as { items: Entry[] }).items
      expect(jobs.map((j) => [j.title, j.subtitle, j.date])).toEqual([
        ['Charge Nurse, Cardiac ICU', "St. David's Medical Center", 'March 2021 - Present'],
        ['Staff Nurse, Medical ICU', "St. David's Medical Center", 'June 2018 - February 2021'],
        ['Registered Nurse, Step-Down', 'Dell Seton Medical Center', '07/2016 - 05/2018']
      ])
      // The bullet that goes on over a second line is one bullet.
      expect(jobs[0].bullets).toHaveLength(3)
      expect(jobs[0].bullets[1]).toMatch(/^Cut central-line infections .* was later adopted by three other units in the hospital$/)
    })

  it('makes nothing of nothing', () => {
    expect(seenItems([], 612, 792)).toEqual([])
    expect(seenItems([{ text: '  ', x1: 0, y1: 0, x2: 1, y2: 0, h: 0.01 }, { text: 'x', x1: 0, y1: 0, x2: 0, y2: 0, h: 0 }], 612, 792)).toEqual([])
  })
})
