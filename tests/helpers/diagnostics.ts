import type { Diagnostic } from '../../src/shared/ipc'

const LINE_RE = /^(error|warning): (?:([^:\n]+\.tex):(\d+): )?(.*)$/

const NOISE = [
  /^something bad happened inside XeTeX/,
  /^the XeTeX engine had an unrecoverable error/,
  /^halted on potentially-recoverable error/
]

export function parseDiagnostics(stderr: string): Diagnostic[] {
  const out: Diagnostic[] = []
  for (const raw of stderr.split('\n')) {
    const m = LINE_RE.exec(raw.trim())
    if (!m) continue
    const [, severity, file, line, message] = m
    if (!file && NOISE.some((re) => re.test(message))) continue
    out.push({
      severity: severity as Diagnostic['severity'],
      file: file ?? null,
      line: line ? Number(line) : null,
      message: message.trim()
    })
  }
  const located = out.filter((d) => d.severity === 'error' && d.line !== null)
  return located.length ? out.filter((d) => d.severity !== 'error' || d.line !== null) : out
}
