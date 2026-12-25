import { useEffect, useRef, useState } from 'react'
import { parseResume } from '../../../shared/resume/parse'
import { renderers } from '../../../shared/resume/templates'
import type { ResumeDoc } from '../../../shared/resume/types'
import type { ResumeFile } from '../components/Applications'

/** Every resume in the folder by its full path, read again only when its file changes. Null until the first look is done. */
export function useResumes(files: ResumeFile[]): ReadonlyMap<string, ResumeDoc> | null {
  const [docs, setDocs] = useState<ReadonlyMap<string, ResumeDoc> | null>(null)
  const read = useRef(new Map<string, { modified: number; doc: Promise<ResumeDoc | null> }>())
  useEffect(() => {
    let stale = false
    read.current = new Map(
      files.map(({ abs, node: { modified } }) => {
        const had = read.current.get(abs)
        if (had?.modified === modified) return [abs, had]
        const doc = window.api.peekFile(abs).then((c) => parseResume(c, Object.keys(renderers))).catch(() => null)
        return [abs, { modified, doc }]
      })
    )
    void Promise.all([...read.current].map(async ([abs, r]) => [abs, await r.doc] as const)).then((all) => {
      if (!stale) setDocs(new Map(all.flatMap(([abs, doc]) => (doc ? [[abs, doc]] : []))))
    })
    return () => {
      stale = true
    }
  }, [files])
  return docs
}
