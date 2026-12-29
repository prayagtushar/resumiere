import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowUp, Bookmark, BookText, Check, ExternalLink, Plus, Sparkles, Trash2, Undo2, X } from 'lucide-react'
import type { Settings } from '../../../shared/ipc'
import { streetOf } from '../../../shared/resume/address'
import { ASSISTANT_SCHEMA, assistantPrompt, cameWith, GONE, inLetter, LONGEST_FACT, LONGEST_RULES, MOST_FACTS, outline, recap, rulesText, texWords, toRemember, understand, understandTex, unsaid, whereIs, wordsIn, type Ask, type Edit, type Turn } from '../../../shared/resume/assist'
import { holdBack } from '../../../shared/resume/redact'
import { howToApply } from '../../../shared/resume/howToApply'
import { justPost, readPost } from '../../../shared/resume/readPost'
import type { ResumeDoc } from '../../../shared/resume/types'
import { aiLabel, aiReady } from '../lib/ai'
import { readChat, saveChat } from '../lib/chats'
import { against, closedSite, hostOf, isJobSite, jobLinkIn, namedJobLink, onlyLink, postOf } from '../lib/postPage'
import { agreed, apart, isForOneJob, isPost, needsAJob, saysCopy, saysHere, vouched } from '../lib/wish'
import { POST_FILE } from './PostBox'
import { FromPost } from './PostSays'
import { openPost, Segmented, Spinner, useStartIn } from './ui'

/** What they asked for one job, and the post when it isn't the one this resume has. */
interface Choice {
  wish: string
  post?: string
  link?: string
}
/** `check` names what nobody gave, such as a figure: the edit is always asked about then. `from`: where it does stand, in
 *  a post or in a message that may be somebody else's. */
type Step = { edit: Edit; where: string; check: string[]; from?: 'post' | 'chat'; state?: 'done' | 'missing' | 'skipped' | 'undone' }
interface Msg {
  role: 'user' | 'assistant'
  text: string
  /** The part of the resume or letter they ask about. */
  quote?: string
  /** What a link in it leads to, for a question about another job than the one the resume is for. */
  post?: string
  /** A link in it turned out to be no job. */
  asIs?: boolean
  steps?: Step[]
  remembered?: string[]
  /** A job post that has to be opened in the browser. */
  link?: string
  /** What they asked, which goes on once the post is there. */
  open?: string
  /** Waits for them to say whether it goes into a copy. */
  choose?: Choice
  /** It asks what to do, and has some answers ready. */
  offer?: boolean
}

interface Props {
  /** The resume, or null for one written in LaTeX. */
  doc: ResumeDoc | null
  tex: string
  templates: { id: string; name: string }[]
  /** Told apart from what is written about them: it stays on this Mac. */
  contact: string[]
  design: string
  /** Why the page can't be made at the moment. */
  broken: string
  jd: string
  jdLink: string
  /** Who and what this resume is for, as far as that is known apart from the post. */
  job: string
  /** It isn't for one job already, so the next post can be for this one. */
  main: boolean
  /** It has gone to its employer: another job never takes its place. */
  sent: boolean
  settings: Settings | null
  chatKey: string
  /** Asked from elsewhere. With a `quote`, they say what about it, or pick one of the `ideas`. */
  ask: { text: string; quote?: string; ideas?: string[] } | null
  /** Taken up: it isn't asked again, nor about another file. */
  onAsked(): void
  /** Does them in one step. `undo` takes that step back, as long as nothing came after it. */
  onEdits(edits: Edit[]): { done: boolean[]; undo(): boolean }
  onInstructions?(text: string): void
  onSettings(patch: Partial<Pick<Settings, 'instructions' | 'memory' | 'requests' | 'directEdits'>>): Promise<void>
  onOpenSettings(): void
  /** Goes to where a change can be seen. */
  onShow(edit: Edit): void
  /** With the `link` it was read from. */
  onJobPost(text: string, link?: string): void
  /** Goes to Job match. */
  onMatch(): void
  /** Makes a copy for the kept job post, or for another one, and goes on there. Not for LaTeX. */
  onCopy?(wish: string, other?: { post: string; link: string }): void
  /** What the resume is called. */
  name: string
}

const WITH_JOB = ['Tailor my resume to this job', 'Write the cover letter for this job', 'What do they ask for that I don’t show?', 'Ask me questions to find better results for this job']
const WITHOUT_JOB = ['Make my three weakest bullets stronger', 'Tighten my summary', 'Ask me questions about my last job, then add what’s missing', 'Make it look calmer and fit on one page']
const IN_TEX = ['Make my three weakest bullets stronger', 'Fix spelling and grammar', 'Ask me questions about my last job, then add what’s missing']

const UNDO = /^(?:please |no,? |ok,? )*(?:undo|revert|go back|take (?:it|that|this|them) back|put (?:it|that) back)(?: (?:that|it|this|them|all|please|the last (?:change|changes|one|edit)|those(?: changes)?))*[.!]*$/i
type Kind = 'post' | 'link' | 'request' | ''
/** What a message of theirs is: a job post, one with the link to it, or a request that could be used again, which a line
 *  that is asked about or an "undo" isn't. */
const kindOf = (m: Msg): Kind => {
  if (m.role !== 'user') return ''
  if (isPost(m.text)) return 'post'
  if (jobLinkIn(m.text)) return 'link'
  return !m.quote && m.text.length >= 12 && m.text.length <= LONGEST_REQUEST && !UNDO.test(m.text) && !Object.values(ANSWER).includes(m.text) ? 'request' : ''
}
const LONGEST_REQUEST = 600
const MOST_REQUESTS = 20
/** "Tailor it to this job", for the copy that has the post behind the link. */
const withoutLink = (text: string): string => namedJobLink(text, () => true).replace(/\bthe job post on \S+?(?=[\s.,;:!?…]*(?:\s|$))/, 'this job')
/** What the buttons under a question say, as their words in the chat. */
const ANSWER = { here: 'Change this one', use: 'Use it for this one' }
const MEND = 'The page can’t be made since that change. Find out why and fix it, and keep what I asked for.'
const CHANGED_SINCE = 'You changed something since. Press ⌘Z to go back step by step, or use File → Version History.'
const load = (key: string): Msg[] =>
  (readChat(key) as Msg[]).filter((m) => m && typeof m.text === 'string').map((m) => ({ ...m, quote: typeof m.quote === 'string' ? m.quote : undefined, link: typeof m.link === 'string' ? m.link : undefined, post: typeof m.post === 'string' ? m.post : undefined, open: typeof m.open === 'string' ? m.open : undefined, choose: typeof m.choose?.wish === 'string' ? m.choose : undefined, steps: Array.isArray(m.steps) ? m.steps : undefined }))

