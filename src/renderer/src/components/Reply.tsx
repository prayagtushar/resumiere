import type { ReactNode } from 'react'
import { Check, Copy, Mail } from 'lucide-react'
import { and } from '../../../shared/resume/draft'
import { partsOf } from '../../../shared/resume/reply'
import { withGaps } from './Gaps'
import { sayError, useCopy } from './ui'

/** `doubt`: figures in the words to use that nobody gave. */
export function Reply({ text, doubt = [] }: { text: string; doubt?: string[] }) {
  return (
    <div className="space-y-2 text-[12.5px] leading-relaxed [overflow-wrap:anywhere]">
      {partsOf(text).map(({ kind: Kind, lines, from }, i) =>
        Kind === 'use' ? (
          <Words key={i} text={lines.join('\n')} doubt={doubt} />
        ) : Kind === 'p' ? (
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

function Words({ text, doubt }: { text: string; doubt: string[] }) {
  const [copied, copy] = useCopy()
  const plain = text.replace(/\*\*/g, '')
  const [, subject, body] = /^subject:[ \t]*(\S.*)\n+([^]+)$/i.exec(plain) ?? ['', '', plain]
  const check = doubt.filter((d) => plain.includes(d))
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface" aria-label="To copy" data-testid="assistant-words">
      {subject && (
        <p className="border-b border-line px-3 py-2">
          <span className="text-fg-muted">Subject: </span>
          {subject}
        </p>
      )}
      <p className="whitespace-pre-wrap px-3 py-2.5">{withGaps(body)}</p>
      {check.length > 0 && <p className="px-3 pb-2 text-[11px] text-warning">{check.length > 1 ? `Are ${and(check)}` : `Is ${check[0]}`} right? You haven’t said that.</p>}
      <footer className="flex justify-end gap-1 border-t border-line px-1.5 py-1">
        {subject && (
          <button className="btn h-7 px-2 text-[11.5px]" onClick={() => void window.api.writeMail('', subject, body).catch(sayError)}>
            <Mail size={12} /> Open as an email
          </button>
        )}
        <button className="btn h-7 px-2 text-[11.5px]" onClick={() => void copy(body)}>
          {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy'}
        </button>
      </footer>
    </section>
  )
}

export const bold = (text: string): ReactNode[] => text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part))
