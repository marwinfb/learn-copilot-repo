import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

const modules = import.meta.glob(['./components/**/*.jsx', './catalyst-demos/*.jsx'])

const params = new URLSearchParams(window.location.search)
const componentId = params.get('c')
const iframeId = params.get('iid')
const isDark = params.get('dark') === '1'

// Apply dark mode before render so components see the correct class immediately
if (isDark) {
  document.documentElement.classList.add('dark')
}

function sendHeight() {
  const height = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight, 200)
  window.parent.postMessage({ type: 'tw-catalog-height', height, iframeId }, '*')
}

async function main() {
  const root = document.getElementById('root')
  if (!componentId) return

  // Catalyst demos live at ./catalyst-demos/, Tailwind Plus at ./components/
  const path = componentId.startsWith('catalyst-demos/')
    ? `./${componentId}.jsx`
    : `./components/${componentId}.jsx`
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
    setTimeout(sendHeight, 150)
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