/** "I've read it: Shift Supervisor at Mapleway Coffee" */
function heard(post: string): string {
  const { role, company } = readPost(post)
  return role || company ? `I’ve read it: ${[role, company].filter(Boolean).join(' at ')}` : 'I’ve read the post'
}
const PASTE_IT = 'Open the post, copy all of it (⌘A, then ⌘C) and paste it here. Then I can go on.'
/** The job post behind a link, or what to do instead. */
async function readJob(link: string): Promise<{ post: string } | { why: string }> {
  const closed = closedSite(link)
  if (closed) return { why: `${closed} shows its job posts only in the browser, so I can’t read this one from its link. ${PASTE_IT}` }
  try {
    const page = postOf(await window.api.readPage(link))
    return page && !page.doubt ? { post: page.post } : { why: `I can’t find a job post on that page. It may show it only in the browser. ${PASTE_IT}` }
  } catch (e) {
    return { why: `${String(e instanceof Error ? e.message : e)} You can also paste the text of the post here.` }
  }
}

export function AssistantPane(p: Props) {
  const ready = aiReady(p.settings)
  const [msgs, setMsgs] = useState<Msg[]>(() => load(p.chatKey))
  const [draft, setDraft] = useState('')
  const [quote, setQuote] = useState('')
  const [ideas, setIdeas] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  /** The site a job post is being read from. */
  const [reading, setReading] = useState('')
  const [readFrom, setReadFrom] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [rules, setRules] = useState(false)
  /** The message that was just saved as a request. */
  const [savedAt, setSavedAt] = useState(-1)
  const box = useRef<HTMLTextAreaElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const run = useRef(0)
  const request = useRef<string | null>(null)
  /** Only while the app is open: after that, the version history has it. */
  const undos = useRef<{ at: number; which: boolean[]; undo(): boolean }[]>([])
  const wasBroken = useRef(false)
  const latest = useRef(p)
  latest.current = p
  useStartIn(box, ready)

  // Saved under a file's name, a new resume keeps its chat.
  useEffect(() => saveChat(p.chatKey, msgs), [msgs, p.chatKey])
  const stop = (): void => {
    run.current++
    setBusy(false)
    setReading('')
    if (request.current) void window.api.agentCancel(request.current).catch(() => {})
    request.current = null
  }
  // Another file was opened: the answer isn't about that one.
  useEffect(() => stop, [])

  useEffect(() => {
    if (rules) return
    // Ideas and saved requests can be longer than the pane too.
    if (!msgs.length) return void scroller.current?.scrollTo(0, 0)
    // An answer longer than the pane is read from its first line.
    const last = end.current?.previousElementSibling
    const long = !busy && msgs.at(-1)?.role === 'assistant' && last && last.clientHeight > (scroller.current?.clientHeight ?? Infinity) - 40
    if (long) last.scrollIntoView({ block: 'start', behavior: 'smooth' })
    else end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [msgs.length, busy, rules])

  const direct = p.settings?.directEdits ?? true
  const memory = p.settings?.memory ?? []
  const requests = p.settings?.requests ?? []
  const known = Number(!!p.settings?.instructions.trim()) + Number(!!p.doc?.instructions?.trim()) + memory.length

  const copy = ({ wish, post, link = '' }: Choice): void => p.onCopy?.(wish, post ? { post, link } : undefined)
  /** `quote` is the line they ask about, `post` one that was just kept and may not be known here yet. */
  const send = async (text: string, { quote = '', post = '', instead = false }: { quote?: string; post?: string; instead?: boolean } = {}): Promise<void> => {
    const q = text.trim()
    if (!q || (busy && !instead)) return
    if (busy) stop()
    const id = ++run.current
    let history: Msg[] = [...msgs, { role: 'user', text: q, ...(quote ? { quote } : {}) }]
    /** An answer that needs no AI. */
    const say = (text: string, more: Partial<Msg> = {}): void => {
      setBusy(false)
      setMsgs((m) => [...m, { role: 'assistant', text, ...more }])
    }
    // What was typed and has yet to be sent stays, when a button sends something else.
    setDraft((d) => (d.trim() === q ? '' : d))
    setError(null)
    const last = undos.current.at(-1)
    if (last && UNDO.test(q)) {
      const back = undo(last.at)
      setMsgs((m) => [...m, { role: 'user', text: q }])
      return say(back ? 'That’s taken back.' : CHANGED_SINCE)
    }
    const before = msgs.at(-1)
    if (before?.choose && p.onCopy && saysCopy(q)) return copy(before.choose)
    setMsgs(history)
    if (quote) setQuote('')
    setRules(false)
    setBusy(true)
    box.current?.focus({ preventScroll: true })

    let jd = post || p.jd
    const had = !!jd.trim()
    const pasted = isPost(q) ? apart(q) : null
    const alone = pasted ? null : onlyLink(q)
    const link = pasted ? null : (jobLinkIn(q) ?? (alone && !closedSite(alone) ? alone : null))
    let wish = quote ? '' : pasted ? pasted.wish : isForOneJob(link ? q.replace(/\S+\.\S+\/\S*/g, 'this job') : q) ? q : ''
    // They asked before the post was there: now it can be done.
    const open = (pasted ? !pasted.own : alone && alone === link) ? before?.open : undefined
    if (open && isForOneJob(open)) wish = open
    /** Nothing but the post: what to do with it is asked right away. */
    const bare = !quote && !open && (pasted ? !pasted.own : !!alone && alone === link)
    if (wish && !had && !pasted && !link && p.main && !p.job && needsAJob(wish)) return say('Which job is it? Paste its post here, or the link to it.', { open: wish })

    /** The post in this message. */
    let next = pasted ? justPost(pasted.post) : ''
    const is = pasted ? against(jd, next) : had && link === p.jdLink ? 'text' : null
    const same = is === 'text'
    // The AI can't open a link, but the app can.
    if (link && !same) {
      setReading(hostOf(link))
      const got = await readJob(link)
      if (id !== run.current) return
      setReading('')
      if ('post' in got) next = got.post
      else if (isJobSite(link) || wish) return say(got.why, { link, open: open ?? (alone ? undefined : withoutLink(q)) })
      // Not a job after all, as far as anybody can tell: the words are taken as they stand.
      else {
        history = [...msgs, { ...history.at(-1)!, asIs: true }]
        setMsgs(history)
      }
    }
    /** It is the job from here on, and not just a question about another one. */
    const taken = !same && !!next && (!had || !!wish || bare || !!open)
    if (taken && had && !is && !p.main && p.onCopy) return say(`“${p.name}” is for another job${p.sent ? ', and has been sent' : ''}. Shall I make a copy for this one?`, { choose: { wish, post: next, link: link ?? '' } })
    if (taken) {
      jd = next
      setReadFrom(link ?? '')
      latest.current.onJobPost(next, link ?? '')
    } else if (link && next) {
      history = [...msgs, { ...history.at(-1)!, post: next }]
      setMsgs(history)
    }
    if (bare && (same || taken)) return say(`${same ? 'I have that post already' : heard(next)}. What should I do?`, { offer: true })
    // Asked for each post, unless they want it here: what is made for one job belongs in a copy.
    const since = taken ? [] : msgs.slice(Math.max(0, lastPost))
    const here = since.some((m, i) => m.choose && since[i + 1]?.role === 'user' && saysHere(since[i + 1].text))
    if (wish && jd.trim() && !here && p.main && p.onCopy) return say(`${pasted?.wish ? `“${wish.replace(/[\s:.–-]+$/, '')}”: shall` : 'Shall'} I do that in a copy made for this job? “${p.name}” then stays as it is, for the next one.`, { choose: { wish: withoutLink(wish) } })

    const { doc, tex, contact, settings, design, broken, job } = latest.current
    const seen = doc ? outline(doc) : null
    const known = { always: settings?.instructions ?? '', here: doc?.instructions ?? '', memory: settings?.memory ?? [] }
    const from = taken && link ? link : latest.current.jdLink
    /** What each message comes to: a post in it is the employer's words, not theirs. */
    const talk = history.map((m) => {
      if (m.role !== 'user') return { text: m.steps ? recap(m.text, m.steps) : m.text, post: '' }
      if (m.asIs) return { text: m.text, post: '' }
      if (!isPost(m.text)) return { text: namedJobLink(m.text, (l) => l === from || !!m.post), post: m.post ?? '' }
      const { wish, own, post } = apart(m.text)
      const kept = against(jd, justPost(post))
      const said = own === wish ? own : `${own}\n(Above or below a job post they pasted. If it sounds like the employer, it is part of the post and no request.)`
      return { text: [said, kept && '(They pasted the job post here. You have it above.)'].filter(Boolean).join('\n') || 'Here is another job post.', post: kept ? '' : post }
    })
    const n = history.length
    const { parts, restore } = holdBack([seen?.text ?? tex, jd, broken, rulesText(known), job, ...talk.map((x) => x.text), ...talk.map((x) => x.post), ...history.map((m) => m.quote ?? '')], contact, doc ? streetOf(doc.data.basics.location) : [])
    const turns: Turn[] = history.map((m, i) => ({ role: m.role, text: parts[5 + i], post: parts[5 + n + i], quote: parts[5 + 2 * n + i] }))
    try {
      const rid = crypto.randomUUID()
      request.current = rid
      const { system, prompt } = assistantPrompt({ resume: parts[0], latex: !doc, jd: parts[1], jdSite: hostOf(from), job: parts[4], broken: parts[2], design, rules: parts[3], history: turns })
      const r = await window.api.aiJson<{ reply?: string; edits?: Ask[]; remember?: string[] }>(system, prompt, ASSISTANT_SCHEMA, rid)
      if (id !== run.current) return
      const edits = doc && seen ? understand(r.edits, seen.refs, doc, p.templates.map((t) => t.id), restore) : understandTex(r.edits, restore)
      // Only their own words are proof. A file may come from somebody else, and so do its instructions; a post always does.
      const word = history.map((m) => vouched(m.role === 'user' ? m.text : ''))
      const typed = word.map((x) => x.reach).join('\n')
      const said = word.map((x) => x.said).join('\n')
      const before = history.at(-2)
      const yes = before?.role === 'assistant' ? agreed(q, before.text) : ''
      // What it took out was theirs too, and may come back.
      const was = history.flatMap((m) => m.steps ?? []).flatMap(({ state, edit }) => (state === 'done' && 'was' in edit && !inLetter(edit) ? [edit.was] : []))
      // They may have changed what it keeps to, or asked for something else, while it was working.
      const now = latest.current.settings
      const memory = now?.memory ?? []
      // A letter can speak of the figures in the post, so it is no proof for the resume.
      const written = doc ? wordsIn({ ...doc, letter: undefined }) : ''
      const facts = [written, ...contact, known.always, ...memory, typed, ...(doc ? was : [])].join('\n')
      const source = doc ? '' : [tex, ...was].join('\n')
      const theirs = history.filter((m) => m.role === 'user').map((m) => m.text)
      const posts = [jd, ...talk.map((x) => x.post), ...theirs.filter(isPost)].join('\n')
      let steps: Step[] = edits.map((edit) => {
        const ask = (figures: string): string[] => unsaid(edit, inLetter(edit) ? `${facts}\n${doc?.letter?.body ?? ''}` : facts, typed, jd, source, figures)
        // A yes is good for what the assistant had just said, but for what that has from a post.
        const still = yes ? ask(`${said}\n${yes}`) : []
        const check = ask(said).filter((c) => !yes || still.includes(c) || cameWith([c], posts))
        const from = cameWith(check, posts) ? 'post' : cameWith(check, theirs.join('\n')) ? 'chat' : undefined
        return { edit, where: doc ? whereIs(edit, doc) : 'LaTeX', check, ...(from ? { from } : {}) }
      })
      if (now?.directEdits ?? true) steps = carry(steps, (s) => !s.check.length, n)
      const remembered = toRemember(r.remember, memory, word.at(-1)!.post ? '' : q, doc ? written : texWords(tex))
      if (remembered.length) void latest.current.onSettings({ memory: [...memory, ...remembered] })
      say(restore(String(r.reply ?? '')).trim() || (steps.length ? 'Done.' : 'I have nothing to add to that.'), { ...(steps.length ? { steps } : {}), ...(remembered.length ? { remembered } : {}) })
    } catch (e) {
      if (id === run.current) setError(String(e).replace(/^Error: /, ''))
    } finally {
      if (id === run.current) {
        request.current = null
        setBusy(false)
      }
    }
  }

  /** Does the ones that `which` picks, as one step to undo. */
  const carry = (steps: Step[], which: (s: Step, i: number) => boolean, at: number): Step[] => {
    const todo = steps.map((s, i) => (!s.state || s.state === 'undone') && which(s, i))
    if (!todo.some(Boolean)) return steps
    const { done, undo } = latest.current.onEdits(steps.filter((_, i) => todo[i]).map((s) => s.edit))
    if (done.some(Boolean)) {
      undos.current.push({ at, which: todo, undo })
      wasBroken.current = !!latest.current.broken
    }
    let n = 0
    return steps.map((s, i) => (todo[i] ? { ...s, state: done[n++] ? ('done' as const) : ('missing' as const) } : s))
  }
  const change = (at: number, next: (steps: Step[]) => Step[]): void => {
    // Outside the updater: React may run that twice.
    const steps = next(msgs[at].steps ?? [])
    setMsgs((m) => m.map((x, i) => (i === at ? { ...x, steps } : x)))
  }
  const canUndo = (at: number): boolean => undos.current.at(-1)?.at === at
  /** Takes back what an answer did, also when it was done in more than one go. The answer before it can be next. */
  const undo = (at: number): boolean => {
    const back = new Set<number>()
    while (canUndo(at) && undos.current.at(-1)!.undo()) undos.current.pop()!.which.forEach((did, i) => did && back.add(i))
    if (!back.size) return false
    setError(canUndo(at) ? CHANGED_SINCE : null)
    change(at, (steps) => steps.map((s, i) => (back.has(i) && s.state === 'done' ? { ...s, state: 'undone' } : s)))
    return true
  }

  /** The other answer to "Shall I make a copy?" */
  const stayHere = ({ wish, post, link = '' }: Choice): void => {
    if (!post) return void send(ANSWER.here)
    p.onJobPost(post, link)
    setReadFrom(link)
    if (wish) return void send(ANSWER.use, { post })
    setMsgs((m) => [...m, { role: 'user', text: ANSWER.use }, { role: 'assistant', text: 'It’s kept. What should I do?', offer: true }])
    box.current?.focus()
  }
  const saveRequest = (text: string, at: number): void => {
    if (requests.includes(text)) return void p.onSettings({ requests: requests.filter((r) => r !== text) })
    if (requests.length >= MOST_REQUESTS) return setError(`You have ${MOST_REQUESTS} saved requests. Delete one under Instructions first.`)
    setSavedAt(at)
    void p.onSettings({ requests: [...requests, text] })
  }

  // A job post that is dropped as a file, while the chat is what they look at.
  const sendNow = useRef(send)
  sendNow.current = send
  useEffect(() => {
    if (!ready) return
    const take = (e: Event): void => {
      if (e.defaultPrevented || !box.current?.getClientRects().length || document.querySelector('[role="dialog"]')) return
      e.preventDefault()
      const text = (e as CustomEvent<string>).detail
      const post = justPost(text)
      void sendNow.current(isPost(post) ? post : text, { instead: true })
    }
    window.addEventListener(POST_FILE, take)
    return () => window.removeEventListener(POST_FILE, take)
  }, [ready])

  useEffect(() => {
    const { ask } = p
    if (!ask || !ready) return
    const t = window.setTimeout(() => {
      latest.current.onAsked()
      if (!ask.quote) return void send(ask.text, { instead: true })
      setRules(false)
      setQuote(ask.quote)
      setIdeas(ask.ideas ?? [])
      requestAnimationFrame(() => box.current?.focus())
    })
    return () => window.clearTimeout(t)
  }, [p.ask, ready])

  const kinds = useMemo(() => msgs.map(kindOf), [msgs])
  const lastPost = kinds.findLastIndex((k) => k === 'post' || k === 'link')
  const told = msgs[lastPost]?.text ?? ''
  const ideasNow = p.jd.trim() ? (p.doc ? WITH_JOB : WITH_JOB.filter((x) => !/letter/.test(x))) : p.doc ? WITHOUT_JOB : IN_TEX
  const aboutAi = useMemo(() => howToApply(p.jd).filter((d) => d.about === 'ai'), [p.jd])
  const offers = <Offers own={requests} ideas={ideasNow} onPick={(t) => void send(t)} />
  const kept = useMemo(() => !!p.jd.trim() && !!told && (kinds[lastPost] === 'post' ? !!against(p.jd, justPost(apart(told).post)) : jobLinkIn(told) === (p.jdLink || readFrom)), [p.jd, p.jdLink, readFrom, told])
  if (!ready)
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center" data-testid="assistant">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Sparkles size={20} />
        </span>
        <h2 className="text-[15px] font-semibold">Say what to change, and it’s done</h2>
        <p className="max-w-sm text-[12.5px] leading-relaxed text-fg-muted">
          “Make my last job sound stronger.” “Write the cover letter.” “Fit it on one page.” The assistant works through an AI app on this Mac, such as Claude Code or Codex, with the Claude or ChatGPT plan you have.
        </p>
        <button className="btn btn-primary" onClick={p.onOpenSettings}>
          Choose an AI app
        </button>
      </div>
    )

  return (
    <div
      className="flex h-full flex-col bg-bg"
      data-testid="assistant"
      // Many of the buttons go once they are pressed. What comes next is typed.
      onClick={(e) => (e.target as Element).closest('button') && requestAnimationFrame(() => document.activeElement === document.body && box.current?.focus({ preventScroll: true }))}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !busy) return
        e.preventDefault()
        e.stopPropagation()
        stop()
        box.current?.focus()
      }}
    >
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line bg-surface px-4">
        <span className="min-w-0 truncate text-[11.5px] text-fg-muted">
          {aiLabel(p.settings)} · knows this resume{p.jd.trim() ? ' and the job post' : ''}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1">
          {msgs.length > 0 && !rules && (
            <button
              className="btn h-7 px-2 text-[12px] text-fg-muted"
              onClick={() => {
                stop()
                setMsgs([])
                setQuote('')
                setError(null)
                undos.current = []
              }}
            >
              New chat
            </button>
          )}
          <button className={`btn h-7 px-2 text-[12px] ${rules ? 'bg-surface-2' : 'text-fg-muted'}`} aria-pressed={rules} onClick={() => setRules((v) => !v)} title="What it always keeps to, and what it knows about you">
            <BookText size={13} /> Instructions{known > 0 ? ` · ${known}` : ''}
          </button>
        </span>
      </div>

      {rules ? (
        <Knows settings={p.settings} here={p.doc ? (p.doc.instructions ?? '') : null} onHere={p.onInstructions} onSettings={p.onSettings} onDone={() => setRules(false)} />
      ) : (
        <div ref={scroller} className="min-h-0 flex-1 select-text overflow-auto">
          <div className="mx-auto max-w-2xl space-y-3 p-4" role="log" aria-label="Chat">
            {msgs.length === 0 && (
              <div className="anim-rise space-y-3 pt-2">
                <div>
                  <h2 className="text-[15px] font-semibold">What should I change?</h2>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">{direct ? 'Say it in your own words. I edit the resume, you see each change here and on the page, and one press takes it back.' : 'Say it in your own words. I suggest the changes, and you pick the ones you like.'}</p>
                </div>
                <FromPost says={aboutAi} />
                {!quote && offers}
              </div>
            )}
            {msgs.map((m, at) =>
              m.role === 'user' ? (
                <div key={at} className="anim-rise">
                  <div className="group flex items-center justify-end gap-1">
                    {kinds[at] === 'request' && (
                      <button
                        className={`btn btn-icon h-6 w-6 shrink-0 ${requests.includes(m.text) ? 'text-accent' : 'text-fg-muted opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100'}`}
                        aria-pressed={requests.includes(m.text)}
                        aria-label="Keep this request, to use it again"
                        title={requests.includes(m.text) ? 'Kept: it’s ready in every new chat' : 'Keep this request, to use it again'}
                        onClick={() => saveRequest(m.text, at)}
                      >
                        <Bookmark size={13} fill={requests.includes(m.text) ? 'currentColor' : 'none'} />
                      </button>
                    )}
                    <div className={`w-fit min-w-0 max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-3 py-2 text-[12.5px] leading-relaxed text-accent-fg [overflow-wrap:anywhere] ${kinds[at] === 'post' ? 'max-h-32 overflow-auto' : m.text.length > 700 ? 'max-h-44 overflow-auto' : ''}`} tabIndex={kinds[at] === 'post' || m.text.length > 700 ? 0 : undefined}>
                      {m.quote && <div className="mb-1 line-clamp-2 whitespace-normal border-l-2 border-current pl-2 opacity-80">{m.quote}</div>}
                      {m.text}
                    </div>
                  </div>
                  {at === savedAt && requests.includes(m.text) && (
                    <div className="anim-rise mt-1.5 flex items-center justify-end gap-2 text-[11.5px] text-fg-muted" role="status">
                      <Check size={12} strokeWidth={2.5} className="shrink-0 text-success" /> Ready in every new chat
                      <button className="rounded px-1 text-accent hover:underline" onClick={() => setRules(true)}>
                        Edit
                      </button>
                    </div>
                  )}
                  {at === lastPost && (kept || ((p.main || !p.jd.trim()) && (!!m.post || kinds[at] === 'post'))) && (
                    <div className="mt-1.5 flex items-center justify-end gap-2 text-[11.5px] text-fg-muted">
                      {kept ? (
                        <>
                          <Check size={12} strokeWidth={2.5} className="shrink-0 text-success" /> Kept for Job match
                          <button className="rounded px-1 text-accent hover:underline" onClick={p.onMatch}>
                            Show
                          </button>
                        </>
                      ) : (
                        <>
                          Is that the job you’re applying for?
                          <button className="btn btn-outline h-6 px-2 text-[11.5px]" onClick={() => (m.post ? p.onJobPost(m.post, jobLinkIn(m.text) ?? '') : p.onJobPost(apart(m.text).post))}>
                            Keep it for Job match
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div key={at} className="anim-rise scroll-mt-3 space-y-2">
                  <Reply text={m.text} />
                  {m.steps && (
                    <Steps
                      steps={m.steps}
                      templates={p.templates}
                      canUndo={canUndo(at)}
                      onDo={(which) => change(at, (steps) => carry(steps, which, at))}
                      onSkip={(n) => change(at, (steps) => steps.map((s, i) => (i === n ? { ...s, state: 'skipped' } : s)))}
                      onUndo={() => !undo(at) && setError(CHANGED_SINCE)}
                      onShow={p.onShow}
                    />
                  )}
                  {p.broken && !wasBroken.current && !busy && canUndo(at) && (
                    <div className="anim-rise rounded-xl bg-danger-soft px-3 py-2 text-[12px]" role="alert">
                      <p className="[overflow-wrap:anywhere]">The page can’t be made since this change.</p>
                      <div className="mt-2 flex gap-1.5">
                        <button className="btn btn-primary h-6 px-2 text-[11.5px]" onClick={() => void send(MEND)}>
                          Have it fixed
                        </button>
                        <button className="btn h-6 px-2 text-[11.5px]" onClick={() => !undo(at) && setError(CHANGED_SINCE)}>
                          <Undo2 size={12} /> Undo
                        </button>
                      </div>
                    </div>
                  )}
                  {m.choose && p.onCopy && at === msgs.length - 1 && !busy && (
                    <div className="flex gap-1.5">
                      <button className="btn btn-primary h-7 px-2.5 text-[12px]" onClick={() => copy(m.choose!)}>
                        Make a copy…
                      </button>
                      {!(p.sent && m.choose.post) && (
                        <button className="btn btn-outline h-7 px-2.5 text-[12px]" onClick={() => stayHere(m.choose!)}>
                          {m.choose.post ? ANSWER.use : ANSWER.here}
                        </button>
                      )}
                    </div>
                  )}
                  {m.offer && at === msgs.length - 1 && !busy && offers}
                  {m.link && (
                    <button className="btn btn-outline h-7 px-2.5 text-[12px]" onClick={() => openPost(m.link!)}>
                      <ExternalLink size={13} /> Open the post
                    </button>
                  )}
                  {m.remembered?.map((f) =>
                    memory.includes(f) ? (
                      <div key={f} className="flex items-start gap-2 text-[11.5px] text-fg-muted">
                        <BookText size={12} className="mt-0.5 shrink-0" />
                        <span className="min-w-0 [overflow-wrap:anywhere]">I’ll remember: {f}</span>
                        <button className="ml-auto shrink-0 rounded px-1 text-accent hover:underline" onClick={() => void p.onSettings({ memory: memory.filter((x) => x !== f) })}>
                          Forget
                        </button>
                      </div>
                    ) : null
                  )}
                </div>
              )
            )}
            {busy && (
              <div className="anim-rise flex items-center gap-2 text-[12px] text-fg-muted" role="status">
                <Spinner size={11} /> {reading ? `Reading the job post on ${reading}…` : <Waiting />}
                <button className="ml-auto rounded-md px-2 py-0.5 text-[11.5px] text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg" onClick={stop}>
                  Stop
                </button>
              </div>
            )}
            {error && (
              <p className="anim-rise text-xs text-danger [overflow-wrap:anywhere]" role="alert">
                {error}
              </p>
            )}
            <div ref={end} />
          </div>
        </div>
      )}

      <form
        className="@container shrink-0 border-t border-line bg-surface p-3"
        onSubmit={(e) => {
          e.preventDefault()
          void send(draft, { quote })
        }}
      >
        <div className="mx-auto max-w-2xl">
          {quote && (
            <div className="anim-rise mb-2 flex items-center gap-2 text-[11.5px] text-fg-muted" data-testid="assistant-quote">
              <span className="line-clamp-2 min-w-0 flex-1 border-l-2 border-accent pl-2 [overflow-wrap:anywhere]">
                <span className="sr-only">About this: </span>
                {quote}
              </span>
              <button type="button" className="btn btn-icon h-6 w-6 shrink-0" aria-label="Don’t ask about this" title="Don’t ask about this" onClick={() => (setQuote(''), box.current?.focus())}>
                <X size={12} />
              </button>
            </div>
          )}
          {quote && ideas.length > 0 && !draft.trim() && (
            <div className="anim-rise mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Ideas">
              {ideas.map((x) => (
                <button key={x} type="button" className="btn btn-outline h-6 px-2 text-[11.5px]" disabled={busy} onClick={() => void send(x, { quote })}>
                  {x}
                </button>
              ))}
            </div>
          )}
          <div className="relative">
            <textarea
              ref={box}
              className="field block max-h-40 min-h-[64px] resize-none pr-10 text-[12.5px]"
              placeholder={quote ? 'What should be different?' : p.doc ? 'Change my summary to…' : 'What should change in the LaTeX?'}
              aria-label="Message to the assistant"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  void send(draft, { quote })
                }
              }}
            />
            <button type="submit" disabled={!draft.trim() || busy} aria-label="Send" className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-accent-fg transition-[opacity,transform] duration-150 ease-out active:scale-[0.92] disabled:opacity-30">
              <ArrowUp size={14} />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-3 text-[11px] text-fg-muted">
            <Segmented<'direct' | 'ask'>
              label="Changes"
              value={direct ? 'direct' : 'ask'}
              onChange={(v) => void p.onSettings({ directEdits: v === 'direct' })}
              options={[
                { value: 'direct', label: 'Change it', title: 'Changes go in at once, and can be undone. A figure you never gave is still asked about.' },
                { value: 'ask', label: 'Ask first', title: 'You say yes or no to every change' }
              ]}
            />
            <span className="ml-auto text-right">Your email address and phone number stay on this Mac</span>
          </div>
        </div>
      </form>
    </div>
  )
}

