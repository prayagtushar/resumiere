/** Accent colors. All are dark enough for text on white, and for white text on top of them. */
export const ACCENTS: { hex: string; name: string }[] = [
  { hex: '1E4E9C', name: 'Blue' },
  { hex: '1F2A5A', name: 'Navy' },
  { hex: '0F766E', name: 'Teal' },
  { hex: '256B3A', name: 'Green' },
  { hex: '5B2A9D', name: 'Purple' },
  { hex: '9D174D', name: 'Berry' },
  { hex: '7A1F2B', name: 'Burgundy' },
  { hex: '9A3412', name: 'Rust' },
  { hex: '3F4753', name: 'Slate' }
]

type Shade = 'same' | 'darker' | 'tint' | 'line'

/** The colors of each template that carry its accent, and how each follows from it. */
const USES: Record<string, Record<string, Shade>> = {
  classic: { accent: 'same' },
  compact: { accent: 'same' },
  engineer: { accent: 'same' },
  bold: { accent: 'same' },
  modern: { accent: 'same', band: 'darker' },
  minimal: { slate: 'same' },
  executive: { linkblue: 'same', accent: 'same' },
  academic: { burgundy: 'same' },
  timeline: { accent: 'same', line: 'line' },
  'two-column': { navy: 'same' },
  sidebar: { accent: 'same', panel: 'tint' }
}

export const hasAccent = (template: string): boolean => template in USES

function shade(hex: string, how: Shade): string {
  if (how === 'same') return hex
  const to = how === 'darker' ? 0 : 255
  const amount = how === 'darker' ? 0.25 : how === 'tint' ? 0.91 : 0.7
  return [0, 2, 4]
    .map((i) => parseInt(hex.slice(i, i + 2), 16))
    .map((v) => Math.round(v + (to - v) * amount).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
}

export function accentTex(tex: string, template: string, accent: string | undefined): string {
  const uses = USES[template]
  if (!accent || !uses) return tex
  return tex.replace(/\\definecolor\{(\w+)\}\{HTML\}\{[0-9A-Fa-f]{6}\}/g, (all, name: string) =>
    uses[name] ? `\\definecolor{${name}}{HTML}{${shade(accent, uses[name])}}` : all
  )
}

/** The accent a template is drawn with when none is chosen. */
export function ownAccent(tex: string, template: string): string | null {
  const name = Object.entries(USES[template] ?? {}).find(([, how]) => how === 'same')?.[0]
  return name ? (tex.match(new RegExp(`\\\\definecolor\\{${name}\\}\\{HTML\\}\\{([0-9A-Fa-f]{6})\\}`))?.[1] ?? null) : null
}
