import { useEffect, useState } from 'react'
import * as pdfjs from '../lib/pdfjs'
import { renderResume, withTemplate } from '../../../shared/resume/templates'
import type { ResumeDoc } from '../../../shared/resume/types'

export interface Thumb {
  url: string
  pages: number
}

const WIDTH = 440
/** Rendered pages by LaTeX source, so coming back to Design is instant. */
const cache = new Map<string, Thumb>()
const KEEP = 60

async function draw(pdf: Uint8Array): Promise<Thumb> {
  const task = pdfjs.getDocument({ data: pdf.slice() })
  try {
    const doc = await task.promise
    const page = await doc.getPage(1)
    const viewport = page.getViewport({ scale: WIDTH / page.getViewport({ scale: 1 }).width })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvas, viewport }).promise
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
    canvas.width = canvas.height = 0
    return { url: blob ? URL.createObjectURL(blob) : '', pages: doc.numPages }
  } finally {
    void task.destroy()
  }
}

/** This resume, drawn in every template: the current one first, then one at a time in the background. */
export function useTemplateThumbs(resume: ResumeDoc | null, ids: string[], docKey: string, active: boolean): Record<string, Thumb> {
  const [thumbs, setThumbs] = useState<Record<string, Thumb>>({})
  const key = ids.join()
  useEffect(() => {
    if (!active || !resume) return
    let stale = false
    const order = [resume.template, ...ids.filter((id) => id !== resume.template)]
    const jobs = order.map((id) => ({ id, source: renderResume(id === resume.template ? resume : withTemplate(resume, id)) }))
    // Show what is already drawn; a template whose picture is out of date keeps it until the new one is ready.
    setThumbs((old) => {
      const next = { ...old }
      for (const j of jobs) if (cache.has(j.source)) next[j.id] = cache.get(j.source)!
      return next
    })
    const t = setTimeout(async () => {
      for (const { id, source } of jobs) {
        if (stale) return
        if (cache.has(source)) continue
        try {
          const r = await window.api.compile(`${docKey}-look`, source)
          if (stale) return
          if (r.status !== 'ok') continue
          const thumb = await draw(r.pdf)
          cache.set(source, thumb)
          if (cache.size > KEEP) {
            const [oldest, gone] = cache.entries().next().value!
            cache.delete(oldest)
            // Give an <img> still showing it time to move on.
            setTimeout(() => URL.revokeObjectURL(gone.url), 10_000)
          }
          if (!stale) setThumbs((old) => ({ ...old, [id]: thumb }))
        } catch {
          // The sample picture stays.
        }
      }
    }, 150)
    return () => {
      stale = true
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resume, key, docKey, active])
  // Another document's pictures must never show for this one.
  useEffect(() => setThumbs({}), [docKey])
  return thumbs
}