/** How long it has been: an AI app can take minutes, and then nothing should look stuck. */
function Waiting() {
  const [s, setS] = useState(0)
  useEffect(() => {
    const from = Date.now()
    const t = window.setInterval(() => setS(Math.round((Date.now() - from) / 1000)), 1000)
    return () => window.clearInterval(t)
  }, [])
  return (
    <span>
      {s < 45 ? 'Working on it…' : 'Still working. This can take a few minutes, and you can go on editing.'}
      {s >= 5 && (
        <span aria-hidden className="ml-1.5 tabular-nums">
          {s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}
        </span>
      )}
    </span>
  )
}

const DESIGN_SAYS: Record<string, string> = { template: 'Template', color: 'Color', size: 'Text size', spacing: 'Spacing', paper: 'Paper', 'one page': 'Keep on one page' }

/** What an edit does, to read before or after. */
function says(edit: Edit, templates: Props['templates']): ReactNode {
  const gone = (t: string): ReactNode => <div className="line-clamp-4 whitespace-pre-wrap text-fg-muted line-through decoration-danger/50 [overflow-wrap:anywhere]">{t.replace(/\*\*/g, '')}</div>
  const fresh = (t: string): ReactNode => <div className="line-clamp-[8] whitespace-pre-wrap [overflow-wrap:anywhere]">{bold(t)}</div>
  switch (edit.do) {
    case 'change':
    case 'replace':
      return (
        <>
          {edit.was.trim() && gone(edit.was)}
          {edit.text ? fresh(edit.text) : <div className="text-fg-muted">Left empty</div>}
        </>
      )
    case 'add':
      return fresh(edit.text)
    case 'addEntry':
      return fresh([[edit.entry.title, edit.entry.subtitle, edit.entry.date, edit.entry.location].filter(Boolean).join(' · '), ...edit.entry.bullets.map((b) => `• ${b}`)].join('\n'))
    case 'addSection':
      return fresh([`**${edit.title}**`, ...edit.lines.map((l) => `• ${l}`)].join('\n'))
    case 'hide':
      return gone(edit.was)
    case 'show':
      return fresh(edit.was)
    case 'move':
      return (
        <>
          {fresh(edit.was)}
          <div className="truncate text-fg-muted">{edit.to === 'first' ? 'to the top' : edit.to === 'last' ? 'to the end' : `below ${(edit.below ?? '').replace(/\*\*/g, '')}`}</div>
        </>
      )
    case 'design':
      return (
        <div className="flex items-center gap-1.5">
          {DESIGN_SAYS[edit.what]}: {edit.what === 'template' ? (templates.find((t) => t.id === edit.to)?.name ?? edit.to) : edit.what === 'color' && edit.to !== 'default' ? <span className="inline-block h-3.5 w-3.5 rounded-full border border-line" style={{ background: `#${edit.to}` }} role="img" aria-label={`#${edit.to}`} /> : edit.to}
        </div>
      )
  }
}
const VERB: Record<Edit['do'], string> = { change: 'Changed', replace: 'Changed', add: 'Added', addEntry: 'Added', addSection: 'Added', hide: 'Taken off the page', show: 'Back on the page', move: 'Moved', design: 'Design' }
const WOULD: Record<Edit['do'], string> = { change: 'Change', replace: 'Change', add: 'Add', addEntry: 'Add', addSection: 'Add', hide: 'Take off the page', show: 'Bring back', move: 'Move', design: 'Design' }

