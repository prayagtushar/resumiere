/** The LaTeX that may be drawn without a question: what this app made itself from a form, and what its owner
 *  wrote or said yes to. On a Mac the engine is shut in and nothing looks here. On Windows it is not, and LaTeX
 *  can read any file there, so nothing else gets to the engine (see lib/trust.ts and lib/api.ts). */
const known = new Set<string>()
const MOST = 96

export function ours<T extends string>(tex: T): T {
  known.delete(tex)
  known.add(tex)
  if (known.size > MOST) known.delete(known.values().next().value as string)
  return tex
}

export const isOurs = (tex: string): boolean => known.has(tex)
