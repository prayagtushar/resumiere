import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { asks, features, words } from '../src/shared/resume/asks'
import { START, WEIGHTS } from '../src/shared/resume/asksTable'
import { howToApply } from '../src/shared/resume/howToApply'

const rows = (file: string): string[] => readFileSync(new URL(`../eval/asks/${file}`, import.meta.url), 'utf8').trim().split('\n')
const found = (s: string): boolean => howToApply(s).length > 0

describe('what sounds like something whoever applies is asked', () => {
  // Ways to put it that no rule knows.
  it.each([
    'NO PHONE INQUIRIES PLEASE.',
    'Please only submit ONE application.',
    "Don't forget to mention Jay from HR on your resume.",
    'Applications without a resume will not be considered.',
    'Incomplete applications will not be considered.',
    'Say in your cover note which of our two sites you would prefer.',
    'Our interview answers must be your own, so no chatbot on a second screen.',
    'Scanned copies of your forklift ticket should be sent with the form.',
    'Do not include your home address, a town is enough.'
  ])('%s', (s) => expect(found(s)).toBe(true))
  it.each([
    'Please send your resume to jobs@alder.example.',
    'If you are interested, please email your resume to Dana Reed.',
    'Click the Apply Now button to submit your application.',
    'Apply today and help us bake better bread!',
    'Show us what you are made of!',
    'Bring your talent and your energy.',
    'You will answer the phone and write letters to customers.',
    'Send your certificates to HR once you are hired.',
    'We use an AI tool to sort applications.',
    'Please apply if you have baked for a living.'
  ])('nothing: %s', (s) => expect(found(s)).toBe(false))

  it('is found in most sentences it was never taught, and in few that only look like it', () => {
    const [yes, no] = [rows('unseen-yes.tsv').map((l) => l.split('\t')[1]), rows('unseen-no.txt')]
    expect(yes.filter(found).length / yes.length).toBeGreaterThan(0.75)
    expect(no.filter(found).length / no.length).toBeLessThan(0.08)
  })
  it('takes less under "How to apply", and more among what the job is', () => {
    const says = (post: string): string[] => howToApply(post).map((d) => d.says)
    const visits = 'Visits to the yard are welcome on Saturday mornings.'
    expect(says(`We sell timber.\n${visits}`)).toEqual([])
    expect(says(`We sell timber.\n\nHow to apply\n${visits}\n\nAbout us\n${visits}`)).toEqual([visits])
    const duty = 'Post vacancies on our careers page and archive the applications.'
    expect(says(duty)).toEqual([duty])
    expect(says(`Your responsibilities:\n- Greet everybody who comes in\n- ${duty}`)).toEqual([])
    // The list is over where the text goes on.
    expect(says(`Responsibilities\n\nGreet everybody who comes in.\n\nPlease only submit ONE application.`)).toEqual(['Please only submit ONE application.'])
  })
  it('gives way to what is certain where there is too much', () => {
    const sure = Array.from({ length: 5 }, (_, i) => `Please include reference number ${i} in your application.`)
    const less = ['Please only submit ONE application.', 'Say in your cover note which of our two sites you would prefer.']
    const says = howToApply([...less, ...sure].join('\n')).map((d) => d.says)
    expect(says).toHaveLength(6)
    expect(says).toEqual(expect.arrayContaining(sure))
  })
})

describe('the table', () => {
  const lines = WEIGHTS.trim().split('\n').map((l) => l.split('|'))
  it('has a weight in front of each line, and everything once', () => {
    expect(Number.isFinite(START)).toBe(true)
    expect(lines.every(([w, ...known]) => Number.isInteger(Number(w)) && Number(w) !== 0 && known.length > 0)).toBe(true)
    const all = lines.flatMap(([, ...known]) => known)
    expect(new Set(all).size).toBe(all.length)
  })
  it('holds no word but those of the made-up sentences', () => {
    const own = new Set(['', '^', '$', '_', ...[...rows('yes.tsv'), ...rows('no.tsv')].flatMap((l) => words(l.split('\t').at(-1)!))])
    const others = lines.flatMap(([, ...known]) => known).flatMap((f) => f.replace(/^[+^](?! )/, '').split(' ')).filter((w) => !own.has(w) && !/^(?:[A-Z]+|len\d)$/.test(w))
    expect(others).toEqual([])
  })
  it('reads a sentence the same whatever its quotes, links and numbers are', () => {
    expect(words('Don’t write to jobs@alder.example or https://alder.example/a?b=1 before May 5, 2027.')).toEqual(["don't", 'write', 'to', '<mail>', 'or', '<url>', 'before', 'may', '#', '#'])
    expect([...features('Resume!')]).toContain('^RESUME RESUME')
    expect(asks('')).toBeLessThan(0)
  })
})