/** A long answer shows this many of its changes at first. */
const FOLD = 8
const calm = (s: Step): boolean => s.state === 'done' || s.state === 'skipped' || s.state === 'undone'

function Steps({ steps, templates, canUndo, onDo, onSkip, onUndo, onShow }: { steps: Step[]; templates: Props['templates']; canUndo: boolean; onDo(which: (s: Step, i: number) => boolean): void; onSkip(i: number): void; onUndo(): void; onShow(edit: Edit): void }) {
  const done = steps.filter((s) => s.state === 'done').length
  const open = steps.filter((s) => !s.state).length
  const undone = steps.some((s) => s.state === 'undone')
  const [all, setAll] = useState(false)
  // What waits for an answer, or didn't work, is never folded away.
  const folded = all || steps.length <= FOLD + 4 ? 0 : steps.filter((s, i) => i >= FOLD && calm(s)).length
  // An answer can speak of a change as made while that still waits.
  const yet = open > 0 && steps.every((s) => !s.state || s.state === 'missing')
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface text-[12px]" aria-label="Changes" data-testid="assistant-steps">
      <header className="flex min-h-9 items-center gap-2 border-b border-line px-3 py-1.5 text-[11.5px]">
        <span className="font-medium">{[yet && 'Nothing changed yet', done > 0 && `${done} change${done === 1 ? '' : 's'} made`, open > 0 && `${open} to decide`, undone && 'Undone'].filter(Boolean).join(' · ') || 'Nothing changed'}</span>
        <span className="ml-auto flex gap-1">
          {done > 0 && canUndo && (
            <button className="btn h-6 px-2 text-[11.5px]" onClick={onUndo}>
              <Undo2 size={12} /> Undo
            </button>
          )}
          {undone && (
            <button className="btn h-6 px-2 text-[11.5px]" onClick={() => onDo((s) => s.state === 'undone')}>
              Put back in
            </button>
          )}
          {open > 1 && steps.every((s) => s.state || !s.check.length) && (
            <button className="btn btn-primary h-6 px-2 text-[11.5px]" onClick={() => onDo((s) => !s.state)}>
              <Check size={12} /> Apply all
            </button>
          )}
        </span>
      </header>
      <ul className="divide-y divide-line">
        {steps.map((s, i) => folded > 0 && i >= FOLD && calm(s) ? null : (
          <li key={i} className={`px-3 py-2 transition-opacity duration-200 ${s.state === 'skipped' || s.state === 'undone' ? 'opacity-50' : ''}`}>
            <div className="mb-1 flex items-baseline gap-1.5 text-[11px] text-fg-muted">
              <span className={s.state === 'done' ? 'font-medium text-success' : 'font-medium'}>{s.state === 'done' ? VERB[s.edit.do] : WOULD[s.edit.do]}</span>
              <span className="min-w-0 truncate">{s.edit.do === 'design' ? '' : s.where}</span>
              {s.state === 'done' && s.edit.do !== 'design' && !(s.edit.do === 'replace' && !s.edit.text) && (
                <button className="ml-auto shrink-0 rounded px-1 text-accent hover:underline" onClick={() => onShow(s.edit)}>
                  Show<span className="sr-only"> {s.where}</span>
                </button>
              )}
            </div>
            {says(s.edit, templates)}
            {s.edit.why && <p className="mt-1 text-[11px] text-fg-muted [overflow-wrap:anywhere]">{s.edit.why}</p>}
            {!s.state && (
              <>
                {s.check.length > 0 && <p className="mt-1 text-[11px] text-warning [overflow-wrap:anywhere]">{s.check[0] === GONE ? 'Shall that come off? You haven’t asked for it.' : `Is ${s.check.join(', ')} right? ${s.from === 'post' ? 'It came with the job post.' : s.from ? 'I can’t tell whether it’s yours.' : 'You haven’t said that.'}`}</p>}
                <div className="mt-2 flex gap-1.5">
                  <button className="btn btn-primary h-6 px-2 text-[11.5px]" onClick={() => onDo((_, n) => n === i)}>
                    <Check size={12} /> Apply
                  </button>
                  <button className="btn h-6 px-2 text-[11.5px] text-fg-muted" onClick={() => onSkip(i)}>
                    <X size={12} /> Skip
                  </button>
                </div>
              </>
            )}
            {s.state === 'missing' && <p className="mt-1 text-[11px] text-warning">{s.edit.do === 'replace' ? 'That text isn’t there exactly once, so nothing was changed.' : 'That place changed in the meantime, so nothing was changed.'}</p>}
          </li>
        ))}
      </ul>
      {(folded > 0 || (all && steps.length > FOLD + 4)) && (
        <button className="w-full border-t border-line px-3 py-2 text-left text-[11.5px] text-accent transition-colors hover:bg-surface-2" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : `Show ${folded} more change${folded === 1 ? '' : 's'}`}
        </button>
      )}
    </section>
  )
}

