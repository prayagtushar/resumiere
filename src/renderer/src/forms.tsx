import './assets/main.css'
import './lib/api'
import { nameKeys } from './lib/platform'
import { guardSelection } from './lib/selecting'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { FormsWindow } from './components/FormsWindow'

// The main window sets light or dark for the whole app, so this one only has to look.
const dark = window.matchMedia('(prefers-color-scheme: dark)')
const follow = (): void => void document.documentElement.classList.toggle('dark', dark.matches)
follow()
document.documentElement.classList.add('themed')
guardSelection()
nameKeys()
dark.addEventListener('change', follow)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FormsWindow />
  </StrictMode>
)
