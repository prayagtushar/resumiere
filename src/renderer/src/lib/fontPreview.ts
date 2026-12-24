import type { CatalogFont, InstalledFont } from '../../../shared/fonts'

const loaded = new Map<string, Promise<string>>()

async function load(name: string, source: string | ArrayBuffer): Promise<string> {
  const face = new FontFace(name, typeof source === 'string' ? `url(${source})` : source)
  await face.load()
  document.fonts.add(face)
  return name
}

export function previewInstalled(font: InstalledFont): Promise<string> {
  const key = `rb-installed-${font.dir}`
  if (!loaded.has(key))
    loaded.set(
      key,
      window.api.fontBytes(font.dir, font.files.regular).then((bytes) => load(key, bytes.slice().buffer))
    )
  return loaded.get(key)!
}

export function previewBundled(file: string): Promise<string> {
  const key = `rb-bundled-${file.replace(/\W/g, '-')}`
  if (!loaded.has(key))
    loaded.set(
      key,
      window.api.bundledFont(file).then((bytes) => load(key, bytes.slice().buffer))
    )
  return loaded.get(key)!
}

export function previewCatalog(font: CatalogFont): Promise<string> {
  const key = `rb-catalog-${font.id}`
  if (!loaded.has(key)) {
    const weight = font.weights.reduce((b, w) => (Math.abs(w - 400) < Math.abs(b - 400) ? w : b), font.weights[0])
    const subset = font.subsets.includes('latin') ? 'latin' : font.defSubset
    const url = `https://cdn.jsdelivr.net/fontsource/fonts/${font.id}@latest/${subset}-${weight}-normal.woff2`
    loaded.set(key, load(key, url))
  }
  return loaded.get(key)!
}