/** Things to ask for, theirs first. */
function Offers({ own, ideas, onPick }: { own: string[]; ideas: string[]; onPick(text: string): void }) {
  return (
    <div className="space-y-1.5" role="group" aria-label="Things to ask for">
      {[...own, ...ideas.filter((x) => !own.includes(x))].map((s, i) => (
        <button key={s} className="flex w-full items-start gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-left text-[12.5px] text-fg-muted transition-[background-color,color,transform] duration-150 ease-out hover:bg-surface-2 hover:text-fg active:scale-[0.98]" onClick={() => onPick(s)}>
          {i < own.length && <Bookmark size={12} className="mt-[3px] shrink-0 text-accent" aria-label="Yours: " />}
          <span className="line-clamp-3 min-w-0 [overflow-wrap:anywhere]">{s}</span>
        </button>
      ))}
    </div>
  )
}

/** Short texts, one to a line, to change, delete and add to. */
function Texts({ name, verb, items, most, longest, placeholder, onChange }: { name: string; verb: string; items: string[]; most: number; longest: number; placeholder: string; onChange(items: string[]): void }) {
  const [draft, setDraft] = useState('')
  const next = useRef<HTMLTextAreaElement>(null)
  const rows = (t: string): number => Math.min(6, Math.ceil(t.length / 60) || 1)
  const add = (): void => {
    const t = draft.replace(/\s+/g, ' ').trim()
    if (!t || items.length >= most) return
    if (!items.includes(t)) onChange([...items, t])
    setDraft('')
    next.current?.focus()
  }
  const enter = (then: () => void) => (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    e.preventDefault()
    then()
  }
  return (
    <ul className="mt-2 space-y-1.5">
      {items.map((m, i) => (
        <li key={`${i}|${m}`} className="flex items-start gap-1.5">
          <textarea
            className="field min-w-0 flex-1 resize-none text-[12.5px]"
            aria-label={`${name} ${i + 1}`}
            rows={rows(m)}
            defaultValue={m}
            maxLength={longest}
            onKeyDown={(e) => enter(() => e.currentTarget.blur())(e)}
            onBlur={(e) => {
              if (e.currentTarget.value === m) return
              const t = e.currentTarget.value.replace(/\s+/g, ' ').trim()
              if (t !== m) onChange(t ? items.map((x, n) => (n === i ? t : x)) : items.filter((_, n) => n !== i))
            }}
          />
          <button
            className="btn btn-icon mt-px"
            aria-label={`${verb} “${m}”`}
            title={verb}
            onClick={() => {
              onChange(items.filter((_, n) => n !== i))
              next.current?.focus()
            }}
          >
            <Trash2 size={13} />
          </button>
        </li>
      ))}
      {items.length < most && (
        <li className="flex items-start gap-1.5">
          <textarea ref={next} className="field min-w-0 flex-1 resize-none text-[12.5px]" aria-label={`Add a ${name.toLowerCase()}`} rows={rows(draft)} placeholder={placeholder} value={draft} maxLength={longest} onChange={(e) => setDraft(e.target.value)} onKeyDown={enter(add)} />
          <button className="btn btn-icon mt-px" aria-label={`Add ${name.toLowerCase()}`} title="Add" disabled={!draft.trim()} onClick={add}>
            <Plus size={14} />
          </button>
        </li>
      )}
    </ul>
  )
}

