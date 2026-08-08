import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import './styles/themes/minimalist.css'
import './styles/themes/cards.css'
import './styles/themes/retro.css'
import './styles/themes/terminal.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
