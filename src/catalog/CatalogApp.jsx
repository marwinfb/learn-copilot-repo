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
      <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--color-border-strong)', borderTopColor: 'var(--color-accent)' }} />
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
      <div className="px-4 flex items-center gap-0" style={{ background: 'var(--color-card)', borderBottom: '1px solid var(--color-border)' }}>
        <div className="flex items-center gap-0 flex-wrap -mb-px">
          {FRAMEWORKS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFramework(f.id)}
              className="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors"
              style={framework === f.id
                ? { color: 'var(--color-accent)', borderColor: 'var(--color-accent)' }
                : { color: 'var(--color-foreground-muted)', borderColor: 'transparent' }}
            >
              {f.label}
            </button>
          ))}
          {isEditing && framework === 'react' && (
            <span className="ml-2 px-2 py-0.5 text-[10px] font-semibold rounded-full" style={{ background: 'rgba(94,234,212,0.15)', color: 'var(--color-accent)' }}>Editing</span>
          )}
        </div>
        <div className="flex items-center gap-1 ml-auto shrink-0">
          {/* Classes button */}
          <div ref={classesRef} className="relative">
            <button
              onClick={() => setShowClasses((v) => !v)}
              title="Extract Tailwind classes"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors"
              style={{ color: 'var(--color-foreground-muted)' }}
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
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors"
              style={{ color: 'var(--color-foreground-muted)' }}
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
    <div className="px-4 py-3 border-t" style={{ background: 'var(--color-raised)', borderColor: 'var(--color-border)' }}>
      <p className="text-xs font-medium mb-2" style={{ color: 'var(--color-foreground-muted)' }}>You might also like</p>
      <div className="flex flex-wrap gap-1.5">
        {similar.map((s) => (
          <button
            key={s.path}
            onClick={() => handleChipClick(s)}
            className="px-3 py-1 text-xs rounded-full transition-colors"
            style={{ background: 'var(--color-card)', border: '1px solid var(--color-border-strong)', color: 'var(--color-foreground-muted)' }}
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
    <div className="absolute right-0 top-full mt-1 w-52 rounded-lg shadow-lg z-50 py-1" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border-strong)' }}>
      {collections.length === 0 && !showNew && (
        <p className="px-3 py-2 text-xs" style={{ color: 'var(--color-foreground-subtle)' }}>No collections yet</p>
      )}
      {collections.map((col) => (
        <button
          key={col.id}
          onClick={() => toggle(col.id)}
          className="w-full flex items-center gap-2 px-3 py-1.5 text-xs transition-colors"
          style={{ color: 'var(--color-foreground-body)' }}
        >
          <span className="w-3.5 h-3.5 border rounded flex items-center justify-center shrink-0"
            style={isIn(col) ? { background: 'var(--color-accent)', borderColor: 'var(--color-accent)' } : { borderColor: 'var(--color-border-control)' }}>
            {isIn(col) && <Check className="w-2.5 h-2.5" style={{ color: 'var(--color-accent-fg)' }} strokeWidth={3} />}
          </span>
          <span className="truncate flex-1 text-left">{col.name}</span>
          <span className="shrink-0" style={{ color: 'var(--color-foreground-subtle)' }}>{col.componentPaths.length}</span>
        </button>
      ))}
      {showNew ? (
        <div className="px-2 py-1.5 flex gap-1 border-t mt-1" style={{ borderColor: 'var(--color-border)' }}>
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') create(); if (e.key === 'Escape') setShowNew(false) }}
            placeholder="Collection name"
            className="flex-1 text-xs px-2 py-1 rounded focus:outline-none"
            style={{ background: 'var(--color-raised)', border: '1px solid var(--color-border-control)', color: 'var(--color-foreground)' }}
          />
          <button onClick={create} className="text-xs px-2 py-1 rounded transition-colors" style={{ background: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}>+</button>
        </div>
      ) : (
        <button
          onClick={() => setShowNew(true)}
          className="w-full flex items-center gap-2 px-3 py-1.5 text-xs transition-colors border-t mt-1"
          style={{ color: 'var(--color-accent)', borderColor: 'var(--color-border)' }}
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
    <div className="py-2 px-2" style={{ borderBottom: '1px solid var(--color-border)' }}>
      <div className="px-2 py-1 text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--color-foreground-subtle)' }}>📁 Collections</div>
      {collections.map((col) => {
        const isOpen = expanded.has(col.id)
        return (
          <div key={col.id} className="group/col">
            <div className="flex items-center rounded-md transition-colors">
              <button
                onClick={() => toggle(col.id)}
                className="flex items-center gap-2 px-2 py-1 flex-1 min-w-0 text-left"
              >
                <span className={`transition-transform ${isOpen ? 'rotate-90' : ''}`} style={{ color: 'var(--color-foreground-subtle)' }}>
                  <ChevronRight className="w-2.5 h-2.5" />
                </span>
                <span className="text-xs flex-1 truncate" style={{ color: 'var(--color-foreground-muted)' }}>{col.name}</span>
                <span className="text-xs font-mono shrink-0" style={{ color: 'var(--color-foreground-subtle)' }}>{col.componentPaths.length}</span>
              </button>
              <button
                onClick={() => deleteCollection(col.id)}
                title="Delete collection"
                className="opacity-0 group-hover/col:opacity-100 pr-2 transition-all shrink-0"
                style={{ color: 'var(--color-foreground-subtle)' }}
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
                    className="flex-1 text-left px-2 py-0.5 text-xs truncate transition-colors"
                    style={{ color: 'var(--color-foreground-muted)' }}
                  >
                    {info.component.label}
                  </button>
                  <button
                    onClick={() => remove(col.id, path)}
                    className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center transition-all shrink-0"
                    style={{ color: 'var(--color-foreground-subtle)' }}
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
        <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin mb-4" style={{ borderColor: 'var(--color-border-strong)', borderTopColor: 'var(--color-accent)' }} />
        <p className="text-sm" style={{ color: 'var(--color-foreground-muted)' }}>Searching code…</p>
      </div>
    )
  }

  if (!results.length) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 p-12 text-center">
        <div className="text-5xl mb-4">🔍</div>
        <h3 className="text-lg font-semibold mb-2" style={{ color: 'var(--color-foreground)' }}>No code matches for "{query}"</h3>
        <p className="text-sm" style={{ color: 'var(--color-foreground-muted)' }}>Try a different search term</p>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-foreground)' }}>
          Code matches for <span style={{ color: 'var(--color-accent)' }}>"{query}"</span>
        </h2>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: 'rgba(94,234,212,0.1)', color: 'var(--color-accent)' }}>{results.length} component{results.length !== 1 ? 's' : ''}</span>
        </div>
      </div>
      <div className="space-y-4">
        {results.slice(0, 60).map(({ section, group, type, component, matches }) => (
          <div key={component.path} className="rounded-lg overflow-hidden" style={{ border: '1px solid var(--color-border-strong)' }}>
            <button
              onClick={() => onSelectType({ section, group, type })}
              className="w-full flex items-center gap-2 px-4 py-2.5 border-b text-left transition-colors"
              style={{ background: 'var(--color-raised)', borderColor: 'var(--color-border)' }}
            >
              <span className="text-sm font-medium" style={{ color: 'var(--color-foreground)' }}>{component.label}</span>
              <span className="text-xs ml-auto shrink-0" style={{ color: 'var(--color-foreground-subtle)' }}>{formatLabel(type)}</span>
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
    <aside className="flex flex-col w-72 min-w-72 h-screen overflow-y-auto sticky top-0" style={{ background: 'var(--color-panel)', borderRight: '1px solid var(--color-border)' }}>
      {/* Header */}
      <div className="px-4 pt-5 pb-4" style={{ borderBottom: '1px solid var(--color-border)' }}>
        {/* Library switcher */}
        <div className="mb-4">
          <label className="block text-xs font-medium mb-1.5 uppercase tracking-wide" style={{ color: 'var(--color-foreground-subtle)' }}>Library</label>
          <div className="relative">
            <select
              value={library}
              onChange={(e) => onLibraryChange(e.target.value)}
              className="w-full appearance-none text-sm font-medium rounded-md pl-3 pr-8 py-1.5 focus:outline-none cursor-pointer"
              style={{ background: 'var(--color-raised)', color: 'var(--color-foreground)', border: '1px solid var(--color-border-control)' }}
            >
              <option value="tailwind-plus">Tailwind Plus Components</option>
              <option value="catalyst">Catalyst UI Kit</option>
              <option value="tutorial">Tailwind v4 Tutorial</option>
            </select>
            <ChevronsUpDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: 'var(--color-foreground-subtle)' }} strokeWidth={2} />
          </div>
        </div>

        {library === 'tailwind-plus' && (
          <>
            <div className="flex items-center gap-2 mb-3">
              <p className="text-xs" style={{ color: 'var(--color-foreground-muted)' }}>{stats.total} components</p>
            </div>

            {/* Search + mode toggle */}
            <div className="space-y-1.5">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-foreground-subtle)' }} strokeWidth={2} />
                <input
                  ref={searchRef}
                  data-search-input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchMode === 'code' ? 'Search code…' : 'Search  ⌘K'}
                  className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg focus:outline-none"
                  style={{ background: 'var(--color-raised)', color: 'var(--color-foreground)', border: '1px solid var(--color-border-control)', '--placeholder-color': 'var(--color-foreground-subtle)' }}
                />
                {searchQuery && (
                  <button
                    onClick={() => onSearchChange('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 transition-colors"
                    style={{ color: 'var(--color-foreground-subtle)' }}
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={2} />
                  </button>
                )}
              </div>
              {/* Search mode toggle */}
              <div className="flex items-center gap-0.5 rounded-md p-0.5" style={{ background: 'var(--color-raised)' }}>
                <button
                  onClick={() => onSearchModeChange('names')}
                  className="flex-1 py-0.5 text-[10px] font-medium rounded transition-colors"
                  style={searchMode === 'names' ? { background: 'var(--color-card)', color: 'var(--color-foreground)' } : { color: 'var(--color-foreground-subtle)' }}
                >
                  Search names
                </button>
                <button
                  onClick={() => onSearchModeChange('code')}
                  className="flex-1 py-0.5 text-[10px] font-medium rounded transition-colors"
                  style={searchMode === 'code' ? { background: 'var(--color-card)', color: 'var(--color-foreground)' } : { color: 'var(--color-foreground-subtle)' }}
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
            <div className="py-2 px-2" style={{ borderBottom: '1px solid var(--color-border)' }}>
              {favorites.size > 0 && (
                <div className="mb-1">
                  <div className="px-2 py-1 text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--color-foreground-subtle)' }}>★ Favorites</div>
                  {[...favorites].map((path) => {
                    const info = getComponentByPath(path)
                    if (!info) return null
                    return (
                      <button
                        key={path}
                        onClick={() => onSelectType({ section: info.section, group: info.group, type: info.type })}
                        className="w-full text-left flex items-center gap-2 px-2 py-1 rounded-md text-xs transition-colors"
                        style={{ color: 'var(--color-foreground-muted)' }}
                      >
                        <Star className="w-3 h-3 shrink-0 fill-current" style={{ color: '#eab308' }} />
                        <span className="truncate flex-1">{info.component.label}</span>
                        <span className="text-[10px] shrink-0" style={{ color: 'var(--color-foreground-subtle)' }}>{formatLabel(info.type)}</span>
                      </button>
                    )
                  })}
                  {/* Export ZIP button */}
                  <button
                    onClick={onExportZip}
                    className="w-full flex items-center gap-1.5 px-2 py-1 mt-0.5 text-xs rounded-md transition-colors"
                    style={{ color: 'var(--color-foreground-subtle)' }}
                  >
                    <Download className="w-3 h-3" strokeWidth={2} />
                    Export ZIP ({favorites.size})
                  </button>
                </div>
              )}
              {recents.length > 0 && (
                <div>
                  <div className="flex items-center px-2 py-1">
                    <span className="text-xs font-semibold uppercase tracking-widest flex-1" style={{ color: 'var(--color-foreground-subtle)' }}>🕒 Recent</span>
                    <button
                      onClick={onClearRecents}
                      title="Clear all recents"
                      className="text-xs transition-colors"
                      style={{ color: 'var(--color-foreground-subtle)' }}
                    >
                      Clear all
                    </button>
                  </div>
                  {recents.slice(0, 8).map((r, i) => (
                    <div key={i} className="group flex items-center rounded-md transition-colors">
                      <button
                        onClick={() => onSelectType({ section: r.section, group: r.group, type: r.type })}
                        className="flex-1 text-left flex items-center gap-2 px-2 py-1 text-xs"
                        style={{ color: 'var(--color-foreground-muted)' }}
                      >
                        <Clock3 className="w-3 h-3 shrink-0" style={{ color: 'var(--color-foreground-subtle)' }} strokeWidth={2} />
                        <span className="truncate">{r.label}</span>
                      </button>
                      <button
                        onClick={() => onRemoveRecent(r.section, r.group, r.type)}
                        title="Remove from recents"
                        className="opacity-0 group-hover:opacity-100 pr-2 transition-opacity"
                        style={{ color: 'var(--color-foreground-subtle)' }}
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
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left transition-colors group"
                >
                  <span className={`transition-all ${isExpanded ? 'rotate-90' : ''}`} style={{ color: 'var(--color-foreground-subtle)' }}>
                    <ChevronRight className="w-3 h-3" />
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-widest flex-1" style={{ color: 'var(--color-foreground-muted)' }}>{SECTION_LABELS[section] ?? formatLabel(section)}</span>
                  <span className="text-xs font-mono" style={{ color: 'var(--color-foreground-subtle)' }}>{stats.bySection[section]}</span>
                </button>

                {isExpanded && Object.entries(groups).map(([group, types]) => {
                  const groupKey = `${section}.${group}`
                  const isGroupExpanded = expandedGroups.has(groupKey)
                  const groupCount = Object.values(types).reduce((s, c) => s + c.length, 0)

                  return (
                    <div key={group} className="ml-4">
                      <button
                        onClick={() => toggleGroup(groupKey)}
                        className="w-full flex items-center gap-2 px-2 py-1 rounded-md text-left transition-colors group"
                      >
                        <span className={`transition-all ${isGroupExpanded ? 'rotate-90' : ''}`} style={{ color: 'var(--color-foreground-subtle)' }}>
                          <ChevronRight className="w-3 h-3" />
                        </span>
                        <span className="text-xs font-medium flex-1" style={{ color: 'var(--color-foreground-muted)' }}>{formatLabel(group)}</span>
                        <span className="text-xs font-mono" style={{ color: 'var(--color-foreground-subtle)' }}>{groupCount}</span>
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
                            className="w-full flex items-center justify-between gap-2 py-1 ml-3 text-left transition-colors border-l-2 pl-3 pr-3"
                            style={isSelected
                              ? { color: 'var(--color-accent)', fontWeight: '500', borderColor: 'var(--color-accent)' }
                              : { color: 'var(--color-foreground-muted)', borderColor: 'transparent' }}
                          >
                            <span className="text-xs truncate">{formatLabel(type)}</span>
                            <span className="text-xs font-mono shrink-0" style={{ color: 'var(--color-foreground-subtle)' }}>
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
          <p className="px-2 pb-2 text-xs" style={{ color: 'var(--color-foreground-subtle)' }}>{catalystComponents.length} components</p>
          {catalystComponents.map((c) => (
            <button
              key={c.name}
              onClick={() => onSelectCatalyst(c)}
              className="w-full text-left flex items-center gap-2 py-1.5 transition-colors text-xs mb-0.5 border-l-2 pl-3 pr-3"
              style={selectedCatalyst?.name === c.name
                ? { color: 'var(--color-accent)', fontWeight: '500', borderColor: 'var(--color-accent)' }
                : { color: 'var(--color-foreground-muted)', borderColor: 'transparent' }}
            >
              <Code2 className="w-3 h-3 shrink-0 opacity-50" strokeWidth={2} />
              {c.label}
            </button>
          ))}
        </nav>
      )}
      {/* Settings backup — Tailwind Plus only (Feature 7) */}
      {library === 'tailwind-plus' && (
        <div className="p-3 flex gap-2 shrink-0" style={{ borderTop: '1px solid var(--color-border)' }}>
          <button
            onClick={onExportSettings}
            title="Export settings to JSON"
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs rounded-md transition-colors"
            style={{ color: 'var(--color-foreground-muted)' }}
          >
            <Download className="w-3 h-3" strokeWidth={2} />
            Export
          </button>
          <label
            title="Import settings from JSON"
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs rounded-md transition-colors cursor-pointer"
            style={{ color: 'var(--color-foreground-muted)' }}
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

  return (
    <div className="flex flex-col items-center justify-center flex-1 p-12 text-center">
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6" style={{ background: 'rgba(94,234,212,0.1)', border: '1px solid rgba(94,234,212,0.2)' }}>
        <LayoutGrid className="w-8 h-8" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} />
      </div>
      <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--color-foreground)' }}>Tailwind Plus Components</h2>
      <p className="mb-8 max-w-md" style={{ color: 'var(--color-foreground-muted)' }}>
        Browse <strong style={{ color: 'var(--color-foreground-body)' }}>{stats.total} professionally designed</strong> React components.
        Select a category from the sidebar to get started.
      </p>
      <div className="grid grid-cols-3 gap-4 w-full max-w-lg">
        {Object.entries(stats.bySection).map(([section, count]) => (
          <div
            key={section}
            className="rounded-2xl p-6 flex flex-col items-center"
            style={{ background: 'var(--color-card)', border: '1px solid var(--color-border-strong)' }}
          >
            <span className="text-3xl font-bold" style={{ color: 'var(--color-accent)' }}>{count}</span>
            <span className="text-xs font-medium mt-1 text-center" style={{ color: 'var(--color-foreground-muted)' }}>{SECTION_LABELS[section] ?? formatLabel(section)}</span>
          </div>
        ))}
      </div>
      <p className="mt-8 text-sm" style={{ color: 'var(--color-foreground-subtle)' }}>💡 Use the sidebar search to find components by name or category</p>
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
    <div ref={ref} id={`card-${CSS.escape(component.path)}`} className="rounded-2xl transition-shadow duration-200 overflow-hidden" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-card)' }}>
      {/* Card header */}
      <div className="flex items-center gap-1.5 px-4 py-3 flex-wrap" style={{ background: 'var(--color-raised)', borderBottom: '1px solid var(--color-border)' }}>
        <div className="flex items-center gap-2 mr-auto min-w-0">
          <span className="text-sm font-semibold truncate" style={{ color: 'var(--color-foreground)' }}>{component.label}</span>
          {lineCount !== null && <span className="text-xs font-mono shrink-0" style={{ color: 'var(--color-foreground-subtle)' }}>{lineCount} lines</span>}
          {classCount !== null && <span className="text-xs font-mono shrink-0" style={{ color: 'var(--color-foreground-subtle)' }}>{classCount} classes</span>}
        </div>

        {mode === 'preview' && (
          <>
            {/* Viewport */}
            <div className="flex items-center gap-0.5 rounded-lg p-0.5" style={{ background: 'var(--color-bg)' }}>
              {VIEWPORTS.map((v) => (
                <button key={v.id} onClick={() => setViewport(v.id)}
                  className="px-2.5 py-1 text-xs font-medium rounded-md transition-colors"
                  style={viewport === v.id ? { background: 'var(--color-accent)', color: 'var(--color-accent-fg)' } : { color: 'var(--color-foreground-muted)' }}>
                  {v.label}
                </button>
              ))}
            </div>

            {/* Scroll lock */}
            <button
              onClick={() => setScrollLock((v) => !v)}
              title={scrollLock ? 'Auto-height mode' : 'Fixed-height scroll mode'}
              className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
              style={scrollLock ? { background: 'var(--color-raised)', color: 'var(--color-foreground)' } : { color: 'var(--color-foreground-muted)' }}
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
            <label title="Preview background color" className="relative flex items-center justify-center w-7 h-7 rounded-md cursor-pointer transition-colors" style={{ color: 'var(--color-foreground-muted)' }}>
              <div className="w-4 h-4 rounded border border-white/20" style={{ backgroundColor: bgColor }} />
              <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)}
                className="absolute inset-0 opacity-0 w-full h-full cursor-pointer rounded-lg" />
            </label>

            {/* Dark mode toggle */}
            <button onClick={handleDarkToggle}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
              style={isDark ? { background: 'var(--color-raised)', color: '#fde047' } : { color: 'var(--color-foreground-muted)' }}>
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
          className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
          style={hasNote ? { color: '#f59e0b', background: 'rgba(245,158,11,0.15)' } : { color: 'var(--color-foreground-muted)' }}>
          <Pencil className={`w-3.5 h-3.5 ${hasNote ? 'fill-current' : ''}`} strokeWidth={2} />
        </button>

        {/* Add to collection */}
        <div ref={collRef} className="relative">
          <button
            onClick={() => setShowCollections((v) => !v)}
            title="Add to collection"
            className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
            style={{ color: 'var(--color-foreground-muted)' }}
          >
            <FolderPlus className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
          {showCollections && <CollectionDropdown component={component} onClose={() => setShowCollections(false)} />}
        </div>

        {/* Favorite */}
        <button onClick={() => toggleFavorite(component.path)}
          title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
          style={isFavorite ? { color: '#eab308', background: 'rgba(234,179,8,0.15)' } : { color: 'var(--color-foreground-muted)' }}>
          <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} strokeWidth={2} />
        </button>

        {/* Open full page */}
        <a href={`/preview.html?c=${encodeURIComponent(componentId)}${isDark ? '&dark=1' : ''}`}
          target="_blank" rel="noopener noreferrer" title="Open full-page preview"
          className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
          style={{ color: 'var(--color-foreground-muted)' }}>
          <ExternalLink className="w-3.5 h-3.5" strokeWidth={2} />
        </a>

        {/* Preview / Code / Split toggle (Feature 4) */}
        <div className="flex items-center gap-0.5 rounded-lg p-0.5" style={{ background: 'var(--color-bg)' }}>
          <button onClick={() => setMode('preview')}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors"
            style={mode === 'preview' ? { background: 'var(--color-accent)', color: 'var(--color-accent-fg)' } : { color: 'var(--color-foreground-muted)' }}>
            <Eye className="w-3 h-3" strokeWidth={2} />
            Preview
          </button>
          <button onClick={() => setMode('code')}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors"
            style={mode === 'code' ? { background: 'var(--color-accent)', color: 'var(--color-accent-fg)' } : { color: 'var(--color-foreground-muted)' }}>
            <Code2 className="w-3 h-3" strokeWidth={2} />
            Code
          </button>
          <button onClick={() => setMode('split')}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors"
            style={mode === 'split' ? { background: 'var(--color-accent)', color: 'var(--color-accent-fg)' } : { color: 'var(--color-foreground-muted)' }}>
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
          className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors"
          style={isEditing
            ? { background: 'var(--color-accent)', color: 'var(--color-accent-fg)' }
            : { color: 'var(--color-foreground-muted)', border: '1px solid var(--color-border-control)' }}
        >
          <Pencil className="w-3 h-3" strokeWidth={2} />
          {isEditing ? 'Editing' : 'Edit'}
        </button>
      </div>

      {/* Note panel */}
      {showNote && (
        <div className="border-b px-4 py-3" style={{ borderColor: 'var(--color-border)', background: 'rgba(245,158,11,0.05)' }}>
          <textarea
            value={notes[component.path] ?? ''}
            onChange={(e) => setNote(component.path, e.target.value)}
            placeholder="Add a note about this component…"
            rows={3}
            className="w-full text-sm rounded-lg p-2.5 focus:outline-none resize-none"
            style={{ color: 'var(--color-foreground-body)', background: 'var(--color-card)', border: '1px solid rgba(245,158,11,0.3)' }}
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
            <div className="flex items-center gap-3 px-4 py-2 border-t" style={{ background: 'var(--color-raised)', borderColor: 'var(--color-border)' }}>
              <span className="text-xs shrink-0" style={{ color: 'var(--color-foreground-subtle)' }}>Zoom</span>
              <input
                type="range" min={50} max={150} value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1 h-1 cursor-pointer"
                style={{ accentColor: 'var(--color-accent)' }}
              />
              <span className="text-xs font-mono w-9 text-right shrink-0" style={{ color: 'var(--color-foreground-muted)' }}>{zoom}%</span>
              {zoom !== 100 && (
                <button onClick={() => setZoom(100)} className="text-xs transition-colors" title="Reset zoom" style={{ color: 'var(--color-foreground-subtle)' }}>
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
        <div className="h-48 flex items-center justify-center" style={{ background: 'var(--color-card)' }}>
          <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-border-strong)', borderTopColor: 'var(--color-accent)' }} />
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
        <nav className="flex items-center gap-1.5 text-sm mb-2" style={{ color: 'var(--color-foreground-muted)' }}>
          <button onClick={goToSection} className="transition-colors hover:opacity-80" style={{ color: 'var(--color-foreground-muted)' }}>
            {SECTION_LABELS[section] ?? formatLabel(section)}
          </button>
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
          <button onClick={goToGroup} className="transition-colors hover:opacity-80" style={{ color: 'var(--color-foreground-muted)' }}>
            {formatLabel(group)}
          </button>
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
          <span className="font-medium" style={{ color: 'var(--color-foreground)' }}>{formatLabel(type)}</span>
        </nav>
        <h2 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-foreground)' }}>{formatLabel(type)}</h2>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: 'rgba(94,234,212,0.1)', color: 'var(--color-accent)' }}>{components.length} variant{components.length !== 1 ? 's' : ''}</span>
          <span className="text-sm" style={{ color: 'var(--color-foreground-muted)' }}>Use Desktop/Tablet/Mobile to test responsive layouts</span>
          <div className="ml-auto flex items-center gap-0.5 rounded-lg p-0.5" style={{ background: 'var(--color-raised)' }}>
            <button
              onClick={() => setViewMode('list')}
              title="List view"
              className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
              style={viewMode === 'list' ? { background: 'var(--color-card)', color: 'var(--color-foreground)' } : { color: 'var(--color-foreground-muted)' }}
            >
              <LayoutList className="w-4 h-4" strokeWidth={2} />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              title="Grid view"
              className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
              style={viewMode === 'grid' ? { background: 'var(--color-card)', color: 'var(--color-foreground)' } : { color: 'var(--color-foreground-muted)' }}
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
            <div key={component.path} className="rounded-xl overflow-hidden" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border-strong)' }}>
              <div className="p-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--color-border)' }}>
                <span className="text-sm font-medium truncate" style={{ color: 'var(--color-foreground)' }}>{component.label}</span>
                <button
                  onClick={() => { scrollToCardRef.current = component.path; setViewMode('list') }}
                  className="text-xs ml-2 shrink-0 font-medium transition-colors"
                  style={{ color: 'var(--color-accent)' }}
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
        <h3 className="text-lg font-semibold mb-2" style={{ color: 'var(--color-foreground)' }}>No results for "{query}"</h3>
        <p className="text-sm" style={{ color: 'var(--color-foreground-muted)' }}>Try a different search term like "button", "hero", or "navbar"</p>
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
        <h2 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-foreground)' }}>
          Results for <span style={{ color: 'var(--color-accent)' }}>"{query}"</span>
        </h2>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: 'rgba(94,234,212,0.1)', color: 'var(--color-accent)' }}>{results.length} component{results.length !== 1 ? 's' : ''}</span>
        </div>
      </div>
      <div className="space-y-8">
        {Object.entries(grouped).map(([key, { section, group, type, components }]) => (
          <div key={key}>
            <div className="flex items-start justify-between gap-4 mb-4">
              <button
                onClick={() => onSelectType({ section, group, type })}
                className="flex items-center gap-2 text-sm font-semibold transition-colors"
                style={{ color: 'var(--color-foreground)' }}
              >
                <span>{SECTION_LABELS[section] ?? formatLabel(section)}</span>
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
                <span>{formatLabel(group)}</span>
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
                <span style={{ color: 'var(--color-accent)' }}>{formatLabel(type)}</span>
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
      <div className="px-4 flex items-center gap-0" style={{ background: 'var(--color-card)', borderBottom: '1px solid var(--color-border)' }}>
        <div className="flex items-center gap-0 -mb-px">
          {CATALYST_TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors"
              style={tab === t.id
                ? { color: 'var(--color-accent)', borderColor: 'var(--color-accent)' }
                : { color: 'var(--color-foreground-muted)', borderColor: 'transparent' }}>
              {t.label}
            </button>
          ))}
        </div>
        <button onClick={handleCopy} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ml-auto transition-colors" style={{ color: 'var(--color-foreground-muted)' }}>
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
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6" style={{ background: 'rgba(94,234,212,0.1)', border: '1px solid rgba(94,234,212,0.2)' }}>
          <Braces className="w-8 h-8" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} />
        </div>
        <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--color-foreground)' }}>Catalyst UI Kit</h2>
        <p className="mb-6 max-w-md" style={{ color: 'var(--color-foreground-muted)' }}>
          A collection of <strong style={{ color: 'var(--color-foreground-body)' }}>{catalystComponents.length} production-ready</strong> React components.
          Select one from the sidebar to view it.
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-w-lg">
          {catalystComponents.map((c) => (
            <div key={c.name} className="px-2 py-1.5 rounded-lg text-xs font-medium text-center" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border-strong)', color: 'var(--color-foreground-body)' }}>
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
        <span className="text-xs uppercase tracking-wide font-semibold" style={{ color: 'var(--color-foreground-subtle)' }}>Catalyst UI Kit</span>
        <h2 className="text-xl font-bold mt-1" style={{ color: 'var(--color-foreground)' }}>{component.label}</h2>
        <p className="text-sm mt-0.5 font-mono" style={{ color: 'var(--color-foreground-muted)' }}>{component.name}.jsx / .tsx</p>
      </div>
      {component.demoLoader && (
        <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border-strong)' }}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{ background: 'var(--color-raised)', borderColor: 'var(--color-border)' }}>
            <span className="text-sm font-semibold" style={{ color: 'var(--color-foreground)' }}>Preview</span>
            <div className="flex items-center gap-1">
              <div className="flex items-center gap-0.5 rounded-lg p-0.5" style={{ background: 'var(--color-bg)' }}>
                {VIEWPORTS.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setViewport(v.id)}
                    className="px-2.5 py-1 text-xs font-medium rounded-md transition-colors"
                    style={viewport === v.id ? { background: 'var(--color-accent)', color: 'var(--color-accent-fg)' } : { color: 'var(--color-foreground-muted)' }}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              <button
                onClick={toggleDark}
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
                style={isDark ? { background: 'var(--color-raised)', color: '#fde047' } : { color: 'var(--color-foreground-muted)' }}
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
                className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
                style={{ color: 'var(--color-foreground-muted)' }}
              >
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={2} />
              </a>
            </div>
          </div>
          <div className="flex justify-center py-4 px-6" style={{ background: 'var(--color-card)' }}>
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
    <div style={{ background: 'var(--color-card)' }}>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="rounded-2xl shadow-xl p-6 w-80" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border-strong)' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: 'var(--color-foreground)' }}>
            <Keyboard className="w-4 h-4" strokeWidth={2} />
            Keyboard shortcuts
          </h2>
          <button onClick={onClose} className="transition-colors" style={{ color: 'var(--color-foreground-muted)' }}>
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>
        <table className="w-full text-sm">
          <tbody>
            {shortcuts.map(({ keys, desc }) => (
              <tr key={keys} className="border-b last:border-0" style={{ borderColor: 'var(--color-border)' }}>
                <td className="py-2 pr-4">
                  <kbd className="font-mono text-xs px-2 py-0.5 rounded" style={{ background: 'var(--color-raised)', color: 'var(--color-foreground-body)' }}>{keys}</kbd>
                </td>
                <td className="py-2" style={{ color: 'var(--color-foreground-muted)' }}>{desc}</td>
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
      <div className="flex h-screen overflow-hidden" style={{ background: 'var(--color-bg)' }} data-catalog-dark={globalDark ? 'true' : 'false'}>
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
          <div className="px-4 py-2 flex items-center gap-2 shrink-0" style={{ background: 'var(--color-panel)', borderBottom: '1px solid var(--color-border)' }}>
            <button
              onClick={handleNavBack}
              disabled={!navCanBack}
              title="Go back"
              className="flex items-center justify-center w-7 h-7 rounded-md disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              style={{ color: 'var(--color-foreground-muted)' }}
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={2} />
            </button>
            <button
              onClick={handleNavForward}
              disabled={!navCanForward}
              title="Go forward"
              className="flex items-center justify-center w-7 h-7 rounded-md disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              style={{ color: 'var(--color-foreground-muted)' }}
            >
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>
            <div className="flex-1" />
            <button
              onClick={() => setGlobalDark((v) => !v)}
              title={globalDark ? 'Switch to light UI' : 'Switch to dark UI'}
              className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
              style={{ color: 'var(--color-foreground-muted)' }}
            >
              {globalDark ? <Sun className="w-4 h-4" strokeWidth={2} /> : <Moon className="w-4 h-4" strokeWidth={2} />}
            </button>
            <button
              onClick={() => setShowShortcuts(true)}
              title="Keyboard shortcuts (?)"
              className="flex items-center justify-center w-7 h-7 rounded-md transition-colors"
              style={{ color: 'var(--color-foreground-muted)' }}
            >
              <Keyboard className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
          <main className="flex-1 overflow-auto flex flex-col" style={{ background: 'var(--color-bg)' }}>
            {renderMain()}
          </main>
        </div>
      </div>
      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}
      {toastMsg && (
        <div className="fixed bottom-4 right-4 text-xs px-3 py-2 rounded-lg shadow-lg z-50" style={{ background: 'var(--color-card)', color: 'var(--color-foreground)', border: '1px solid var(--color-border-strong)' }}>
          {toastMsg}
        </div>
      )}
    </CatalogContext.Provider>
  )
}