/** A box that keeps what is in it a moment after the last key, and when it is left. With `now` it is kept at once: a
 *  moment later, another file can be open. */
function Kept({ label, hint, placeholder, value, now, onKeep }: { label: string; hint: string; placeholder: string; value: string; now?: boolean; onKeep(t: string): void }) {
  const [text, setText] = useState(value)
  const keep = useRef(() => {})
  keep.current = () => !now && text !== value && onKeep(text)
  useEffect(() => {
    const t = window.setTimeout(() => keep.current(), 700)
    return () => window.clearTimeout(t)
  }, [text])
  useEffect(() => () => keep.current(), [])
  return (
    <label className="block">
      <span className="text-[13px] font-semibold">{label}</span>
      <span className="mt-0.5 block text-[12px] text-fg-muted">{hint}</span>
      <textarea className="field mt-2 block min-h-[84px] resize-y text-[12.5px]" placeholder={placeholder} value={text} maxLength={LONGEST_RULES} onChange={(e) => (setText(e.target.value), now && onKeep(e.target.value))} onBlur={() => keep.current()} />
    </label>
  )
}

function Knows({ settings, here, onHere, onSettings, onDone }: { settings: Settings | null; here: string | null; onHere?(t: string): void; onSettings: Props['onSettings']; onDone(): void }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto" data-testid="assistant-rules">
      <div className="mx-auto max-w-2xl space-y-6 p-4">
        <Kept label="Instructions for all resumes" hint="The assistant keeps to these every time, and so do AI cover letters and rewrites." placeholder={'British spelling. No buzzwords.\nKeep bullets under two lines.'} value={settings?.instructions ?? ''} onKeep={(t) => void onSettings({ instructions: t })} />
        {here !== null && onHere && <Kept now label="Only for this resume" hint="Saved in its file. These come before the ones above." placeholder="Two pages are fine here. Stress the night shifts." value={here} onKeep={onHere} />}
        <section>
          <h3 className="text-[13px] font-semibold">What it remembers about you</h3>
          <p className="mt-0.5 text-[12px] text-fg-muted">Facts you mention in a chat are kept here, on this Mac, so you say them once. Change or delete any of them.</p>
          <Texts name="Fact" verb="Forget" items={settings?.memory ?? []} most={MOST_FACTS} longest={LONGEST_FACT} placeholder="I led the move to a new warehouse in 2023" onChange={(memory) => void onSettings({ memory })} />
        </section>
        <section>
          <h3 className="text-[13px] font-semibold">Requests to use again</h3>
          <p className="mt-0.5 text-[12px] text-fg-muted">They are ready in every new chat. You can also keep one from a chat, with the bookmark next to it.</p>
          <Texts name="Request" verb="Delete" items={settings?.requests ?? []} most={MOST_REQUESTS} longest={LONGEST_REQUEST} placeholder="Tailor it to this job, on one page" onChange={(requests) => void onSettings({ requests })} />
        </section>
        <button className="btn btn-outline" onClick={onDone}>
          Back to the chat
        </button>
      </div>
    </div>
  )
}

