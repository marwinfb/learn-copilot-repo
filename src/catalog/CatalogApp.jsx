import React, { useState, useCallback, useEffect, useMemo, useRef, createContext, useContext } from 'react'
import { catalog, getCatalogStats, searchCatalog, formatLabel, getComponentByPath, rawModules } from './registry'
import { catalystComponents, formatCatalystLabel } from './catalystRegistry'
import { useFavorites, useRecents, useDarkPreference, useNotes, useCollections } from './useLocalStorage'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { html } from '@codemirror/lang-html'
import { oneDark } from '@codemirror/theme-one-dark'
import { foldGutter } from '@codemirror/language'
import { diffLines } from 'diff'
import JSZip from 'jszip'

// ── Global preferences context ────────────────────────────────────────────────
const CatalogContext = createContext({
  favorites: new Set(),
  toggleFavorite: () => {},
  darkPreference: false,
  setDarkPreference: () => {},
  notes: {},
  setNote: () => {},
  collections: [],
  setCollections: () => {},
  onSelectType: () => {},
})

const FRAMEWORKS = [
  { id: 'react',   label: 'React',   ext: 'jsx' },
  { id: 'html',    label: 'HTML',    ext: 'html' },
  { id: 'vue',     label: 'Vue',     ext: 'vue' },
  { id: 'snippet', label: 'Snippet', ext: 'jsx' },
  { id: 'v3diff',  label: 'v3 Diff', ext: null },
]

function getLang(frameworkId) {
  if (frameworkId === 'react' || frameworkId === 'snippet') return javascript({ jsx: true })
  return html()
}

const codeFoldGutter = foldGutter({
  openText: '▾',    // VS Code-style: down triangle = block is open (click to fold)
  closedText: '▸',  // VS Code-style: right triangle = block is folded (click to expand)
})

// ── Helpers ───────────────────────────────────────────────────────────────────
const SECTION_LABELS = {
  'application-ui': 'Application UI',
  ecommerce: 'Ecommerce',
  marketing: 'Marketing',
}

const SECTION_ICONS = {
  'application-ui': (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0H3" />
    </svg>
  ),
  ecommerce: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
    </svg>
  ),
  marketing: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 110-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 01-1.44-4.282m3.102.069a18.03 18.03 0 01-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 018.835 2.535M10.34 6.66a23.847 23.847 0 008.835-2.535m0 0A23.74 23.74 0 0018.795 3m.38 1.125a23.91 23.91 0 011.014 5.395m-1.014 8.855c-.118.38-.245.754-.38 1.125m.38-1.125a23.91 23.91 0 001.014-5.395m0-3.46c.495.413.811 1.035.811 1.73 0 .695-.316 1.317-.811 1.73m0-3.46a24.347 24.347 0 010 3.46" />
    </svg>
  ),
}

