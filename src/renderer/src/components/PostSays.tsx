import { Info, Mail, Paperclip, Sparkles } from 'lucide-react'
import type { Demand } from '../../../shared/resume/howToApply'

const ICONS = { ai: Sparkles, letter: Mail, files: Paperclip, way: Info }
/** What is quoted in a quote gets single marks. */
const quote = (t: string): string => `“${t.replace(/["“]([^"“”]*)["”]/g, '‘$1’')}”`

/** What the post asks of whoever applies, in its own words. */
export function PostSays({ says, className = '' }: { says: Demand[]; className?: string }) {
  return (
    <ul className={`space-y-1.5 text-[12.5px] leading-relaxed ${className}`}>
      {says.map((d) => {
        const Icon = ICONS[d.about]
        return (
          <li key={d.says} className="flex items-start gap-2.5">
            <Icon size={13} className="mt-[3.5px] shrink-0 text-fg-muted" />
            <span className="min-w-0 select-text text-pretty [overflow-wrap:anywhere]">{quote(d.says)}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** The same where something is written for it. */
export function FromPost({ says }: { says: Demand[] }) {
  if (!says.length) return null
  return (
    <div className="rounded-xl bg-surface-2 px-3.5 py-3" data-testid="from-post">
      <p className="mb-1.5 text-[12px] font-semibold text-fg-muted">From the post</p>
      <PostSays says={says} />
    </div>
  )
}
