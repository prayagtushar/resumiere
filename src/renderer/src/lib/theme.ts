import { useSyncExternalStore } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'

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

async function applyWindowTheme(p: ThemePref): Promise<void> {
  try {
    await getCurrentWindow().setTheme(p === 'system' ? null : p)
  } catch {
  }
}

function apply(): void {
  document.documentElement.classList.toggle('dark', resolve(pref) === 'dark')
  listeners.forEach((l) => l())
}

export function setThemePref(p: ThemePref): void {
  pref = p
  try {
    localStorage.setItem(KEY, p)
  } catch {
  }
  apply()
  void applyWindowTheme(p)
}

export function initTheme(): void {
  apply()
  void applyWindowTheme(pref)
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
