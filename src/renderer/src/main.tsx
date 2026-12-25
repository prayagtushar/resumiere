import './assets/main.css'
import './lib/api'
import { growBoxes } from './lib/grow'
import { initTheme } from './lib/theme'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { Crash } from './components/Crash'

initTheme()
growBoxes()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Crash>
      <App />
    </Crash>
  </StrictMode>
)
