import { useEffect, useRef, useState } from 'react'
import { askDetails, changedDetails, outdated, retired, saysChanged, saysSent, stillOld, withDetails, type Detail } from '../../../shared/resume/details'
import { isApplication } from '../../../shared/resume/job'
import type { Basics, ResumeDoc } from '../../../shared/resume/types'

type Answer = { label: string; run(): void }
/** A question that waits on the screen. */
export interface Asked {
  open(): boolean
  withdraw(): void
}

interface Host {
  /** The resume in the form. */
  open: { key: string; path: string | null; resume: ResumeDoc } | null
  /** Every resume in the folder by its path, or null while they are read. */
  docs: ReadonlyMap<string, ResumeDoc> | null
  nameOf(abs: string): string
  /** Changes a resume where it is: in the form if it is open (null for one without a file), or in its file. */
  edit(abs: string | null, how: (r: ResumeDoc) => ResumeDoc): Promise<void>
  /** These files say something else now. */
  onChanged(files: string[]): Promise<void>
  ask(text: string, yes: Answer, no: Answer): Asked
  say(text: string, how?: boolean | 'hint', action?: Answer): void
  onShowApplications(): void
}

interface Seen {
  key: string
  path: string | null
  oneJob: boolean
  /** As they were when it was opened, or when the last question about them was answered. */
  was: Basics
  now: Basics
  /** What the last question was about. */
  asked?: Basics
}

const KEY = 'rb-old-details'
function read(): Detail[] {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(kept) ? kept : []
  } catch {
    return []
  }
}

const inDetails = (t: EventTarget | null): boolean => t instanceof Element && !!t.closest('[data-at^="basics."]')

/** Your name, phone and email are the same on every resume. Once one of them is changed here, the others that still have
 *  the old one are offered to follow. What comes back is the old ones you gave up, for a resume or a letter that turns
 *  up with them later. */
export function useDetails(p: Host): { old: Detail[]; keepOld(next: Detail[]): void } {
  const [old, setOld] = useState(read)
  const host = useRef({ ...p, old })
  host.current = { ...p, old }
  const seen = useRef<Seen | null>(null)
  const question = useRef<Asked | null>(null)
  const keepOld = (next: Detail[]): void => {
    setOld(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
    }
  }

  /** Who still has the old ones, by now. */
  const look = (s: Seen, changes: Detail[]): { change: string[]; sent: string[]; letter: boolean; others: Map<string, ResumeDoc> } => {
    const { docs, open } = host.current
    const others = new Map([...(docs ?? [])].filter(([abs]) => abs !== s.path).map(([abs, d]) => [abs, open?.path === abs ? open.resume : d]))
    return { ...stillOld(others, changes, s.was, s.now), letter: open?.key === s.key && outdated(open.resume, changes).length > 0, others }
  }

  const carry = async (s: Seen, changes: Detail[]): Promise<void> => {
    const { change, sent, letter } = look(s, changes)
    const { open, nameOf, old: before } = host.current
    const former = new Map<string | null, Pick<ResumeDoc, 'data' | 'letter'>>()
    const failed: string[] = []
    const edit = async (abs: string | null, how: (r: ResumeDoc) => ResumeDoc): Promise<boolean> =>
      host.current.edit(abs, how).then(
        () => true,
        (e) => (failed.push(`${abs ? nameOf(abs) : 'This one'}: ${e}`), false)
      )
    for (const abs of [...(letter ? [open!.path] : []), ...change]) {
      let was: Pick<ResumeDoc, 'data' | 'letter'> | undefined
      if ((await edit(abs, (r) => ((was = { data: r.data, letter: r.letter }), withDetails(r, changes)))) && was) former.set(abs, was)
    }
    const files = [...former.keys()].filter((f): f is string => !!f)
    keepOld(retired(before, changes))
    await host.current.onChanged(files)
    const back = async (): Promise<void> => {
      failed.length = 0
      for (const [abs, was] of former) await edit(abs, (r) => ({ ...r, letter: was.letter, data: { ...r.data, basics: was.data.basics } }))
      keepOld(before)
      await host.current.onChanged(files)
      if (failed.length) host.current.say(`Couldn’t be changed back. ${failed.join('\n')}`, true)
    }
    const undo = former.size ? { label: 'Undo', run: () => void back() } : undefined
    const done = change.filter((abs) => former.has(abs)).map(nameOf)
    if (failed.length) host.current.say([saysChanged(changes, done, letter && former.has(open!.path), 0), `Couldn’t be changed: ${failed.join('\n')}`].filter(Boolean).join(' '), true, undo)
    else host.current.say(saysChanged(changes, done, letter, sent.length), false, undo)
  }

  /** Somebody is done with their details: is there another resume that should know? */
  const leave = useRef(() => {})
  leave.current = () => {
    const s = seen.current
    if (!s || !p.docs || (s.asked === s.now && question.current?.open())) return
    question.current?.withdraw()
    const changes = changedDetails(s.was, s.now, s.oneJob)
    if (!changes.length) return
    const { change, sent, letter, others } = look(s, changes)
    const settle = (): void => {
      if (seen.current?.key === s.key) seen.current = { ...seen.current, was: s.now }
    }
    if (!change.length && !letter) {
      settle()
      if (!s.oneJob) keepOld(retired(old, changes))
      const told = saysSent(changes, sent.length)
      if (told) p.say(told, 'hint', { label: 'Show applications', run: p.onShowApplications })
      return
    }
    const about = changes.filter((d) => (letter && outdated(p.open!.resume, [d]).length) || change.some((abs) => outdated(others.get(abs)!, [d]).length))
    const { text, yes, no } = askDetails(about, change.map(p.nameOf), letter)
    s.asked = s.now
    question.current = p.ask(text, { label: yes, run: () => (settle(), void carry(s, changes)) }, { label: no, run: settle })
  }

  useEffect(() => {
    const onFocusOut = (e: FocusEvent): void => {
      if (!inDetails(e.target) || inDetails(e.relatedTarget)) return
      // With the window in the background, its box still has the focus: that isn't leaving.
      window.setTimeout(() => inDetails(document.activeElement) || leave.current())
    }
    document.addEventListener('focusout', onFocusOut)
    return () => document.removeEventListener('focusout', onFocusOut)
  }, [])

  const { key, path } = p.open ?? {}
  const basics = p.open?.resume.data.basics
  const oneJob = isApplication(p.open?.resume.job)
  useEffect(() => {
    const s = seen.current
    if (s && s.key === key && basics) {
      const same = JSON.stringify(s.now) === JSON.stringify(basics)
      // Being changed again: what was asked about isn't what they are any more.
      if (!same && s.asked === s.now) question.current?.withdraw()
      seen.current = { ...s, path: path ?? null, oneJob, now: same ? s.now : basics }
      return
    }
    // Another one was opened with the cursor still in the box.
    if (s && s.asked !== s.now) leave.current()
    seen.current = key && basics ? { key, path: path ?? null, oneJob, was: basics, now: basics } : null
  }, [key, path, basics, oneJob])

  return { old, keepOld }
}
