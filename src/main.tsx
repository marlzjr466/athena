import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './app/App'
import './styles/global.css'
import './styles/ui-overrides.css'
import './styles/appearance.css'
import { resolveAppearance } from '../shared/appearance'


const params = new URLSearchParams(window.location.search)
const surface = params.get('surface') ?? 'control'
document.documentElement.dataset.surface = surface
if (surface === 'control') document.documentElement.dataset.appearance = resolveAppearance(params.get('appearance'))
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
