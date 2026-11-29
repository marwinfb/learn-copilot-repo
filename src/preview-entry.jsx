import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Lazy map of all components
const modules = import.meta.glob('./components/**/*.jsx')

function sendHeight() {
  const height = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight, 200)
  window.parent.postMessage({ type: 'tw-catalog-height', height }, '*')
}

async function main() {
  const params = new URLSearchParams(window.location.search)
  const componentId = params.get('c')
  const root = document.getElementById('root')

  if (!componentId) return

  const path = `./components/${componentId}.jsx`
  const loader = modules[path]

  if (!loader) {
    root.innerHTML = `<div style="padding:2rem;color:#dc2626;font-family:monospace;font-size:0.875rem">
      Component not found:<br/>${path}
    </div>`
    sendHeight()
    return
  }

  try {
    const mod = await loader()
    const Component = mod.default

    createRoot(root).render(
      <StrictMode>
        <Component />
      </StrictMode>,
    )

    // Give React time to render, then report height
    setTimeout(sendHeight, 150)

    // Keep reporting as content settles (images, fonts, etc.)
    const ro = new ResizeObserver(sendHeight)
    ro.observe(document.body)
  } catch (err) {
    root.innerHTML = `<div style="padding:2rem;color:#dc2626;font-family:monospace;font-size:0.875rem">
      <strong>Render error</strong><br/>${err.message}
    </div>`
    sendHeight()
  }
}

main()
