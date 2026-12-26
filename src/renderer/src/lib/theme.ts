import { useSyncExternalStore } from 'react'

export type ThemePref = 'system' | 'light' | 'dark'
const KEY = 'rb-theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

let pref: ThemePref = readPref()

const resolve = (p: ThemePref): 'light' | 'dark' => (p === 'system' ? (media.matches ? 'dark' : 'light') : p)

/** The title bar, menus and system windows go along, and the next start opens in it. */
const applyWindowTheme = (p: ThemePref): void => void window.api.setTheme(p).catch(() => {})

function apply(): void {
  document.documentElement.classList.toggle('dark', resolve(pref) === 'dark')
  document.documentElement.classList.add('themed')
  listeners.forEach((l) => l())
}

function setThemePref(p: ThemePref): void {
  pref = p
  try {
    localStorage.setItem(KEY, p)
  } catch {
  }
  apply()
  applyWindowTheme(p)
}

export function initTheme(): void {
  apply()
  applyWindowTheme(pref)
  media.addEventListener('change', () => pref === 'system' && apply())
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('theme-ready')))
}

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useTheme(): [ThemePref, (p: ThemePref) => void, 'light' | 'dark'] {
  const p = useSyncExternalStore(subscribe, () => pref)
  const resolved = useSyncExternalStore(subscribe, () => resolve(pref))
  return [p, setThemePref, resolved]
}