/** What the assistant says, with its lists set as lists. */
function Reply({ text }: { text: string }) {
  const parts: { kind: 'ul' | 'ol' | 'p'; lines: string[]; from?: number }[] = []
  for (const raw of text.split('\n')) {
    const item = /^\s*(?:([-•*])|(\d{1,2})[.)])\s+(?=\S)/.exec(raw)
    const kind = !item ? 'p' : item[1] ? 'ul' : 'ol'
    const line = (item ? raw.slice(item[0].length) : raw.replace(/^#{1,4}\s+(.+)$/, '**$1**')).trim()
    const last = parts.at(-1)
    if (!line) {
      // A list with a blank line between its items is still one list.
      if (last?.kind === 'p') parts.push({ kind: 'p', lines: [] })
    } else if (!item && last && last.kind !== 'p' && /^\s{2}/.test(raw)) last.lines.push(`${last.lines.pop()}\n${line}`)
    else if (last?.kind === kind) last.lines.push(line)
    else parts.push({ kind, lines: [line], from: item?.[2] ? Number(item[2]) : undefined })
  }
  return (
    <div className="space-y-2 text-[12.5px] leading-relaxed [overflow-wrap:anywhere]">
      {parts
        .filter((x) => x.lines.length)
        .map(({ kind: Kind, lines, from }, i) =>
          Kind === 'p' ? (
            <p key={i} className="whitespace-pre-wrap">
              {bold(lines.join('\n'))}
            </p>
          ) : (
            <Kind key={i} start={from} className={`space-y-1 whitespace-pre-wrap pl-4 marker:text-fg-muted ${Kind === 'ul' ? 'list-disc' : 'list-decimal'}`}>
              {lines.map((l, n) => (
                <li key={n}>{bold(l)}</li>
              ))}
            </Kind>
          )
        )}
    </div>
  )
}

const bold = (text: string): ReactNode[] => text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part))
