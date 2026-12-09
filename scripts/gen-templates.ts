import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { renderResume } from '../src/shared/resume/templates'
import { samples } from '../src/shared/resume/samples'

const root = resolve(import.meta.dirname, '..')
for (const [template, data] of Object.entries(samples)) {
  const tex = renderResume({ format: 'resume-builder', version: 1, template, font: null, data })
  mkdirSync(join(root, 'resources/templates', template), { recursive: true })
  writeFileSync(join(root, 'resources/templates', template, 'main.tex'), tex)
  console.log(`generated ${template}`)
}
