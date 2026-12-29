import { FORMER } from './former'

/** Chats with the assistant, one for each resume. They share their room with the copy of unsaved work, which matters
 *  more: each one is kept short, and those that nobody has opened for long go first. */
const PREFIX = 'rb-assistant:'
const MOST = 40
/** In characters: the whole store has room for about 2.5 million. */
const ONE = 200_000
const ALL = 800_000

/** Forgets chats, the oldest first, until the others take up no more than `room`. */
export function dropChats(room: number, but = ''): void {
  const all = Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX) && k !== PREFIX + but)
    .map((k) => ({ k, text: localStorage.getItem(k) ?? '' }))
    // Those from before 1.2.1 don't say when.
    .map(({ k, text }) => ({ k, size: text.length, at: Number(/^\{"at":(\d+)/.exec(text)?.[1] ?? 0) }))
    .sort((a, b) => a.at - b.at)
  let sum = all.reduce((n, x) => n + x.size, 0)
  for (const x of all) {
    if (sum <= room) return
    localStorage.removeItem(x.k)
    sum -= x.size
  }
}

export function saveChat(key: string, msgs: { text: string; steps?: unknown }[]): void {
  try {
    if (!msgs.length) return localStorage.removeItem(PREFIX + key)
    let kept = msgs.slice(-MOST)
    const written = (): string => JSON.stringify({ at: Date.now(), msgs: kept })
    let text = written()
    while (text.length > ONE && kept.length > 1) {
      kept = kept.slice(Math.ceil(kept.length / 4))
      text = written()
    }
    // One answer with hundreds of changes: what it says is kept, the list of them isn't.
    if (text.length > ONE) {
      kept = kept.map(({ steps: _long, ...m }) => ({ ...m, text: m.text.slice(0, ONE / 2) }))
      text = written()
    }
    dropChats(ALL - text.length, key)
    localStorage.setItem(PREFIX + key, text)
  } catch {
    // It stays on screen until the app is closed.
  }
}

export function readChat(key: string): unknown[] {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFIX + key) ?? '[]')
    const msgs = Array.isArray(saved) ? saved : saved?.msgs
    return Array.isArray(msgs) ? msgs : []
  } catch {
    return []
  }
}

/** What is kept by the path of a file: its chat, the job post of one in LaTeX, and the jobs it was for before. */
const BY_PATH = [PREFIX, 'rb-jd:', FORMER]

/** A file or a folder got another name or place, and what is kept for it goes along. */
export function keptMoves(moved: (path: string) => string): void {
  for (const k of Object.keys(localStorage)) {
    const prefix = BY_PATH.find((p) => k.startsWith(p))
    if (!prefix) continue
    const to = prefix + moved(k.slice(prefix.length))
    if (to === k) continue
    const text = localStorage.getItem(k)!
    localStorage.removeItem(k)
    try {
      localStorage.setItem(to, text)
    } catch {
      // No room, which a moment ago there was.
    }
  }
}

/** A new file can have the name of one that is gone. What was kept for that one isn't about it. */
export function newAt(path: string): void {
  for (const p of BY_PATH) localStorage.removeItem(p + path)
}
