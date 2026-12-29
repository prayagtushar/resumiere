import { Info, Mail, Paperclip, Sparkles } from 'lucide-react'
import type { Demand } from '../../../shared/resume/howToApply'

const ICONS = { ai: Sparkles, letter: Mail, files: Paperclip, way: Info }
/** What is quoted in a quote gets single marks. */
const quote = (t: string): string => `“${t.replace(/["“]([^"“”]*)["”]/g, '‘$1’')}”`

/** What the post asks of whoever applies, in its own words, with what does it in the app. */
export function PostSays({ says, meets, className = '' }: { says: Demand[]; meets?(d: Demand): { label: string; run(): void } | null; className?: string }) {
  // Two of them can lead to the same place. Once is enough.
  const offered = new Set<string>()
  return (
    <ul className={`space-y-1.5 text-[12.5px] leading-relaxed ${className}`}>
      {says.map((d) => {
        const Icon = ICONS[d.about]
        const can = meets?.(d)
        const does = can && !offered.has(can.label) ? can : null
        if (does) offered.add(does.label)
        return (
          <li key={d.says} className="flex items-start gap-2.5">
            <Icon size={13} className="mt-[3.5px] shrink-0 text-fg-muted" />
            <div className="min-w-0">
              <span className="select-text text-pretty [overflow-wrap:anywhere]">{quote(d.says)}</span>
              {does && (
                <button className="btn -ml-2 flex h-6 px-2 text-[11.5px] text-accent" onClick={does.run}>
                  {does.label}
                </button>
              )}
            </div>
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
