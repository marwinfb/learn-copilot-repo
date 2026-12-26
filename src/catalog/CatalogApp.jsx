import React, { useState, useCallback, useEffect, useMemo, useRef, createContext, useContext } from 'react'
import { catalog, getCatalogStats, searchCatalog, formatLabel, getComponentByPath, rawModules } from './registry'
import TutorialPanel from './TutorialPanel'
import { catalystComponents, formatCatalystLabel } from './catalystRegistry'
import { useFavorites, useRecents, useDarkPreference, useNotes, useCollections, useColorPresets } from './useLocalStorage'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { html } from '@codemirror/lang-html'
import { oneDark } from '@codemirror/theme-one-dark'
import { foldGutter } from '@codemirror/language'
import { diffLines } from 'diff'
import JSZip from 'jszip'
import {
  ArrowLeft,
  ArrowRight,
  Braces,
  Check,
  ChevronRight,
  ChevronsUpDown,
  Code2,
  Clock3,
  Columns2,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FolderPlus,
  Keyboard,
  LayoutGrid,
  LayoutList,
  Lock,
  LockOpen,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Sun,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react'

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

// ── Live-edit preview ─────────────────────────────────────────────────────────
function buildLivePreviewSrcDoc(code, isDark) {
  const clean = code
    .replace(/^['"]use client['"]\s*\n?/m, '')
    .replace(/^import\s[^\n]+\n?/gm, '')
    .replace(/export\s+default\s+/, '')
  const match = clean.match(/(?:^|\n)(?:function|const|class)\s+([A-Z][A-Za-z0-9]*)/)
  const name = match?.[1] ?? 'Component'
  return `<!DOCTYPE html>
<html${isDark ? ' class="dark"' : ''}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://cdn.tailwindcss.com"></script>
<script src="https://unpkg.com/react@18/umd/react.development.js"></script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
<style>body{margin:0;padding:1rem;${isDark ? 'background:#111827;color:#f9fafb' : ''}}</style>
</head>
<body>
<div id="root"></div>
<script type="text/babel" data-presets="react">
const {useState,useEffect,useRef,useCallback,useMemo,Fragment,createContext,useContext,useReducer,useId}=React
${clean}
try{ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(${name}))}
catch(e){document.getElementById('root').innerHTML='<pre style="color:#f87171;padding:1rem;font-size:12px;white-space:pre-wrap">'+e.message+'</pre>'}
</script>
</body>
</html>`
}

function LivePreview({ code, isDark }) {
  const [srcDoc, setSrcDoc] = useState(() => buildLivePreviewSrcDoc(code, isDark))
  useEffect(() => {
    const t = setTimeout(() => setSrcDoc(buildLivePreviewSrcDoc(code, isDark)), 600)
    return () => clearTimeout(t)
  }, [code, isDark])
  return (
    <iframe
      key={isDark ? 'dark' : 'light'}
      srcDoc={srcDoc}
      sandbox="allow-scripts"
      title="Live preview"
      style={{ width: '100%', height: '400px', border: 'none', display: 'block' }}
    />
  )
}

// ── Code viewer ───────────────────────────────────────────────────────────────
function CodeViewer({ component, isEditing = false, onCodeChange, maxHeight = '75vh' }) {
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
          {isEditing && framework === 'react' && (
            <span className="ml-2 px-2 py-0.5 text-[10px] font-semibold bg-indigo-100 text-indigo-700 rounded-full">Editing</span>
          )}
        </div>
        <div className="flex items-center gap-1 ml-auto shrink-0">
          {/* Classes button */}
          <div ref={classesRef} className="relative">
            <button
              onClick={() => setShowClasses((v) => !v)}
              title="Extract Tailwind classes"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-400 hover:text-gray-600 transition-colors"
            >
              <Tag className="w-3.5 h-3.5" strokeWidth={2} />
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
                <><Check className="w-3.5 h-3.5" strokeWidth={2} />Copied!</>
              ) : (
                <><FileCode2 className="w-3.5 h-3.5" strokeWidth={2} />Copy</>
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
          editable={isEditing && framework === 'react'}
          onChange={isEditing && framework === 'react' ? (val) => { setCode(val); onCodeChange?.(val) } : undefined}
          maxHeight={maxHeight}
          basicSetup={{ lineNumbers: true, foldGutter: false, highlightActiveLine: isEditing }}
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
            {isIn(col) && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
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
          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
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
                  <ChevronRight className="w-2.5 h-2.5" />
                </span>
                <span className="text-xs text-slate-300 flex-1 truncate">{col.name}</span>
                <span className="text-xs text-slate-500 font-mono shrink-0">{col.componentPaths.length}</span>
              </button>
              <button
                onClick={() => deleteCollection(col.id)}
                title="Delete collection"
                className="opacity-0 group-hover/col:opacity-100 pr-2 text-slate-500 hover:text-red-400 transition-all shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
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
function Sidebar({ library, onLibraryChange, selectedType, onSelectType, searchQuery, onSearchChange, selectedCatalyst, onSelectCatalyst, searchRef, recents, onRemoveRecent, onClearRecents, searchMode, onSearchModeChange, onExportZip, onExportSettings, onImportSettings }) {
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
              <option value="tutorial">Tailwind v4 Tutorial</option>
            </select>
            <ChevronsUpDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" strokeWidth={2} />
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
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" strokeWidth={2} />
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
                    <X className="w-3.5 h-3.5" strokeWidth={2} />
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
                        <Star className="w-3 h-3 text-yellow-500 shrink-0 fill-current" />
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
                    <Download className="w-3 h-3" strokeWidth={2} />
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
                        <Clock3 className="w-3 h-3 text-slate-500 shrink-0" strokeWidth={2} />
                        <span className="truncate">{r.label}</span>
                      </button>
                      <button
                        onClick={() => onRemoveRecent(r.section, r.group, r.type)}
                        title="Remove from recents"
                        className="opacity-0 group-hover:opacity-100 pr-2 text-slate-500 hover:text-slate-200 transition-opacity"
                      >
                        <X className="w-3 h-3" strokeWidth={2} />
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
                    <ChevronRight className="w-3 h-3" />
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
                          <ChevronRight className="w-3 h-3" />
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
              <Code2 className="w-3 h-3 shrink-0 opacity-50" strokeWidth={2} />
              {c.label}
            </button>
          ))}
        </nav>
      )}
      {/* Settings backup — Tailwind Plus only (Feature 7) */}
      {library === 'tailwind-plus' && (
        <div className="border-t border-slate-800 p-3 flex gap-2 shrink-0">
          <button
            onClick={onExportSettings}
            title="Export settings to JSON"
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-md transition-colors"
          >
            <Download className="w-3 h-3" strokeWidth={2} />
            Export
          </button>
          <label
            title="Import settings from JSON"
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
          >
            <Upload className="w-3 h-3" strokeWidth={2} />
            Import
            <input type="file" accept=".json" className="hidden" onChange={onImportSettings} />
          </label>
        </div>
      )}
    </aside>
  )
}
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
        <LayoutGrid className="w-8 h-8 text-sky-500" strokeWidth={1.5} />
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
  const [lineCount, setLineCount] = useState(null)
  const [classCount, setClassCount] = useState(null)
  const [colorPresets, setColorPresets] = useColorPresets()
  // Live edit
  const [isEditing, setIsEditing] = useState(false)
  const [editedCode, setEditedCode] = useState(null)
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

  // Seed editedCode when editing starts
  useEffect(() => {
    if (!isEditing) return
    if (editedCode !== null) return // already seeded
    if (!component.rawLoader) return
    component.rawLoader().then((raw) => {
      setEditedCode(raw.replace(/^['"]use client['"]\s*\n?/, ''))
    })
  }, [isEditing, component.path])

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

  // Load stats lazily when component enters viewport (Feature 8)
  useEffect(() => {
    if (!inView || !component.rawLoader) return
    component.rawLoader().then((raw) => {
      const code = raw.replace(/^['"]use client['"]\s*\n?/, '')
      setLineCount(code.split('\n').length)
      setClassCount(extractTailwindClasses(code).length)
    })
  }, [inView, component.path])

  const displayHeight = (scrollLock ? 400 : iframeHeight) * (zoom / 100)

  return (
    <div ref={ref} id={`card-${CSS.escape(component.path)}`} className="bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden">
      {/* Card header */}
      <div className="flex items-center gap-1.5 px-4 py-3 bg-white border-b border-gray-100 flex-wrap">
        <div className="flex items-center gap-2 mr-auto min-w-0">
          <span className="text-sm font-semibold text-gray-900 truncate">{component.label}</span>
          {lineCount !== null && <span className="text-xs text-gray-400 font-mono shrink-0">{lineCount} lines</span>}
          {classCount !== null && <span className="text-xs text-gray-400 font-mono shrink-0">{classCount} classes</span>}
        </div>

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
              {scrollLock
                ? <Lock className="w-3.5 h-3.5" strokeWidth={2} />
                : <LockOpen className="w-3.5 h-3.5" strokeWidth={2} />
              }
            </button>

            {/* Color presets (Feature 10) */}
            {colorPresets.map((preset, i) => (
              <div key={i} className="relative group/swatch shrink-0">
                <button
                  title={`Apply ${preset}`}
                  onClick={() => setBgColor(preset)}
                  className="w-4 h-4 rounded-full border border-gray-300 hover:scale-110 transition-transform block"
                  style={{ backgroundColor: preset }}
                />
                <button
                  title="Remove preset"
                  onClick={() => setColorPresets((p) => p.filter((_, j) => j !== i))}
                  className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-red-500 text-white text-[8px] leading-none items-center justify-center hidden group-hover/swatch:flex"
                >×</button>
              </div>
            ))}
            {colorPresets.length < 8 && (
              <button
                title="Save current color as preset"
                onClick={() => setColorPresets((p) => [...p, bgColor])}
                className="w-3 h-3 rounded-full border-2 border-dashed border-gray-300 text-gray-400 hover:text-gray-600 flex items-center justify-center text-[8px] shrink-0 leading-none"
              >+</button>
            )}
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
                <Sun className="w-3.5 h-3.5" strokeWidth={2} />
              ) : (
                <Moon className="w-3.5 h-3.5" strokeWidth={2} />
              )}
            </button>
          </>
        )}

        {/* Note button */}
        <button onClick={() => setShowNote((v) => !v)}
          title={hasNote ? 'View/edit note' : 'Add note'}
          className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${hasNote ? 'text-amber-600 bg-amber-50 hover:bg-amber-100' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}>
          <Pencil className={`w-3.5 h-3.5 ${hasNote ? 'fill-current' : ''}`} strokeWidth={2} />
        </button>

        {/* Add to collection */}
        <div ref={collRef} className="relative">
          <button
            onClick={() => setShowCollections((v) => !v)}
            title="Add to collection"
            className="flex items-center justify-center w-7 h-7 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors"
          >
            <FolderPlus className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
          {showCollections && <CollectionDropdown component={component} onClose={() => setShowCollections(false)} />}
        </div>

        {/* Favorite */}
        <button onClick={() => toggleFavorite(component.path)}
          title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${isFavorite ? 'text-yellow-500 bg-yellow-50 hover:bg-yellow-100' : 'text-gray-500 hover:text-yellow-500 hover:bg-yellow-50'}`}>
          <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} strokeWidth={2} />
        </button>

        {/* Open full page */}
        <a href={`/preview.html?c=${encodeURIComponent(componentId)}${isDark ? '&dark=1' : ''}`}
          target="_blank" rel="noopener noreferrer" title="Open full-page preview"
          className="flex items-center justify-center w-7 h-7 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors">
          <ExternalLink className="w-3.5 h-3.5" strokeWidth={2} />
        </a>

        {/* Preview / Code / Split toggle (Feature 4) */}
        <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5">
          <button onClick={() => setMode('preview')}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${mode === 'preview' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700'}`}>
            <Eye className="w-3 h-3" strokeWidth={2} />
            Preview
          </button>
          <button onClick={() => setMode('code')}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${mode === 'code' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700'}`}>
            <Code2 className="w-3 h-3" strokeWidth={2} />
            Code
          </button>
          <button onClick={() => setMode('split')}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${mode === 'split' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700'}`}>
            <Columns2 className="w-3 h-3" strokeWidth={2} />
            Split
          </button>
        </div>

        {/* Live edit toggle */}
        <button
          onClick={() => {
            if (isEditing) {
              setIsEditing(false)
              setEditedCode(null)
            } else {
              setIsEditing(true)
              setMode('split')
            }
          }}
          title={isEditing ? 'Stop editing (reset changes)' : 'Edit code with live preview'}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors border ${
            isEditing
              ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
              : 'text-gray-500 border-gray-200 hover:text-indigo-600 hover:border-indigo-300 hover:bg-indigo-50'
          }`}
        >
          <Pencil className="w-3 h-3" strokeWidth={2} />
          {isEditing ? 'Editing' : 'Edit'}
        </button>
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
              className={`flex justify-center py-4 px-6 ${bgColor === '#ffffff' ? (isDark ? 'dark-preview-checkerboard' : 'preview-checkerboard') : ''}`}
              style={bgColor !== '#ffffff' ? { backgroundColor: bgColor } : {}}
            >
              <div
                className="w-full overflow-hidden transition-[max-width] duration-300 ease-in-out"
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
                <button onClick={() => setZoom(100)} className="text-xs text-gray-400 hover:text-indigo-500 transition-colors" title="Reset zoom">
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
              )}
            </div>

            {/* Similar components */}
            {section && group && type && (
              <SimilarComponents component={component} section={section} group={group} type={type} />
            )}
          </>
        ) : mode === 'split' ? (
          <div className="flex p-5 bg-slate-900 rounded-b-2xl gap-4" style={{ maxHeight: '70vh' }}>
            <div className="flex-1 overflow-y-auto rounded-lg">
              {isEditing && editedCode !== null
                ? <LivePreview code={editedCode} isDark={isDark} />
                : <IframePreview component={component} isDark={isDark} fixedHeight={400} />
              }
            </div>
            <div className="flex-1 overflow-y-auto">
              <CodeViewer
                component={component}
                isEditing={isEditing}
                onCodeChange={(val) => setEditedCode(val)}
                maxHeight="100%"
              />
            </div>
          </div>
        ) : (
          <div className="p-5 bg-slate-900 rounded-b-2xl">
            <CodeViewer
              component={component}
              isEditing={isEditing}
              onCodeChange={(val) => setEditedCode(val)}
            />
            {isEditing && editedCode !== null && (
              <div className="mt-4 rounded-lg overflow-hidden border border-indigo-500/30">
                <div className="bg-indigo-900/40 px-3 py-1.5 text-xs text-indigo-300 font-medium">Live preview</div>
                <LivePreview code={editedCode} isDark={isDark} />
              </div>
            )}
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
  const { onSelectType } = useContext(CatalogContext)
  const components = catalog[section]?.[group]?.[type] ?? []
  const [viewMode, setViewMode] = useState('list')
  const scrollToCardRef = useRef(null)

  useEffect(() => {
    if (scrollToCardRef.current && viewMode === 'list') {
      const el = document.getElementById(`card-${CSS.escape(scrollToCardRef.current)}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      scrollToCardRef.current = null
    }
  }, [viewMode])

  const goToSection = () => {
    const firstGroup = Object.keys(catalog[section] ?? {})[0]
    if (!firstGroup) return
    const firstType = Object.keys(catalog[section][firstGroup] ?? {})[0]
    if (firstType) onSelectType({ section, group: firstGroup, type: firstType })
  }

  const goToGroup = () => {
    const firstType = Object.keys(catalog[section]?.[group] ?? {})[0]
    if (firstType) onSelectType({ section, group, type: firstType })
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <nav className="flex items-center gap-1.5 text-sm text-gray-400 mb-2">
          <button onClick={goToSection} className="hover:text-sky-600 transition-colors">
            {SECTION_LABELS[section] ?? formatLabel(section)}
          </button>
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
          <button onClick={goToGroup} className="hover:text-sky-600 transition-colors">
            {formatLabel(group)}
          </button>
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
          <span className="text-gray-900 font-medium">{formatLabel(type)}</span>
        </nav>
        <h2 className="text-2xl font-bold text-gray-900 tracking-tight">{formatLabel(type)}</h2>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="bg-sky-50 text-sky-700 text-xs font-medium px-2 py-0.5 rounded-full">{components.length} variant{components.length !== 1 ? 's' : ''}</span>
          <span className="text-sm text-gray-400">Use Desktop/Tablet/Mobile to test responsive layouts</span>
          <div className="ml-auto flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5">
            <button
              onClick={() => setViewMode('list')}
              title="List view"
              className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${viewMode === 'list' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <LayoutList className="w-4 h-4" strokeWidth={2} />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              title="Grid view"
              className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <LayoutGrid className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
      {viewMode === 'list' ? (
        <div className="space-y-6">
          {components.map((component) => (
            <ComponentCard key={component.path} component={component} section={section} group={group} type={type} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {components.map((component) => (
            <div key={component.path} className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100">
              <div className="p-3 border-b border-gray-100 flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 truncate">{component.label}</span>
                <button
                  onClick={() => { scrollToCardRef.current = component.path; setViewMode('list') }}
                  className="text-xs text-sky-600 hover:text-sky-700 ml-2 shrink-0 font-medium"
                >
                  Open →
                </button>
              </div>
              <IframePreview component={component} isDark={false} fixedHeight={160} />
            </div>
          ))}
        </div>
      )}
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
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
                <span>{formatLabel(group)}</span>
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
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
            ? <><Check className="w-3.5 h-3.5" strokeWidth={2} />Copied!</>
            : <><FileCode2 className="w-3.5 h-3.5" strokeWidth={2} />Copy</>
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
  const { darkPreference, setDarkPreference } = useContext(CatalogContext)
  const [viewport, setViewport] = useState('desktop')
  const [isDark, setIsDark] = useState(darkPreference)

  if (!component) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 p-12 text-center">
        <div className="w-16 h-16 bg-sky-500/10 border border-sky-500/20 rounded-2xl flex items-center justify-center mb-6">
          <Braces className="w-8 h-8 text-sky-500" strokeWidth={1.5} />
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
  const vp = VIEWPORTS.find((v) => v.id === viewport)

  const toggleDark = () => {
    const next = !isDark
    setIsDark(next)
    setDarkPreference(next)
  }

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
            <div className="flex items-center gap-1">
              <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5">
                {VIEWPORTS.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setViewport(v.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${viewport === v.id ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700'}`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              <button
                onClick={toggleDark}
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${isDark ? 'bg-gray-900 text-yellow-300 hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}
              >
                {isDark
                  ? <Sun className="w-3.5 h-3.5" strokeWidth={2} />
                  : <Moon className="w-3.5 h-3.5" strokeWidth={2} />
                }
              </button>
              <a
                href={`/preview.html?c=${encodeURIComponent(iframeComponentId)}${isDark ? '&dark=1' : ''}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Open full-page preview"
                className="flex items-center justify-center w-7 h-7 rounded-md text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={2} />
              </a>
            </div>
          </div>
          <div className="flex justify-center py-4 px-6 bg-white">
            <div className="w-full overflow-hidden transition-[max-width] duration-300 ease-in-out" style={vp.width ? { maxWidth: vp.width } : {}}>
              <CatalystIframePreview componentId={iframeComponentId} label={component.label} isDark={isDark} />
            </div>
          </div>
        </div>
      )}
      <CatalystCodeViewer component={component} />
    </div>
  )
}

function CatalystIframePreview({ componentId, label, isDark = false }) {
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
  }, [iframeId, isDark])

  const src = `/preview.html?c=${encodeURIComponent(componentId)}&iid=${encodeURIComponent(iframeId)}${isDark ? '&dark=1' : ''}`
  return (
    <div className="bg-white">
      <iframe key={`${iframeId}-${isDark}`} src={src} title={label}
        style={{ width: '100%', height: iframeHeight, border: 'none', display: 'block', opacity: loading ? 0 : 1, transition: 'opacity 0.2s' }} />
    </div>
  )
}

// ── Keyboard shortcuts modal (Feature 6) ─────────────────────────────────────
function ShortcutsModal({ onClose }) {
  const shortcuts = [
    { keys: '⌘K', desc: 'Focus search' },
    { keys: 'C', desc: 'Copy component code' },
    { keys: '?', desc: 'Toggle shortcuts' },
    { keys: 'Esc', desc: 'Clear search / close modal' },
  ]
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl p-6 w-80" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
            <Keyboard className="w-4 h-4" strokeWidth={2} />
            Keyboard shortcuts
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>
        <table className="w-full text-sm">
          <tbody>
            {shortcuts.map(({ keys, desc }) => (
              <tr key={keys} className="border-b border-gray-100 last:border-0">
                <td className="py-2 pr-4">
                  <kbd className="bg-gray-100 text-gray-700 font-mono text-xs px-2 py-0.5 rounded">{keys}</kbd>
                </td>
                <td className="py-2 text-gray-600">{desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
  const [globalDark, setGlobalDark] = useState(false)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [toastMsg, setToastMsg] = useState(null)
  const toastTimerRef = useRef(null)
  // Nav history refs (Feature 2)
  const navHistoryRef = useRef([])
  const navIndexRef = useRef(-1)
  const [navCanBack, setNavCanBack] = useState(false)
  const [navCanForward, setNavCanForward] = useState(false)
  const searchInputRef = useRef(null)

  const { favorites, toggleFavorite } = useFavorites()
  const { recents, addRecent, removeRecent, clearRecents } = useRecents()
  const [darkPreference, setDarkPreference] = useDarkPreference()
  const { notes, setNote } = useNotes()
  const [collections, setCollections] = useCollections()

  // Deep-link URL sync (Feature 1) — update URL when navigation changes
  useEffect(() => {
    const params = new URLSearchParams()
    params.set('library', library)
    if (selectedType) {
      params.set('section', selectedType.section)
      params.set('group', selectedType.group)
      params.set('type', selectedType.type)
    }
    window.history.pushState({}, '', `?${params.toString()}`)
  }, [library, selectedType])

  // Restore from URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const lib = params.get('library')
    const section = params.get('section')
    const group = params.get('group')
    const type = params.get('type')
    if (lib === 'catalyst' || lib === 'tailwind-plus' || lib === 'tutorial') setLibrary(lib)
    if (section && group && type) handleSelectType({ section, group, type })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // popstate listener for browser back/forward
  useEffect(() => {
    const handler = () => {
      const params = new URLSearchParams(window.location.search)
      const lib = params.get('library')
      const section = params.get('section')
      const group = params.get('group')
      const type = params.get('type')
      if (lib === 'catalyst' || lib === 'tailwind-plus' || lib === 'tutorial') setLibrary(lib)
      if (section && group && type) setSelectedType({ section, group, type })
      else setSelectedType(null)
    }
    window.addEventListener('popstate', handler)
    return () => window.removeEventListener('popstate', handler)
  }, [])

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

  // Toast helper — must be declared before the keydown effect that uses it
  const showToast = useCallback((msg) => {
    setToastMsg(msg)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2000)
  }, [])

  const handleSearchChange = useCallback((query) => {
    setSearchQuery(query)
  }, [])

  const handleSelectType = useCallback((typeInfo) => {
    setSelectedType(typeInfo)
    setSearchQuery('')
    setSearchMode('names')
    addRecent({ ...typeInfo, label: formatLabel(typeInfo.type) })
    navHistoryRef.current = navHistoryRef.current.slice(0, navIndexRef.current + 1)
    navHistoryRef.current.push(typeInfo)
    navIndexRef.current = navHistoryRef.current.length - 1
    setNavCanBack(navIndexRef.current > 0)
    setNavCanForward(false)
  }, [addRecent])

  const handleLibraryChange = useCallback((lib) => {
    setLibrary(lib)
    setSelectedType(null)
    setSearchQuery('')
    setSelectedCatalyst(null)
    setSearchMode('names')
  }, [])

  // Nav back/forward (Feature 2)
  const handleNavBack = useCallback(() => {
    if (navIndexRef.current <= 0) return
    navIndexRef.current--
    setSelectedType(navHistoryRef.current[navIndexRef.current])
    setSearchQuery('')
    setSearchMode('names')
    setNavCanBack(navIndexRef.current > 0)
    setNavCanForward(navIndexRef.current < navHistoryRef.current.length - 1)
  }, [])

  const handleNavForward = useCallback(() => {
    if (navIndexRef.current >= navHistoryRef.current.length - 1) return
    navIndexRef.current++
    setSelectedType(navHistoryRef.current[navIndexRef.current])
    setSearchQuery('')
    setSearchMode('names')
    setNavCanBack(navIndexRef.current > 0)
    setNavCanForward(navIndexRef.current < navHistoryRef.current.length - 1)
  }, [])

  useEffect(() => {
    const handler = (e) => {
      const tag = document.activeElement?.tagName
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA'
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      }
      if (e.key === 'Escape') {
        if (showShortcuts) { setShowShortcuts(false); return }
        if (document.activeElement === searchInputRef.current) {
          handleSearchChange('')
          searchInputRef.current?.blur()
        }
      }
      if (!inInput && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '?') {
          e.preventDefault()
          setShowShortcuts((v) => !v)
        }
        if (e.key === 'c' && selectedType) {
          const { section, group, type } = selectedType
          const components = catalog[section]?.[group]?.[type] ?? []
          const first = components[0]
          if (first?.rawLoader) {
            first.rawLoader().then((raw) => {
              const code = raw.replace(/^['"]use client['"]\s*\n?/, '')
              navigator.clipboard.writeText(code)
              showToast('Code copied!')
            })
          }
        }
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectedType, showShortcuts, showToast, handleSearchChange])

  // Settings export/import (Feature 7)
  const handleExportSettings = useCallback(() => {
    const data = { favorites: [...favorites], collections, notes }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'catalog-settings.json'
    a.click()
    URL.revokeObjectURL(url)
  }, [favorites, collections, notes])

  const handleImportSettings = useCallback((e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result)
        if (Array.isArray(data.favorites)) {
          data.favorites.forEach((path) => { if (!favorites.has(path)) toggleFavorite(path) })
        }
        if (Array.isArray(data.collections)) {
          setCollections((prev) => {
            const existingIds = new Set(prev.map((c) => c.id))
            return [...prev, ...data.collections.filter((c) => !existingIds.has(c.id))]
          })
        }
        if (data.notes && typeof data.notes === 'object') {
          Object.entries(data.notes).forEach(([path, text]) => { if (!notes[path]) setNote(path, text) })
        }
        showToast('Settings imported!')
      } catch { showToast('Import failed') }
    }
    reader.readAsText(file)
    e.target.value = ''
  }, [favorites, toggleFavorite, collections, setCollections, notes, setNote, showToast])

  const renderMain = () => {
    if (library === 'tutorial') return <TutorialPanel />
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
      <div className="flex h-screen bg-gray-50 overflow-hidden" data-catalog-dark={globalDark ? 'true' : 'false'}>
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
          onExportSettings={handleExportSettings}
          onImportSettings={handleImportSettings}
        />
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top bar: back/forward + dark mode + shortcuts (Features 2, 9, 6) */}
          <div className="bg-white border-b border-gray-100 px-4 py-2 flex items-center gap-2 shrink-0">
            <button
              onClick={handleNavBack}
              disabled={!navCanBack}
              title="Go back"
              className="flex items-center justify-center w-7 h-7 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={2} />
            </button>
            <button
              onClick={handleNavForward}
              disabled={!navCanForward}
              title="Go forward"
              className="flex items-center justify-center w-7 h-7 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>
            <div className="flex-1" />
            <button
              onClick={() => setGlobalDark((v) => !v)}
              title={globalDark ? 'Switch to light UI' : 'Switch to dark UI'}
              className="flex items-center justify-center w-7 h-7 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            >
              {globalDark ? <Sun className="w-4 h-4" strokeWidth={2} /> : <Moon className="w-4 h-4" strokeWidth={2} />}
            </button>
            <button
              onClick={() => setShowShortcuts(true)}
              title="Keyboard shortcuts (?)"
              className="flex items-center justify-center w-7 h-7 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            >
              <Keyboard className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
          <main className="flex-1 overflow-auto flex flex-col bg-gray-50">
            {renderMain()}
          </main>
        </div>
      </div>
      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}
      {toastMsg && (
        <div className="fixed bottom-4 right-4 bg-gray-900 text-white text-xs px-3 py-2 rounded-lg shadow-lg z-50">
          {toastMsg}
        </div>
      )}
    </CatalogContext.Provider>
  )
}
