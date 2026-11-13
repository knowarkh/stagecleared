import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { getStoredSettings, applyThemeToDom } from './lib/theme.ts'

// Initialisation immédiate du thème et de la palette primary enregistrés dès le boot
const initialSettings = getStoredSettings()
applyThemeToDom(initialSettings.theme, initialSettings.primaryColor)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
