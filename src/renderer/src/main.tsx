import './assets/main.css'
import './lib/api'
import { growBoxes } from './lib/grow'
import { guardSelection } from './lib/selecting'
import { nameKeys } from './lib/platform'
import { initTheme } from './lib/theme'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { Crash } from './components/Crash'

initTheme()
growBoxes()
guardSelection()
nameKeys()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Crash>
      <App />
    </Crash>
  </StrictMode>
)