// ── Loading spinner ───────────────────────────────────────────────────────────
function Spinner() {
  return (
    <div className="flex items-center justify-center h-48">
      <div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

// ── Snippet generator (feature 7) ─────────────────────────────────────────────
function generateSnippet(code) {
  if (!code) return ''
  let r = code
  r = r.replace(/^['"]use client['"]\s*\n?/m, '')
  r = r.replace(/^import\s[^\n]+\n?/gm, '')
  // Remove data const arrays/objects (multi-line)
  r = r.replace(/^(?:export\s+)?(?:const|let|var)\s+\w+\s*=\s*\[[\s\S]*?\]\s*\n/gm, '')
  r = r.replace(/^(?:export\s+)?(?:const|let|var)\s+\w+\s*=\s*\{[\s\S]*?\}\s*\n/gm, '')
  // Remove className attributes
  r = r.replace(/\s+className=(?:"[^"]*"|'[^']*'|\{[^{}]*\})/g, '')
  // Replace string values with placeholders
  r = r.replace(/"[A-Z][^"]{1,80}"/g, '"Label"')
  r = r.replace(/'[A-Z][^']{1,80}'/g, "'Label'")
  r = r.replace(/(?<=>)[^<>{}\n]{5,120}(?=<)/g, 'Text')
  r = r.replace(/\n{3,}/g, '\n\n')
  return r.trim()
}

// ── Tailwind class extractor (feature 8) ─────────────────────────────────────
function extractTailwindClasses(code) {
  if (!code) return []
  const classes = new Set()
  for (const m of code.matchAll(/className="([^"]+)"/g))
    m[1].split(/\s+/).filter(Boolean).forEach((c) => classes.add(c))
  for (const m of code.matchAll(/className=\{`([^`]+)`\}/g))
    m[1].split(/[\s\n]+/).filter((c) => c && !/^\$\{/.test(c)).forEach((c) => classes.add(c))
  for (const m of code.matchAll(/className=\{[^}]*['"]([^'"]+)['"]/g))
    m[1].split(/\s+/).filter(Boolean).forEach((c) => classes.add(c))
  return [...classes].sort()
}

// ── Diff viewer (feature 9) ───────────────────────────────────────────────────
function DiffViewer({ v4Code, v3Code }) {
  if (v3Code === undefined) {
    return (
      <div className="bg-[#282c34] flex items-center justify-center h-32">
        <div className="w-5 h-5 border-2 border-slate-600 border-t-slate-300 rounded-full animate-spin" />
      </div>
    )
  }
  if (v3Code === null) {
    return <div className="bg-[#282c34] p-6 text-slate-400 text-sm text-center">Not available in v3</div>
  }
  const diff = diffLines(v3Code, v4Code ?? '')
  return (
    <div className="bg-[#282c34] overflow-auto max-h-[75vh]">
      <pre className="text-xs font-mono p-4 leading-5">
        {diff.map((part, i) => {
          const lines = part.value.split('\n').filter((_, li, arr) => li < arr.length - 1 || arr[li])
          return lines.map((line, li) => (
            <div
              key={`${i}-${li}`}
              style={{
                color: part.added ? '#4ade80' : part.removed ? '#f87171' : '#6b7280',
                backgroundColor: part.added ? 'rgba(74,222,128,0.07)' : part.removed ? 'rgba(248,113,113,0.07)' : 'transparent',
                paddingLeft: 4,
              }}
            >
              {(part.added ? '+ ' : part.removed ? '- ' : '  ') + line}
            </div>
          ))
        })}
      </pre>
    </div>
  )
}

// ── Code viewer ───────────────────────────────────────────────────────────────
function CodeViewer({ component }) {
  const [framework, setFramework] = useState('react')
  const [code, setCode] = useState(null)
  const [v3Code, setV3Code] = useState(undefined)
  const [copied, setCopied] = useState(false)
  const [showClasses, setShowClasses] = useState(false)
  const [classesCopied, setClassesCopied] = useState(false)
  const classesRef = useRef(null)

  const extensions = useMemo(
    () => (framework === 'v3diff' ? [] : [getLang(framework), codeFoldGutter]),
    [framework],
  )

  useEffect(() => {
    if (framework === 'v3diff') return
    setCode(null)
    const loader =
      framework === 'react' || framework === 'snippet' ? component.rawLoader
      : framework === 'html' ? component.htmlRawLoader
      : component.vueRawLoader

    if (!loader) { setCode('// Not available for this component'); return }
    loader().then((raw) => {
      const clean = (framework === 'react' || framework === 'snippet')
        ? raw.replace(/^['"]use client['"]\s*\n?/, '')
        : raw
      setCode(framework === 'snippet' ? generateSnippet(clean) : clean)
    })
  }, [component.path, framework])

  useEffect(() => {
    if (framework !== 'v3diff') return
    setCode(null)
    setV3Code(undefined)
    Promise.all([
      component.rawLoader
        ? component.rawLoader().then((r) => r.replace(/^['"]use client['"]\s*\n?/, ''))
        : Promise.resolve(null),
      component.v3RawLoader ? component.v3RawLoader() : Promise.resolve(null),
    ]).then(([v4, v3]) => {
      setCode(v4)
      setV3Code(v3)
    })
  }, [component.path, framework])

  // Close classes popover on outside click
  useEffect(() => {
    if (!showClasses) return
    const h = (e) => { if (!classesRef.current?.contains(e.target)) setShowClasses(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [showClasses])

  const handleCopy = () => {
    if (!code) return
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const tailwindClasses = useMemo(
    () => (framework === 'v3diff' ? [] : extractTailwindClasses(code)),
    [code, framework],
  )

  const handleCopyClasses = () => {
    navigator.clipboard.writeText(tailwindClasses.join(' '))
    setClassesCopied(true)
    setTimeout(() => setClassesCopied(false), 2000)
  }

  return (
    <div className="rounded-lg overflow-hidden text-sm">
      {/* Framework tabs + actions */}
      <div className="border-b border-gray-200 bg-gray-50 px-4 flex items-center gap-0">
        <div className="flex items-center gap-0 flex-wrap -mb-px">
          {FRAMEWORKS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFramework(f.id)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                framework === f.id
                  ? 'text-sky-600 border-sky-500'
                  : 'text-gray-500 hover:text-gray-700 border-transparent hover:border-gray-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 ml-auto shrink-0">
          {/* Classes button */}
          <div ref={classesRef} className="relative">
            <button
              onClick={() => setShowClasses((v) => !v)}
              title="Extract Tailwind classes"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6h.008v.008H6V6z" />
              </svg>
              Classes
            </button>
            {showClasses && (
              <div className="absolute right-0 top-full mt-1 w-80 max-h-64 bg-[#1e2127] border border-white/10 rounded-lg shadow-xl z-50 flex flex-col">
                <div className="flex items-center justify-between px-3 py-2 border-b border-white/5 shrink-0">
                  <span className="text-xs text-slate-300 font-medium">{tailwindClasses.length} classes</span>
                  <div className="flex gap-1">
                    <button
                      onClick={handleCopyClasses}
                      className="px-2 py-0.5 text-xs text-slate-400 hover:text-white hover:bg-white/5 rounded transition-colors"
                    >
                      {classesCopied ? '✓ Copied' : 'Copy all'}
                    </button>
                    <button
                      onClick={() => setShowClasses(false)}
                      className="px-2 py-0.5 text-xs text-slate-400 hover:text-white hover:bg-white/5 rounded transition-colors"
                    >
                      ✕
                    </button>
                  </div>
                </div>
                <div className="overflow-y-auto p-3">
                  {tailwindClasses.length === 0
                    ? <p className="text-xs text-slate-500 italic">No classes found</p>
                    : <p className="text-xs font-mono text-slate-300 leading-relaxed break-all">{tailwindClasses.join(' ')}</p>
                  }
                </div>
              </div>
            )}
          </div>
          {/* Copy button (not shown for diff) */}
          {framework !== 'v3diff' && (
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-400 hover:text-gray-600 transition-colors"
            >
              {copied ? (
                <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>Copied!</>
              ) : (
                <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" /></svg>Copy</>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Editor */}
      {framework === 'v3diff' ? (
        <DiffViewer v4Code={code} v3Code={v3Code} />
      ) : !code ? (
        <div className="bg-[#282c34] flex items-center justify-center h-32">
          <div className="w-5 h-5 border-2 border-slate-600 border-t-slate-300 rounded-full animate-spin" />
        </div>
      ) : (
        <CodeMirror
          value={code}
          extensions={extensions}
          theme={oneDark}
          editable={false}
          maxHeight="75vh"
          basicSetup={{ lineNumbers: true, foldGutter: false, highlightActiveLine: false }}
        />
      )}
    </div>
  )
}

// ── Iframe-based component preview ────────────────────────────────────────────
function IframePreview({ component, isDark = false, fixedHeight = null, onHeightChange }) {
  const [autoHeight, setAutoHeight] = useState(400)
  const [loading, setLoading] = useState(true)

  const iframeHeight = fixedHeight ?? autoHeight

  const componentId = useMemo(
    () => component.path.replace('../components/', '').replace('.jsx', ''),
    [component.path],
  )

  const iframeId = useMemo(
    () => `${componentId}-${Math.random().toString(36).slice(2)}`,
    [componentId],
  )

  useEffect(() => {
    setLoading(true)
    if (!fixedHeight) setAutoHeight(400)
    const handler = (e) => {
      if (e.data?.type === 'tw-catalog-height' && e.data.iframeId === iframeId) {
        const h = Math.max(e.data.height, 200)
        setAutoHeight(h)
        onHeightChange?.(h)
        setLoading(false)
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [iframeId, isDark])

  const src = `/preview.html?c=${encodeURIComponent(componentId)}&iid=${encodeURIComponent(iframeId)}${isDark ? '&dark=1' : ''}`

  return (
    <iframe
      key={`${iframeId}-${isDark}`}
      src={src}
      title={component.label}
      style={{ width: '100%', height: iframeHeight, border: 'none', display: 'block', opacity: loading ? 0 : 1, transition: 'opacity 0.2s' }}
    />
  )
}

// ── Viewport presets ──────────────────────────────────────────────────────────
const VIEWPORTS = [
  { id: 'desktop', label: 'Desktop', width: null },
  { id: 'tablet',  label: 'Tablet',  width: 768 },
  { id: 'mobile',  label: 'Mobile',  width: 390 },
]

// ── Similar components (feature 5) ────────────────────────────────────────────
function SimilarComponents({ component, section, group, type }) {
  const { onSelectType } = useContext(CatalogContext)

  const similar = useMemo(() => {
    const result = []
    const sameType = catalog[section]?.[group]?.[type] ?? []
    for (const c of sameType) {
      if (c.path !== component.path && result.length < 4)
        result.push({ ...c, type, group, section })
    }
    if (result.length >= 4) return result
    const types = Object.keys(catalog[section]?.[group] ?? {})
    const idx = types.indexOf(type)
    for (let delta = 1; result.length < 4 && delta < types.length; delta++) {
      for (const offset of [delta, -delta]) {
        const adjType = types[idx + offset]
        if (!adjType) continue
        for (const c of (catalog[section]?.[group]?.[adjType] ?? [])) {
          if (result.length >= 4) break
          result.push({ ...c, type: adjType, group, section })
        }
      }
    }
    return result
  }, [component.path, section, group, type])

  if (!similar.length) return null

  const handleChipClick = (s) => {
    if (s.section === section && s.group === group && s.type === type) {
      // Same type — scroll to that component card in the current view
      const el = document.getElementById(`card-${CSS.escape(s.path)}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      // Different type — navigate there
      onSelectType({ section: s.section, group: s.group, type: s.type })
    }
  }

  return (
    <div className="px-4 py-3 bg-gray-50 border-t border-gray-100">
      <p className="text-xs font-medium text-gray-500 mb-2">You might also like</p>
      <div className="flex flex-wrap gap-1.5">
        {similar.map((s) => (
          <button
            key={s.path}
            onClick={() => handleChipClick(s)}
            className="px-3 py-1 text-xs bg-white border border-gray-200 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 text-gray-600 rounded-full transition-colors"
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// ── Collection dropdown (feature 10) ──────────────────────────────────────────
function CollectionDropdown({ component, onClose }) {
  const { collections, setCollections } = useContext(CatalogContext)
  const [newName, setNewName] = useState('')
  const [showNew, setShowNew] = useState(false)

  const isIn = (col) => col.componentPaths.includes(component.path)

  const toggle = (colId) => {
    setCollections((prev) => prev.map((col) => {
      if (col.id !== colId) return col
      const paths = isIn(col)
        ? col.componentPaths.filter((p) => p !== component.path)
        : [...col.componentPaths, component.path]
      return { ...col, componentPaths: paths }
    }))
  }

  const create = () => {
    const name = newName.trim()
    if (!name) return
    setCollections((prev) => [...prev, { id: `col-${Date.now()}`, name, componentPaths: [component.path] }])
    setNewName('')
    setShowNew(false)
  }

  return (
    <div className="absolute right-0 top-full mt-1 w-52 bg-white border border-gray-200 rounded-lg shadow-lg z-50 py-1">
      {collections.length === 0 && !showNew && (
        <p className="px-3 py-2 text-xs text-gray-400">No collections yet</p>
      )}
      {collections.map((col) => (
        <button
          key={col.id}
          onClick={() => toggle(col.id)}
          className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50 transition-colors"
        >
          <span className={`w-3.5 h-3.5 border rounded flex items-center justify-center shrink-0 ${isIn(col) ? 'bg-sky-500 border-sky-500' : 'border-gray-300'}`}>
            {isIn(col) && <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>}
          </span>
          <span className="truncate flex-1 text-left">{col.name}</span>
          <span className="text-gray-400 shrink-0">{col.componentPaths.length}</span>
        </button>
      ))}
      {showNew ? (
        <div className="px-2 py-1.5 flex gap-1 border-t border-gray-100 mt-1">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') create(); if (e.key === 'Escape') setShowNew(false) }}
            placeholder="Collection name"
            className="flex-1 text-xs px-2 py-1 border border-gray-200 rounded focus:outline-none focus:border-sky-400"
          />
          <button onClick={create} className="text-xs px-2 py-1 bg-sky-500 text-white rounded hover:bg-sky-600 transition-colors">+</button>
        </div>
      ) : (
        <button
          onClick={() => setShowNew(true)}
          className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-sky-600 hover:bg-sky-50 transition-colors border-t border-gray-100 mt-1"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
          New collection...
        </button>
      )}
    </div>
  )
}

// ── Collections sidebar section (feature 10) ──────────────────────────────────
function CollectionsSection() {
  const { collections, setCollections, onSelectType } = useContext(CatalogContext)
  const [expanded, setExpanded] = useState(() => new Set())

  const toggle = (id) => setExpanded((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })

  const remove = (colId, path) => {
    setCollections((prev) => prev.map((c) =>
      c.id === colId ? { ...c, componentPaths: c.componentPaths.filter((p) => p !== path) } : c
    ))
  }

  const deleteCollection = (colId) => {
    setCollections((prev) => prev.filter((c) => c.id !== colId))
  }

  if (!collections.length) return null

  return (
    <div className="border-b border-slate-800 py-2 px-2">
      <div className="px-2 py-1 text-xs font-semibold text-slate-400 uppercase tracking-widest">📁 Collections</div>
      {collections.map((col) => {
        const isOpen = expanded.has(col.id)
        return (
          <div key={col.id} className="group/col">
            <div className="flex items-center rounded-md hover:bg-slate-800 transition-colors">
              <button
                onClick={() => toggle(col.id)}
                className="flex items-center gap-2 px-2 py-1 flex-1 min-w-0 text-left"
              >
                <span className={`text-slate-500 transition-transform ${isOpen ? 'rotate-90' : ''}`}>
                  <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                  </svg>
                </span>
                <span className="text-xs text-slate-300 flex-1 truncate">{col.name}</span>
                <span className="text-xs text-slate-500 font-mono shrink-0">{col.componentPaths.length}</span>
              </button>
              <button
                onClick={() => deleteCollection(col.id)}
                title="Delete collection"
                className="opacity-0 group-hover/col:opacity-100 pr-2 text-slate-500 hover:text-red-400 transition-all shrink-0"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                </svg>
              </button>
            </div>
            {isOpen && col.componentPaths.map((path) => {
              const info = getComponentByPath(path)
              if (!info) return null
              return (
                <div key={path} className="ml-6 flex items-center gap-1 group pr-1">
                  <button
                    onClick={() => onSelectType({ section: info.section, group: info.group, type: info.type })}
                    className="flex-1 text-left px-2 py-0.5 text-xs text-slate-400 hover:text-slate-200 truncate transition-colors"
                  >
                    {info.component.label}
                  </button>
                  <button
                    onClick={() => remove(col.id, path)}
                    className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center text-slate-500 hover:text-red-400 transition-all shrink-0"
                    title="Remove from collection"
                  >
                    ×
                  </button>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

// ── Code search results (feature 6) ───────────────────────────────────────────
function CodeSearchResults({ query, results, loading }) {
  const { onSelectType } = useContext(CatalogContext)

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 p-12">
        <div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm text-gray-500">Searching code…</p>
      </div>
    )
  }

  if (!results.length) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 p-12 text-center">
        <div className="text-5xl mb-4">🔍</div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">No code matches for "{query}"</h3>
        <p className="text-sm text-gray-500">Try a different search term</p>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
          Code matches for <span className="text-sky-600">"{query}"</span>
        </h2>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="bg-sky-50 text-sky-700 text-xs font-medium px-2 py-0.5 rounded-full">{results.length} component{results.length !== 1 ? 's' : ''}</span>
        </div>
      </div>
      <div className="space-y-4">
        {results.slice(0, 60).map(({ section, group, type, component, matches }) => (
          <div key={component.path} className="border border-gray-200 rounded-lg overflow-hidden">
            <button
              onClick={() => onSelectType({ section, group, type })}
              className="w-full flex items-center gap-2 px-4 py-2.5 bg-gray-50 border-b border-gray-100 hover:bg-sky-50 text-left transition-colors"
            >
              <span className="text-sm font-medium text-gray-800">{component.label}</span>
              <span className="text-xs text-gray-400 ml-auto shrink-0">{formatLabel(type)}</span>
            </button>
            <div className="p-3 bg-slate-900">
              {matches.map(({ line, lineNum }) => (
                <div key={lineNum} className="font-mono text-xs flex gap-2 leading-5">
                  <span className="text-slate-500 w-8 shrink-0 text-right select-none">{lineNum}</span>
                  <span className="text-slate-300 truncate">{line.trim()}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Sidebar navigation ────────────────────────────────────────────────────────
function Sidebar({ library, onLibraryChange, selectedType, onSelectType, searchQuery, onSearchChange, selectedCatalyst, onSelectCatalyst, searchRef, recents, onRemoveRecent, onClearRecents, searchMode, onSearchModeChange, onExportZip }) {
  const { favorites, collections } = useContext(CatalogContext)
  const [expandedSections, setExpandedSections] = useState(() => new Set(['marketing']))
  const [expandedGroups, setExpandedGroups] = useState(() => new Set())

  const stats = getCatalogStats()

  const toggleSection = (section) => {
    setExpandedSections((prev) => { const n = new Set(prev); n.has(section) ? n.delete(section) : n.add(section); return n })
  }
  const toggleGroup = (key) => {
    setExpandedGroups((prev) => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n })
  }

  useEffect(() => {
    if (!selectedType) return
    const { section, group } = selectedType
    setExpandedSections((prev) => new Set([...prev, section]))
    setExpandedGroups((prev) => new Set([...prev, `${section}.${group}`]))
  }, [selectedType?.section, selectedType?.group])

  return (
    <aside className="flex flex-col w-72 min-w-72 bg-slate-900 h-screen overflow-y-auto sticky top-0 border-r border-slate-800">
      {/* Header */}
      <div className="px-4 pt-5 pb-4 border-b border-slate-800">
        {/* Library switcher */}
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5 uppercase tracking-wide">Library</label>
          <div className="relative">
            <select
              value={library}
              onChange={(e) => onLibraryChange(e.target.value)}
              className="w-full appearance-none bg-slate-800 text-slate-200 text-sm font-medium border border-slate-700 rounded-md pl-3 pr-8 py-1.5 focus:outline-none focus:border-sky-500 cursor-pointer"
            >
              <option value="tailwind-plus">Tailwind Plus Components</option>
              <option value="catalyst">Catalyst UI Kit</option>
            </select>
            <svg className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 15L12 18.75 15.75 15m-7.5-6L12 5.25 15.75 9" />
            </svg>
          </div>
        </div>

        {library === 'tailwind-plus' && (
          <>
            <div className="flex items-center gap-2 mb-3">
              <p className="text-xs text-slate-400">{stats.total} components</p>
            </div>

            {/* Search + mode toggle */}
            <div className="space-y-1.5">
              <div className="relative">
                <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 10.607z" />
                </svg>
                <input
                  ref={searchRef}
                  data-search-input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchMode === 'code' ? 'Search code…' : 'Search  ⌘K'}
                  className="w-full pl-8 pr-3 py-1.5 text-sm bg-slate-800/80 text-slate-200 placeholder-slate-500 rounded-lg border border-slate-700 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                />
                {searchQuery && (
                  <button
                    onClick={() => onSearchChange('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
              {/* Search mode toggle */}
              <div className="flex items-center gap-0.5 bg-slate-800 rounded-md p-0.5">
                <button
                  onClick={() => onSearchModeChange('names')}
                  className={`flex-1 py-0.5 text-[10px] font-medium rounded transition-colors ${searchMode === 'names' ? 'bg-slate-700 text-slate-200' : 'text-slate-500 hover:text-slate-400'}`}
                >
                  Search names
                </button>
                <button
                  onClick={() => onSearchModeChange('code')}
                  className={`flex-1 py-0.5 text-[10px] font-medium rounded transition-colors ${searchMode === 'code' ? 'bg-slate-700 text-slate-200' : 'text-slate-500 hover:text-slate-400'}`}
                >
                  Search code
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Favorites, Recents, Collections — Tailwind Plus only */}
      {library === 'tailwind-plus' && (
        <>
          {(favorites.size > 0 || recents.length > 0) && (
            <div className="border-b border-slate-800 py-2 px-2">
              {favorites.size > 0 && (
                <div className="mb-1">
                  <div className="px-2 py-1 text-xs font-semibold text-slate-400 uppercase tracking-widest">★ Favorites</div>
                  {[...favorites].map((path) => {
                    const info = getComponentByPath(path)
                    if (!info) return null
                    return (
                      <button
                        key={path}
                        onClick={() => onSelectType({ section: info.section, group: info.group, type: info.type })}
                        className="w-full text-left flex items-center gap-2 px-2 py-1 rounded-md text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
                      >
                        <svg className="w-3 h-3 text-yellow-500 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                        </svg>
                        <span className="truncate flex-1">{info.component.label}</span>
                        <span className="text-slate-500 text-[10px] shrink-0">{formatLabel(info.type)}</span>
                      </button>
                    )
                  })}
                  {/* Export ZIP button */}
                  <button
                    onClick={onExportZip}
                    className="w-full flex items-center gap-1.5 px-2 py-1 mt-0.5 text-xs text-slate-500 hover:text-slate-200 hover:bg-slate-800 rounded-md transition-colors"
                  >
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                    </svg>
                    Export ZIP ({favorites.size})
                  </button>
                </div>
              )}
              {recents.length > 0 && (
                <div>
                  <div className="flex items-center px-2 py-1">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest flex-1">🕒 Recent</span>
                    <button
                      onClick={onClearRecents}
                      title="Clear all recents"
                      className="text-xs text-slate-500 hover:text-slate-200 transition-colors"
                    >
                      Clear all
                    </button>
                  </div>
                  {recents.slice(0, 8).map((r, i) => (
                    <div key={i} className="group flex items-center rounded-md hover:bg-slate-800 transition-colors">
                      <button
                        onClick={() => onSelectType({ section: r.section, group: r.group, type: r.type })}
                        className="flex-1 text-left flex items-center gap-2 px-2 py-1 text-xs text-slate-400 group-hover:text-slate-200"
                      >
                        <svg className="w-3 h-3 text-slate-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="truncate">{r.label}</span>
                      </button>
                      <button
                        onClick={() => onRemoveRecent(r.section, r.group, r.type)}
                        title="Remove from recents"
                        className="opacity-0 group-hover:opacity-100 pr-2 text-slate-500 hover:text-slate-200 transition-opacity"
                      >
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Collections */}
          <CollectionsSection />
        </>
      )}

      {/* Navigation tree — Tailwind Plus */}
      {library === 'tailwind-plus' && (
        <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
          {Object.entries(catalog).map(([section, groups]) => {
            const isExpanded = expandedSections.has(section)
            return (
              <div key={section}>
                <button
                  onClick={() => toggleSection(section)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-slate-800 transition-colors group"
                >
                  <span className={`text-slate-400 group-hover:text-slate-300 transition-all ${isExpanded ? 'rotate-90' : ''}`}>
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                  </span>
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest flex-1">{SECTION_LABELS[section] ?? formatLabel(section)}</span>
                  <span className="text-xs text-slate-500 font-mono">{stats.bySection[section]}</span>
                </button>

                {isExpanded && Object.entries(groups).map(([group, types]) => {
                  const groupKey = `${section}.${group}`
                  const isGroupExpanded = expandedGroups.has(groupKey)
                  const groupCount = Object.values(types).reduce((s, c) => s + c.length, 0)

                  return (
                    <div key={group} className="ml-4">
                      <button
                        onClick={() => toggleGroup(groupKey)}
                        className="w-full flex items-center gap-2 px-2 py-1 rounded-md text-left hover:bg-slate-800 transition-colors group"
                      >
                        <span className={`text-slate-600 group-hover:text-slate-500 transition-all ${isGroupExpanded ? 'rotate-90' : ''}`}>
                          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                          </svg>
                        </span>
                        <span className="text-xs font-medium text-slate-400 flex-1">{formatLabel(group)}</span>
                        <span className="text-xs text-slate-500 font-mono">{groupCount}</span>
                      </button>

                      {isGroupExpanded && Object.entries(types).map(([type, components]) => {
                        const isSelected =
                          selectedType?.section === section &&
                          selectedType?.group === group &&
                          selectedType?.type === type

                        return (
                          <button
                            key={type}
                            onClick={() => onSelectType({ section, group, type })}
                            className={`w-full flex items-center justify-between gap-2 py-1 ml-3 text-left transition-colors ${
                              isSelected
                                ? 'text-white font-medium border-l-2 border-sky-500 pl-3 pr-3'
                                : 'text-slate-300 hover:text-white pl-3 pr-3 border-l-2 border-transparent'
                            }`}
                          >
                            <span className="text-xs truncate">{formatLabel(type)}</span>
                            <span className="text-xs font-mono text-slate-500 shrink-0">
                              {components.length}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </nav>
      )}

      {/* Catalyst component list */}
      {library === 'catalyst' && (
        <nav className="flex-1 px-2 py-3 overflow-y-auto">
          <p className="px-2 pb-2 text-xs text-slate-500">{catalystComponents.length} components</p>
          {catalystComponents.map((c) => (
            <button
              key={c.name}
              onClick={() => onSelectCatalyst(c)}
              className={`w-full text-left flex items-center gap-2 py-1.5 transition-colors text-xs mb-0.5 ${
                selectedCatalyst?.name === c.name
                  ? 'text-white font-medium border-l-2 border-sky-500 pl-3 pr-3'
                  : 'text-slate-300 hover:text-white pl-3 pr-3 border-l-2 border-transparent'
              }`}
            >
              <svg className="w-3 h-3 shrink-0 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
              </svg>
              {c.label}
            </button>
          ))}
        </nav>
      )}
    </aside>
  )
}

// ── Welcome / stats screen ────────────────────────────────────────────────────
function WelcomeScreen({ onSelectType }) {
  const stats = getCatalogStats()

  const sectionColors = {
    'application-ui': 'text-sky-600',
    ecommerce: 'text-emerald-600',
    marketing: 'text-violet-600',
  }

  return (
    <div className="flex flex-col items-center justify-center flex-1 p-12 text-center">
      <div className="w-16 h-16 bg-sky-500/10 border border-sky-500/20 rounded-2xl flex items-center justify-center mb-6">
        <svg className="w-8 h-8 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
        </svg>
      </div>
      <h2 className="text-2xl font-bold text-gray-900 mb-2">Tailwind Plus Components</h2>
      <p className="text-gray-500 mb-8 max-w-md">
        Browse <strong className="text-gray-700">{stats.total} professionally designed</strong> React components.
        Select a category from the sidebar to get started.
      </p>
      <div className="grid grid-cols-3 gap-4 w-full max-w-lg">
        {Object.entries(stats.bySection).map(([section, count]) => (
          <div
            key={section}
            className="bg-white rounded-2xl shadow-sm p-6 flex flex-col items-center"
          >
            <span className={`text-3xl font-bold ${sectionColors[section] ?? 'text-gray-900'}`}>{count}</span>
            <span className="text-xs font-medium text-gray-500 mt-1 text-center">{SECTION_LABELS[section] ?? formatLabel(section)}</span>
          </div>
        ))}
      </div>
      <p className="mt-8 text-sm text-gray-400">💡 Use the sidebar search to find components by name or category</p>
    </div>
  )
}

// ── Single component card ─────────────────────────────────────────────────────
function ComponentCard({ component, section, group, type }) {
  const { favorites, toggleFavorite, darkPreference, setDarkPreference, notes, setNote } = useContext(CatalogContext)
  const [mode, setMode] = useState('preview')
  const [viewport, setViewport] = useState('desktop')
  const [isDark, setIsDark] = useState(darkPreference)
  const [bgColor, setBgColor] = useState('#ffffff')
  const [zoom, setZoom] = useState(100)
  const [scrollLock, setScrollLock] = useState(false)
  const [iframeHeight, setIframeHeight] = useState(400)
  const [showNote, setShowNote] = useState(false)
  const [showCollections, setShowCollections] = useState(false)
  const [inView, setInView] = useState(false)
  const ref = useRef(null)
  const collRef = useRef(null)

  const vp = VIEWPORTS.find((v) => v.id === viewport)
  const isFavorite = favorites.has(component.path)
  const hasNote = !!(notes[component.path])
  const componentId = component.path.replace('../components/', '').replace('.jsx', '')

  const handleDarkToggle = () => {
    const next = !isDark
    setIsDark(next)
    setDarkPreference(next)
  }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setInView(true) },
      { rootMargin: '400px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!showCollections) return
    const h = (e) => { if (!collRef.current?.contains(e.target)) setShowCollections(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [showCollections])

  const displayHeight = (scrollLock ? 400 : iframeHeight) * (zoom / 100)

  return (
    <div ref={ref} id={`card-${CSS.escape(component.path)}`} className="bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden">
      {/* Card header */}
      <div className="flex items-center gap-1.5 px-4 py-3 bg-white border-b border-gray-100 flex-wrap">
        <span className="text-sm font-semibold text-gray-900 mr-auto truncate">{component.label}</span>

        {mode === 'preview' && (
          <>
            {/* Viewport */}
            <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5">
              {VIEWPORTS.map((v) => (
                <button key={v.id} onClick={() => setViewport(v.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${viewport === v.id ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700'}`}>
                  {v.label}
                </button>
              ))}
            </div>

            {/* Scroll lock */}
            <button
              onClick={() => setScrollLock((v) => !v)}
              title={scrollLock ? 'Auto-height mode' : 'Fixed-height scroll mode'}
              className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${scrollLock ? 'bg-gray-900 text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                {scrollLock
                  ? <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                  : <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5V6.75a4.5 4.5 0 119 0v3.75M3.75 21.75h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H3.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                }
              </svg>
            </button>

            {/* Background color picker */}
            <label title="Preview background color" className="relative flex items-center justify-center w-7 h-7 rounded-md hover:bg-gray-100 cursor-pointer transition-colors">
              <div className="w-4 h-4 rounded border border-gray-400/40" style={{ backgroundColor: bgColor }} />
              <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)}
                className="absolute inset-0 opacity-0 w-full h-full cursor-pointer rounded-lg" />
            </label>

            {/* Dark mode toggle */}
            <button onClick={handleDarkToggle}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${isDark ? 'bg-gray-900 text-yellow-300 hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}>
              {isDark ? (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" /></svg>
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" /></svg>
              )}
            </button>
          </>
        )}

        {/* Note button */}
        <button onClick={() => setShowNote((v) => !v)}
          title={hasNote ? 'View/edit note' : 'Add note'}
          className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${hasNote ? 'text-amber-600 bg-amber-50 hover:bg-amber-100' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}>
          <svg className="w-3.5 h-3.5" fill={hasNote ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
          </svg>
        </button>

        {/* Add to collection */}
        <div ref={collRef} className="relative">
          <button
            onClick={() => setShowCollections((v) => !v)}
            title="Add to collection"
            className="flex items-center justify-center w-7 h-7 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 10.5v6m3-3H9m4.06-7.19l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
            </svg>
          </button>
          {showCollections && <CollectionDropdown component={component} onClose={() => setShowCollections(false)} />}
        </div>

        {/* Favorite */}
        <button onClick={() => toggleFavorite(component.path)}
          title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${isFavorite ? 'text-yellow-500 bg-yellow-50 hover:bg-yellow-100' : 'text-gray-500 hover:text-yellow-500 hover:bg-yellow-50'}`}>
          <svg className="w-3.5 h-3.5" fill={isFavorite ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
          </svg>
        </button>

        {/* Open full page */}
        <a href={`/preview.html?c=${encodeURIComponent(componentId)}${isDark ? '&dark=1' : ''}`}
          target="_blank" rel="noopener noreferrer" title="Open full-page preview"
          className="flex items-center justify-center w-7 h-7 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
          </svg>
        </a>

        {/* Preview / Code toggle */}
        <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5">
          <button onClick={() => setMode('preview')}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${mode === 'preview' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700'}`}>
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            Preview
          </button>
          <button onClick={() => setMode('code')}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${mode === 'code' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700'}`}>
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" /></svg>
            Code
          </button>
        </div>
      </div>

      {/* Note panel */}
      {showNote && (
        <div className="border-b border-gray-100 px-4 py-3 bg-amber-50/50">
          <textarea
            value={notes[component.path] ?? ''}
            onChange={(e) => setNote(component.path, e.target.value)}
            placeholder="Add a note about this component…"
            rows={3}
            className="w-full text-sm text-gray-700 bg-white border border-amber-200 rounded-lg p-2.5 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-300 resize-none"
          />
        </div>
      )}

      {/* Content */}
      {inView ? (
        mode === 'preview' ? (
          <>
            <div
              className={`flex justify-center py-4 ${bgColor === '#ffffff' ? (isDark ? 'dark-preview-checkerboard' : 'preview-checkerboard') : ''}`}
              style={bgColor !== '#ffffff' ? { backgroundColor: bgColor } : {}}
            >
              <div
                className="w-full overflow-hidden rounded-lg shadow-sm transition-[max-width] duration-300 ease-in-out"
                style={vp.width ? { maxWidth: vp.width } : {}}
              >
                {/* Zoom + scroll-lock wrapper */}
                <div style={{ overflow: 'hidden', height: displayHeight }}>
                  <div style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top left' }}>
                    <IframePreview
                      component={component}
                      isDark={isDark}
                      fixedHeight={scrollLock ? 400 : null}
                      onHeightChange={(h) => setIframeHeight(h)}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Zoom slider */}
            <div className="flex items-center gap-3 px-4 py-2 bg-gray-50 border-t border-gray-100">
              <span className="text-xs text-gray-400 shrink-0">Zoom</span>
              <input
                type="range" min={50} max={150} value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1 h-1 accent-sky-500 cursor-pointer"
              />
              <span className="text-xs text-gray-500 font-mono w-9 text-right shrink-0">{zoom}%</span>
              {zoom !== 100 && (
                <button onClick={() => setZoom(100)} className="text-xs text-gray-400 hover:text-indigo-500 transition-colors" title="Reset zoom">↺</button>
              )}
            </div>

            {/* Similar components */}
            {section && group && type && (
              <SimilarComponents component={component} section={section} group={group} type={type} />
            )}
          </>
        ) : (
          <div className="p-5 bg-slate-900 rounded-b-2xl">
            <CodeViewer component={component} />
          </div>
        )
      ) : (
        <div className="h-48 bg-gray-50 flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-gray-300 border-t-sky-400 rounded-full animate-spin" />
        </div>
      )}
    </div>
  )
}

// ── Component grid for a selected type ───────────────────────────────────────
function ComponentGrid({ selectedType }) {
  const { section, group, type } = selectedType
  const components = catalog[section]?.[group]?.[type] ?? []

  return (
    <div className="p-6">
      <div className="mb-6">
        <nav className="flex items-center gap-1.5 text-sm text-gray-400 mb-2">
          <span>{SECTION_LABELS[section] ?? formatLabel(section)}</span>
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>
          <span>{formatLabel(group)}</span>
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>
          <span className="text-gray-900 font-medium">{formatLabel(type)}</span>
        </nav>
        <h2 className="text-2xl font-bold text-gray-900 tracking-tight">{formatLabel(type)}</h2>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="bg-sky-50 text-sky-700 text-xs font-medium px-2 py-0.5 rounded-full">{components.length} variant{components.length !== 1 ? 's' : ''}</span>
          <span className="text-sm text-gray-400">drag the preview to resize</span>
        </div>
      </div>
      <div className="space-y-6">
        {components.map((component) => (
          <ComponentCard key={component.path} component={component} section={section} group={group} type={type} />
        ))}
      </div>
    </div>
  )
}

// ── Search results view ───────────────────────────────────────────────────────
function SearchResults({ query }) {
  const { onSelectType } = useContext(CatalogContext)
  const results = searchCatalog(query)

  if (!results.length) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 p-12 text-center">
        <div className="text-5xl mb-4">🔍</div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">No results for "{query}"</h3>
        <p className="text-sm text-gray-500">Try a different search term like "button", "hero", or "navbar"</p>
      </div>
    )
  }

  const grouped = {}
  for (const result of results) {
    const key = `${result.section}/${result.group}/${result.type}`
    if (!grouped[key]) grouped[key] = { ...result, components: [] }
    grouped[key].components.push(result.component)
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
          Results for <span className="text-sky-600">"{query}"</span>
        </h2>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="bg-sky-50 text-sky-700 text-xs font-medium px-2 py-0.5 rounded-full">{results.length} component{results.length !== 1 ? 's' : ''}</span>
        </div>
      </div>
      <div className="space-y-8">
        {Object.entries(grouped).map(([key, { section, group, type, components }]) => (
          <div key={key}>
            <div className="flex items-start justify-between gap-4 mb-4">
              <button
                onClick={() => onSelectType({ section, group, type })}
                className="flex items-center gap-2 text-sm font-semibold text-gray-900 hover:text-sky-600 transition-colors"
              >
                <span>{SECTION_LABELS[section] ?? formatLabel(section)}</span>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>
                <span>{formatLabel(group)}</span>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>
                <span className="text-gray-900 font-semibold">{formatLabel(type)}</span>
              </button>
            </div>
            <div className="space-y-6">
              {components.map((component) => (
                <ComponentCard key={component.path} component={component} section={section} group={group} type={type} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Catalyst code viewer ──────────────────────────────────────────────────────
const CATALYST_TABS = [
  { id: 'js', label: 'JavaScript' },
  { id: 'ts', label: 'TypeScript' },
]

function CatalystCodeViewer({ component }) {
  const [tab, setTab] = useState('js')
  const [code, setCode] = useState(null)
  const [copied, setCopied] = useState(false)

  const extensions = useMemo(() => [javascript({ jsx: true, typescript: tab === 'ts' }), codeFoldGutter], [tab])

  useEffect(() => {
    setCode(null)
    const loader = tab === 'js' ? component.jsLoader : component.tsLoader
    if (loader) loader().then(setCode)
  }, [component.name, tab])

  const handleCopy = () => {
    if (!code) return
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="rounded-lg overflow-hidden text-sm">
      <div className="border-b border-gray-200 bg-gray-50 px-4 flex items-center gap-0">
        <div className="flex items-center gap-0 -mb-px">
          {CATALYST_TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === t.id ? 'text-sky-600 border-sky-500' : 'text-gray-500 hover:text-gray-700 border-transparent hover:border-gray-300'}`}>
              {t.label}
            </button>
          ))}
        </div>
        <button onClick={handleCopy} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-400 hover:text-gray-600 ml-auto transition-colors">
          {copied
            ? <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>Copied!</>
            : <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" /></svg>Copy</>
          }
        </button>
      </div>
      {!code ? (
        <div className="bg-[#282c34] flex items-center justify-center h-32">
          <div className="w-5 h-5 border-2 border-slate-600 border-t-slate-300 rounded-full animate-spin" />
        </div>
      ) : (
        <CodeMirror value={code} extensions={extensions} theme={oneDark} editable={false} maxHeight="75vh"
          basicSetup={{ lineNumbers: true, foldGutter: false, highlightActiveLine: false }} />
      )}
    </div>
  )
}

// ── Catalyst main panel ───────────────────────────────────────────────────────
function CatalystPanel({ component }) {
  if (!component) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 p-12 text-center">
        <div className="w-16 h-16 bg-sky-500/10 border border-sky-500/20 rounded-2xl flex items-center justify-center mb-6">
          <svg className="w-8 h-8 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Catalyst UI Kit</h2>
        <p className="text-gray-500 mb-6 max-w-md">
          A collection of <strong className="text-gray-700">{catalystComponents.length} production-ready</strong> React components.
          Select one from the sidebar to view it.
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-w-lg">
          {catalystComponents.map((c) => (
            <div key={c.name} className="px-2 py-1.5 bg-white shadow-sm rounded-lg text-xs text-gray-700 font-medium text-center">
              {c.label}
            </div>
          ))}
        </div>
      </div>
    )
  }

  const iframeComponentId = `catalyst-demos/${component.name}`

  return (
    <div className="p-6 space-y-6">
      <div>
        <span className="text-xs text-gray-400 uppercase tracking-wide font-semibold">Catalyst UI Kit</span>
        <h2 className="text-xl font-bold text-gray-900 mt-1">{component.label}</h2>
        <p className="text-sm text-gray-400 mt-0.5 font-mono">{component.name}.jsx / .tsx</p>
      </div>
      {component.demoLoader && (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-100">
            <span className="text-sm font-semibold text-gray-900">Preview</span>
          </div>
          <CatalystIframePreview componentId={iframeComponentId} label={component.label} />
        </div>
      )}
      <CatalystCodeViewer component={component} />
    </div>
  )
}

function CatalystIframePreview({ componentId, label }) {
  const [iframeHeight, setIframeHeight] = useState(300)
  const [loading, setLoading] = useState(true)
  const iframeId = useMemo(() => `${componentId}-${Math.random().toString(36).slice(2)}`, [componentId])

  useEffect(() => {
    setLoading(true)
    setIframeHeight(300)
    const handler = (e) => {
      if (e.data?.type === 'tw-catalog-height' && e.data.iframeId === iframeId) {
        setIframeHeight(Math.max(e.data.height, 100))
        setLoading(false)
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [iframeId])

  const src = `/preview.html?c=${encodeURIComponent(componentId)}&iid=${encodeURIComponent(iframeId)}`
  return (
    <div className="bg-white">
      <iframe key={iframeId} src={src} title={label}
        style={{ width: '100%', height: iframeHeight, border: 'none', display: 'block', opacity: loading ? 0 : 1, transition: 'opacity 0.2s' }} />
    </div>
  )
}

// ── Main catalog app ──────────────────────────────────────────────────────────
export default function CatalogApp() {
  const [library, setLibrary] = useState('tailwind-plus')
  const [selectedType, setSelectedType] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchMode, setSearchMode] = useState('names')
  const [codeSearchResults, setCodeSearchResults] = useState([])
  const [codeSearchLoading, setCodeSearchLoading] = useState(false)
  const [selectedCatalyst, setSelectedCatalyst] = useState(null)
  const searchInputRef = useRef(null)

  const { favorites, toggleFavorite } = useFavorites()
  const { recents, addRecent, removeRecent, clearRecents } = useRecents()
  const [darkPreference, setDarkPreference] = useDarkPreference()
  const { notes, setNote } = useNotes()
  const [collections, setCollections] = useCollections()

  // Code search effect (feature 6)
  useEffect(() => {
    if (searchMode !== 'code' || !searchQuery.trim()) {
      setCodeSearchResults([])
      setCodeSearchLoading(false)
      return
    }
    setCodeSearchLoading(true)
    const timer = setTimeout(async () => {
      const q = searchQuery.toLowerCase()
      const results = []
      for (const [path, loader] of Object.entries(rawModules)) {
        const raw = await loader()
        const lines = raw.split('\n')
        const matches = lines
          .map((line, i) => ({ line, lineNum: i + 1 }))
          .filter(({ line }) => line.toLowerCase().includes(q))
        if (matches.length) {
          const info = getComponentByPath(path)
          if (info) results.push({ ...info, matches: matches.slice(0, 3) })
        }
      }
      setCodeSearchResults(results)
      setCodeSearchLoading(false)
    }, 500)
    return () => clearTimeout(timer)
  }, [searchQuery, searchMode])

  // Export favorites as ZIP (feature 11)
  const handleExportZip = useCallback(async () => {
    const zip = new JSZip()
    const paths = [...favorites]
    const readmeLines = ['# Favorite Components\n', `Exported ${paths.length} components.\n`]
    for (const path of paths) {
      const loader = rawModules[path]
      if (!loader) continue
      const code = await loader()
      const relativePath = path.replace('../components/', '')
      zip.file(`components/${relativePath}`, code)
      readmeLines.push(`- ${relativePath}`)
    }
    zip.file('README.md', readmeLines.join('\n'))
    const blob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'favorite-components.zip'
    a.click()
    URL.revokeObjectURL(url)
  }, [favorites])

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      }
      if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        handleSearchChange('')
        searchInputRef.current?.blur()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const handleSelectType = useCallback((typeInfo) => {
    setSelectedType(typeInfo)
    setSearchQuery('')
    setSearchMode('names')
    addRecent({ ...typeInfo, label: formatLabel(typeInfo.type) })
  }, [addRecent])

  const handleSearchChange = useCallback((query) => {
    setSearchQuery(query)
  }, [])

  const handleLibraryChange = useCallback((lib) => {
    setLibrary(lib)
    setSelectedType(null)
    setSearchQuery('')
    setSelectedCatalyst(null)
    setSearchMode('names')
  }, [])

  const renderMain = () => {
    if (library === 'catalyst') return <CatalystPanel component={selectedCatalyst} />
    if (searchQuery && searchMode === 'code') {
      return <CodeSearchResults query={searchQuery} results={codeSearchResults} loading={codeSearchLoading} />
    }
    if (searchQuery && searchMode === 'names') return <SearchResults query={searchQuery} />
    if (selectedType) return <ComponentGrid selectedType={selectedType} />
    return <WelcomeScreen onSelectType={handleSelectType} />
  }

  return (
    <CatalogContext.Provider value={{
      favorites, toggleFavorite,
      darkPreference, setDarkPreference,
      notes, setNote,
      collections, setCollections,
      onSelectType: handleSelectType,
    }}>
      <div className="flex h-screen bg-gray-50 overflow-hidden">
        <Sidebar
          library={library}
          onLibraryChange={handleLibraryChange}
          selectedType={selectedType}
          onSelectType={handleSelectType}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          selectedCatalyst={selectedCatalyst}
          onSelectCatalyst={setSelectedCatalyst}
          searchRef={searchInputRef}
          recents={recents}
          onRemoveRecent={removeRecent}
          onClearRecents={clearRecents}
          searchMode={searchMode}
          onSearchModeChange={setSearchMode}
          onExportZip={handleExportZip}
        />
        <main className="flex-1 overflow-auto flex flex-col bg-gray-50">
          {renderMain()}
        </main>
      </div>
    </CatalogContext.Provider>
  )
}
