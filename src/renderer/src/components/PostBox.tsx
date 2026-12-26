import { useEffect, useRef, useState, type RefObject } from 'react'
import { Check, ExternalLink, RotateCw } from 'lucide-react'
import { justPost } from '../../../shared/resume/readPost'
import { closedSite, hostOf, onlyLink, postOf, type PagePost } from '../lib/postPage'
import { openPost, Spinner } from './ui'

interface Props {
  value: string
  onChange(text: string): void
  /** A link was pasted, and this is the post behind it. */
  onRead(post: PagePost, link: string): void
  /** A link was pasted whose post can't be read: it is worth keeping, but not as the post. */
  onLink(link: string): void
  placeholder: string
  className?: string
  box?: RefObject<HTMLTextAreaElement | null>
  autoFocus?: boolean
}

type State = { link: string; now: 'reading' | 'read' } | { link: string; now: 'failed'; why: string; /** Copying it by hand will do. */ byHand: boolean }

const BY_HAND = /in the browser/

/** Where a job post goes: pasted as text, as a whole page, or as the link to it. */
export function PostBox({ value, onChange, onRead, onLink, placeholder, className = '', box, autoFocus }: Props) {
  const [state, setState] = useState<State | null>(null)
  const turn = useRef(0)
  useEffect(() => () => void turn.current++, [])

  const read = (link: string): void => {
    const mine = ++turn.current
    const fail = (why: string): void => {
      if (mine !== turn.current) return
      setState({ link, now: 'failed', why, byHand: BY_HAND.test(why) })
      onLink(link)
    }
    const closed = closedSite(link)
    if (closed) return fail(`${closed} shows its posts only in the browser.`)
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

  return (
    <>
      <textarea
        ref={box}
        aria-label="Job post"
        data-testid="jd-input"
        className={`field h-36 [field-sizing:fixed] ${className}`}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          const next = e.target.value
          const pasted = next.length - value.length > 7
          turn.current++
          setState(null)
          const link = pasted ? onlyLink(next) : null
          onChange(pasted && !link ? justPost(next) : next)
          if (link) read(link)
        }}
      />
      <div role="status" className="text-[12.5px] leading-relaxed text-fg-muted">
        {state?.now === 'reading' && (
          <span className="mt-2 flex items-center gap-2">
            <Spinner size={12} /> Reading the post on {hostOf(state.link)}…
          </span>
        )}
        {state?.now === 'read' && (
          <span className="mt-2 flex items-center gap-1.5">
            <Check size={13} strokeWidth={2.5} className="shrink-0 text-success" /> Read from {hostOf(state.link)}
          </span>
        )}
        {state?.now === 'failed' && (
          <span className="mt-2 flex items-start gap-3">
            <span className="min-w-0 flex-1">
              {state.why} {state.byHand && 'Open the post there, press ⌘A and ⌘C, then paste it here. Only the post is kept.'}
            </span>
            {state.byHand ? (
              <button type="button" className="btn btn-outline h-7 shrink-0 px-2.5" onClick={() => openPost(state.link)}>
                <ExternalLink size={13} /> Open the post
              </button>
            ) : (
              <button type="button" className="btn btn-outline h-7 shrink-0 px-2.5" onClick={() => read(state.link)}>
                <RotateCw size={13} /> Try again
              </button>
            )}
          </span>
        )}
      </div>
    </>
  )
}
