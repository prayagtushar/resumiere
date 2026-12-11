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

    // Type into the first bullet the way a user does, through the form's own edit path.
    const textarea = host.querySelector('textarea')!
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
    const times: number[] = []
    for (let i = 0; i < 40; i++) {
      const t0 = performance.now()
      await act(async () => {
        setValue.call(textarea, textarea.value + 'x')
        textarea.dispatchEvent(new Event('input', { bubbles: true }))
      })
      await act(async () => render())
      times.push(performance.now() - t0)
    }
    expect(textarea.value.endsWith('x'.repeat(40))).toBe(true)
    times.sort((a, b) => a - b)
    const median = times[Math.floor(times.length / 2)]
    console.log(`form with ${inputs} fields: median re-render ${median.toFixed(2)} ms after one edit`)
    expect(median).toBeLessThan(process.env.CI ? 100 : 16)
    await act(async () => root.unmount())
  })
})
