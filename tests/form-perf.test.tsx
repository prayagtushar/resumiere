import { describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ResumeForm } from '../src/renderer/src/components/ResumeForm'
import { sampleFor } from '../src/shared/resume/samples'
import type { ResumeDoc } from '../src/shared/resume/types'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('form typing performance', () => {
  it('re-renders quickly after editing one bullet', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    let doc: ResumeDoc = { format: 'resume-builder', version: 1, template: 'compact', font: null, data: sampleFor('compact') }
    const templates = [{ id: 'compact', name: 'Compact' }]
    const render = (): void => root.render(<ResumeForm doc={doc} templates={templates} onChange={(d) => (doc = d)} onOpenFonts={() => undefined} />)
    await act(async () => render())
    const inputs = host.querySelectorAll('input, textarea').length

    const times: number[] = []
    for (let i = 0; i < 40; i++) {
      const next = structuredClone(doc)
      const s = next.data.sections.find((x) => x.kind === 'entries')!
      if (s.kind === 'entries') s.items[0].bullets[0] += 'x'
      doc = next
      const t0 = performance.now()
      await act(async () => render())
      times.push(performance.now() - t0)
    }
    times.sort((a, b) => a - b)
    // Other test files compile TeX in parallel, which inflates some samples. The
    // fastest tenth still shows a regression: if every render got slow, so would it.
    const fast = times[Math.floor(times.length / 10)]
    console.log(`form with ${inputs} fields: p10 re-render ${fast.toFixed(2)} ms after one edit`)
    expect(fast).toBeLessThan(process.env.CI ? 50 : 16)
    await act(async () => root.unmount())
  })
})
