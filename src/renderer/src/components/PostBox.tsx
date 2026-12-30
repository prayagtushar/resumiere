import { useEffect, useRef, useState, type RefObject } from 'react'
import { Check, ExternalLink, RotateCw } from 'lucide-react'
import { justPost } from '../../../shared/resume/readPost'
import { closedSite, hostOf, onlyLink, postLink, postOf, type PagePost } from '../lib/postPage'
import { getButton, hasButton, openPost, Spinner } from './ui'
import { cmd } from '../lib/platform'

interface Props {
  value: string
  /** Where the post is, as far as that is known. While the box is empty, reading it from there is offered. */
  link?: string
  /** Read the post at the link without being asked again. */
  readNow?: boolean
  onChange(text: string): void
  /** A link was pasted, and this is the post behind it. */
  onRead(post: PagePost, link: string): void
  /** A link was pasted whose post can't be read: it is worth keeping, but not as the post. */
  onLink(link: string): void
  placeholder: string
  className?: string
  /** Said below the box while there is nothing else to say about the post. */
  hint?: string
  box?: RefObject<HTMLTextAreaElement | null>
  autoFocus?: boolean
}

/** The text of a post that came as a file. Whoever has a place for it calls `preventDefault`. */
export const POST_FILE = 'rb-post-file'

type State = { link: string; now: 'reading' | 'read' } | { link: string; now: 'failed'; why: string; /** Copying it by hand will do. */ byHand: boolean }

const BY_HAND = /in the browser/
const shut = (site: string): string => `${site} shows its posts only in the browser.`

/** Where a job post goes: pasted as text, as a whole page, or as the link to it. */
export function PostBox({ value, link = '', readNow, onChange, onRead, onLink, placeholder, className = '', hint, box, autoFocus }: Props) {
  const [last, setState] = useState<State | null>(null)
  // Cleared since.
  const state = last?.now === 'read' && !value.trim() ? null : last
  const turn = useRef(0)
  const own = useRef<HTMLTextAreaElement>(null)
  const area = box ?? own
  /** For the buttons below, which go once they are pressed: what comes next is typed or pasted into the box. */
  const back = (then: () => void) => () => {
    area.current?.focus()
    then()
  }
  useEffect(() => () => void turn.current++, [])

  const fill = useRef(onChange)
  fill.current = onChange
  useEffect(() => {
    const take = (e: Event): void => {
      const box = area.current
      const dialog = document.querySelector('[role="dialog"]')
      // Only the one in sight, and outside of a window of its own only while it is empty.
      if (e.defaultPrevented || !box?.getClientRects().length || (dialog ? !dialog.contains(box) : box.value.trim())) return
      e.preventDefault()
      turn.current++
      setState(null)
      fill.current(justPost((e as CustomEvent<string>).detail))
      box.focus()
    }
    window.addEventListener(POST_FILE, take)
    return () => window.removeEventListener(POST_FILE, take)
  }, [])

  const read = (link: string): void => {
    const mine = ++turn.current
    const fail = (why: string): void => {
      if (mine !== turn.current) return
      setState({ link, now: 'failed', why, byHand: BY_HAND.test(why) })
      onLink(link)
    }
    const closed = closedSite(link)
    if (closed) return fail(shut(closed))
    setState({ link, now: 'reading' })
    void window.api.readPage(link).then(
      (html) => {
        if (mine !== turn.current) return
        const post = postOf(html)
        if (!post) return fail('That page shows its post only in the browser.')
        setState({ link, now: 'read' })
        onRead(post, link)
      },
      (e) => fail(String(e instanceof Error ? e.message : e))
    )
  }

  useEffect(() => {
    if (readNow && link) read(link)
  }, [])

  // A link that was typed, or that is there without its post. No site is asked before somebody says so.
  const known = state ? null : postLink(value.trim() ? value : link)
  const closed = known && !value.trim() ? closedSite(known) : null
  const shown: State | null = known && closed ? { link: known, now: 'failed', why: shut(closed), byHand: true } : state
  const offer = closed ? null : known

  return (
    <>
      <textarea
        ref={area}
        aria-label="Job post"
        data-testid="jd-input"
        data-post
        className={`field h-36 [field-sizing:fixed] ${className}`}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          const next = e.target.value
          // Over an old post, it can make the text shorter.
          const pasted = next.length - value.length > 7 || (e.nativeEvent as InputEvent).inputType === 'insertFromPaste'
          turn.current++
          setState(null)
          const link = pasted ? onlyLink(next) : null
          onChange(pasted && !link ? justPost(next) : next)
          if (link) read(link)
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || cmd(e) || !offer) return
          e.preventDefault()
          read(offer)
        }}
      />
      <div role="status" className="text-[12.5px] leading-relaxed text-fg-muted">
        {hint && !offer && !shown && <span className="mt-2 block">{hint}</span>}
        {offer && (
          <span className="mt-2 flex items-center gap-3">
            <span className="min-w-0 flex-1">The post is on {hostOf(offer)}.</span>
            <button type="button" className="btn btn-outline h-7 shrink-0 px-2.5" onClick={back(() => read(offer))}>
              Read it
            </button>
          </span>
        )}
        {shown?.now === 'reading' && (
          <span className="mt-2 flex items-center gap-2">
            <Spinner size={12} /> Reading the post on {hostOf(shown.link)}…
          </span>
        )}
        {shown?.now === 'read' && (
          <span className="mt-2 flex items-center gap-1.5">
            <Check size={13} strokeWidth={2.5} className="shrink-0 text-success" /> Read from {hostOf(shown.link)}
          </span>
        )}
        {shown?.now === 'failed' && (
          <span className="mt-2 flex items-start gap-3">
            <span className="min-w-0 flex-1">
              {shown.why}{' '}
              {!shown.byHand ? null : hasButton() ? (
                'Open the post there and click “Save to Résumière”, or copy the whole page and paste it here.'
              ) : (
                <>
                  Open the post there, press ⌘A and ⌘C, then paste it here. Only the post is kept.{' '}
                  <button type="button" className="text-accent hover:underline" onClick={getButton}>
                    Or get a button that does it in one click…
                  </button>
                </>
              )}
            </span>
            {shown.byHand ? (
              <button type="button" className="btn btn-outline h-7 shrink-0 px-2.5" onClick={back(() => openPost(shown.link))}>
                <ExternalLink size={13} /> Open the post
              </button>
            ) : (
              <button type="button" className="btn btn-outline h-7 shrink-0 px-2.5" onClick={back(() => read(shown.link))}>
                <RotateCw size={13} /> Try again
              </button>
            )}
          </span>
        )}
      </div>
    </>
  )
}
