import React, { useState, useCallback, useEffect, useMemo, useRef, createContext, useContext } from 'react'
import { catalog, getCatalogStats, searchCatalog, formatLabel, getComponentByPath } from './registry'
import { catalystComponents, formatCatalystLabel } from './catalystRegistry'
import { useFavorites, useRecents, useDarkPreference } from './useLocalStorage'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { html } from '@codemirror/lang-html'
import { oneDark } from '@codemirror/theme-one-dark'
import { foldGutter } from '@codemirror/language'

// ── Global preferences context ────────────────────────────────────────────────
const CatalogContext = createContext({
  favorites: new Set(),
  toggleFavorite: () => {},
  darkPreference: false,
  setDarkPreference: () => {},
})

const FRAMEWORKS = [
  { id: 'react', label: 'React', ext: 'jsx' },
  { id: 'html',  label: 'HTML',  ext: 'html' },
  { id: 'vue',   label: 'Vue',   ext: 'vue' },
]

function getLang(frameworkId) {
  if (frameworkId === 'react') return javascript({ jsx: true })
  return html()
}

const codeFoldGutter = foldGutter({
  openText: '−',   // shown when block is expanded (click to collapse)
  closedText: '+', // shown when block is collapsed (click to expand)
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
      <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

// ── Iframe-based component preview (correct responsive breakpoints) ───────────
function IframePreview({ component, isDark = false }) {
  const [iframeHeight, setIframeHeight] = useState(400)
  const [loading, setLoading] = useState(true)

  const componentId = useMemo(
    () => component.path.replace('../components/', '').replace('.jsx', ''),
    [component.path],
  )

  const iframeId = useMemo(
    () => `${componentId}-${Math.random().toString(36).slice(2)}`,
    [componentId],
  )

  // Reset and re-listen whenever the component or dark mode changes
  useEffect(() => {
    setLoading(true)
    setIframeHeight(400)
    const handler = (e) => {
      if (e.data?.type === 'tw-catalog-height' && e.data.iframeId === iframeId) {
        setIframeHeight(Math.max(e.data.height, 200))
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

// ── Code viewer ───────────────────────────────────────────────────────────────
function CodeViewer({ component }) {
  const [framework, setFramework] = useState('react')
  const [code, setCode] = useState(null)
  const [copied, setCopied] = useState(false)

  const extensions = useMemo(() => [getLang(framework), codeFoldGutter], [framework])

  useEffect(() => {
    setCode(null)
    const loader =
      framework === 'react' ? component.rawLoader
      : framework === 'html' ? component.htmlRawLoader
      : component.vueRawLoader

    if (!loader) { setCode('// Not available for this component'); return }
    loader().then((raw) => {
      setCode(framework === 'react' ? raw.replace(/^['"]use client['"]\s*\n?/, '') : raw)
    })
  }, [component.path, framework])

  const handleCopy = () => {
    if (!code) return
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="rounded-lg overflow-hidden text-sm">
      {/* Framework tabs + copy */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#1e2127] border-b border-white/5">
        <div className="flex gap-1">
          {FRAMEWORKS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFramework(f.id)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                framework === f.id
                  ? 'bg-white/10 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-white/5 rounded-md transition-colors"
        >
          {copied ? (
            <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>Copied!</>
          ) : (
            <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" /></svg>Copy</>
          )}
        </button>
      </div>

      {/* Editor */}
      {!code ? (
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
          basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: false }}
        />
      )}
    </div>
  )
}

// ── Sidebar navigation ────────────────────────────────────────────────────────
function Sidebar({ library, onLibraryChange, selectedType, onSelectType, searchQuery, onSearchChange, selectedCatalyst, onSelectCatalyst, searchRef, recents }) {
  const { favorites } = useContext(CatalogContext)
  const [expandedSections, setExpandedSections] = useState(() => new Set(['marketing']))
  const [expandedGroups, setExpandedGroups] = useState(() => new Set())

  const stats = getCatalogStats()

  const toggleSection = (section) => {
    setExpandedSections((prev) => {
      const next = new Set(prev)
      if (next.has(section)) next.delete(section)
      else next.add(section)
      return next
    })
  }

  const toggleGroup = (key) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  // Auto-expand to show selected type
  useEffect(() => {
    if (!selectedType) return
    const { section, group } = selectedType
    setExpandedSections((prev) => new Set([...prev, section]))
    setExpandedGroups((prev) => new Set([...prev, `${section}.${group}`]))
  }, [selectedType?.section, selectedType?.group])

  // Count per type for display
  function countFor(section, group, type) {
    return catalog[section]?.[group]?.[type]?.length ?? 0
  }

  return (
    <aside className="flex flex-col w-72 min-w-72 bg-slate-900 h-screen overflow-y-auto sticky top-0 border-r border-slate-800">
      {/* Header */}
      <div className="px-4 pt-5 pb-4 border-b border-slate-800">
        {/* Library switcher dropdown */}
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 mb-1.5 uppercase tracking-wide">Library</label>
          <div className="relative">
            <select
              value={library}
              onChange={(e) => onLibraryChange(e.target.value)}
              className="w-full appearance-none bg-slate-800 text-slate-200 text-sm font-medium border border-slate-700 rounded-md pl-3 pr-8 py-1.5 focus:outline-none focus:border-indigo-500 cursor-pointer"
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
              <div className="w-7 h-7 bg-indigo-500 rounded-md flex items-center justify-center shrink-0">
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                </svg>
              </div>
              <p className="text-xs text-slate-500">{stats.total} components</p>
            </div>
            {/* Search */}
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
                placeholder="Search  ⌘K"
                className="w-full pl-8 pr-3 py-1.5 text-sm bg-slate-800 text-slate-200 placeholder-slate-500 rounded-md border border-slate-700 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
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
          </>
        )}
      </div>

      {/* Favorites & Recents — Tailwind Plus only */}
      {library === 'tailwind-plus' && (favorites.size > 0 || recents.length > 0) && (
        <div className="border-b border-slate-800 py-2 px-2">
          {/* Favorites */}
          {favorites.size > 0 && (
            <div className="mb-1">
              <div className="px-2 py-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">★ Favorites</div>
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
            </div>
          )}

          {/* Recents */}
          {recents.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">🕒 Recent</div>
              {recents.slice(0, 8).map((r, i) => (
                <button
                  key={i}
                  onClick={() => onSelectType({ section: r.section, group: r.group, type: r.type })}
                  className="w-full text-left flex items-center gap-2 px-2 py-1 rounded-md text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
                >
                  <svg className="w-3 h-3 text-slate-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="truncate">{r.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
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
                <span className={`text-slate-400 group-hover:text-slate-300 transition-colors ${isExpanded ? 'rotate-90' : ''} transition-transform`}>
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                  </svg>
                </span>
                <span className="text-slate-400">{SECTION_ICONS[section]}</span>
                <span className="text-sm font-medium text-slate-200 flex-1">
                  {SECTION_LABELS[section] ?? formatLabel(section)}
                </span>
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
                      <span className={`text-slate-600 group-hover:text-slate-500 ${isGroupExpanded ? 'rotate-90' : ''} transition-transform`}>
                        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                        </svg>
                      </span>
                      <span className="text-xs font-medium text-slate-400 flex-1">
                        {formatLabel(group)}
                      </span>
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
                          className={`w-full flex items-center justify-between gap-2 px-3 py-1 ml-3 rounded-md text-left transition-colors ${
                            isSelected
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                          }`}
                        >
                          <span className="text-xs truncate">{formatLabel(type)}</span>
                          <span className={`text-xs font-mono shrink-0 ${isSelected ? 'text-indigo-200' : 'text-slate-600'}`}>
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
              className={`w-full text-left flex items-center gap-2 px-3 py-1.5 rounded-md transition-colors text-xs mb-0.5 ${
                selectedCatalyst?.name === c.name
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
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
    'application-ui': 'bg-violet-500/10 border-violet-500/20 text-violet-400',
    ecommerce: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
    marketing: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
  }

  return (
    <div className="flex flex-col items-center justify-center flex-1 p-12 text-center">
      <div className="w-16 h-16 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl flex items-center justify-center mb-6">
        <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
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
            className={`flex flex-col items-center p-5 rounded-xl border ${sectionColors[section] ?? 'bg-gray-50 border-gray-200 text-gray-500'}`}
          >
            <span className="text-3xl font-bold">{count}</span>
            <span className="text-xs font-medium mt-1 text-center">
              {SECTION_LABELS[section] ?? formatLabel(section)}
            </span>
          </div>
        ))}
      </div>

      <p className="mt-8 text-sm text-gray-400">
        💡 Use the sidebar search to find components by name or category
      </p>
    </div>
  )
}

// ── Single component card: inline preview + code toggle ───────────────────────
function ComponentCard({ component }) {
  const { favorites, toggleFavorite, darkPreference, setDarkPreference } = useContext(CatalogContext)
  const [mode, setMode] = useState('preview')
  const [viewport, setViewport] = useState('desktop')
  const [isDark, setIsDark] = useState(darkPreference)
  const [inView, setInView] = useState(false)
  const ref = useRef(null)

  const vp = VIEWPORTS.find((v) => v.id === viewport)
  const isFavorite = favorites.has(component.path)
  const componentId = component.path.replace('../components/', '').replace('.jsx', '')

  const handleDarkToggle = () => {
    const next = !isDark
    setIsDark(next)
    setDarkPreference(next) // persist as new default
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

  return (
    <div ref={ref} className="rounded-xl border border-gray-200 overflow-hidden bg-white">
      {/* Card header */}
      <div className="flex items-center gap-2 px-4 py-2.5 bg-gray-50 border-b border-gray-100">
        <span className="text-sm font-medium text-gray-800 mr-auto truncate">{component.label}</span>

        {mode === 'preview' && (
          <>
            {/* Viewport buttons */}
            <div className="flex items-center gap-0.5 bg-gray-200/60 rounded-lg p-0.5">
              {VIEWPORTS.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setViewport(v.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    viewport === v.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>

            {/* Dark mode toggle */}
            <button
              onClick={handleDarkToggle}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`flex items-center justify-center w-7 h-7 rounded-lg transition-colors ${
                isDark ? 'bg-slate-700 text-yellow-300 hover:bg-slate-600' : 'bg-gray-200/60 text-gray-500 hover:bg-gray-200 hover:text-gray-700'
              }`}
            >
              {isDark ? (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
                </svg>
              )}
            </button>
          </>
        )}

        {/* Favorite button */}
        <button
          onClick={() => toggleFavorite(component.path)}
          title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          className={`flex items-center justify-center w-7 h-7 rounded-lg transition-colors ${
            isFavorite ? 'text-yellow-500 bg-yellow-50 hover:bg-yellow-100' : 'text-gray-400 bg-gray-200/60 hover:text-yellow-500 hover:bg-yellow-50'
          }`}
        >
          <svg className="w-3.5 h-3.5" fill={isFavorite ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
          </svg>
        </button>

        {/* Open full-page preview */}
        <a
          href={`/preview.html?c=${encodeURIComponent(componentId)}${isDark ? '&dark=1' : ''}`}
          target="_blank"
          rel="noopener noreferrer"
          title="Open full-page preview"
          className="flex items-center justify-center w-7 h-7 rounded-lg bg-gray-200/60 text-gray-500 hover:bg-gray-200 hover:text-gray-700 transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
          </svg>
        </a>

        {/* Preview / Code toggle */}
        <div className="flex items-center gap-0.5 bg-gray-200/60 rounded-lg p-0.5">
          <button
            onClick={() => setMode('preview')}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
              mode === 'preview' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Preview
          </button>
          <button
            onClick={() => setMode('code')}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
              mode === 'code' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
            </svg>
            Code
          </button>
        </div>
      </div>

      {/* Content */}
      {inView ? (
        mode === 'preview' ? (
          <div className={`flex justify-center py-4 transition-colors ${isDark ? 'bg-slate-800' : 'bg-white'}`}>
            <div
              className="w-full overflow-hidden rounded-lg shadow-sm transition-[max-width] duration-300 ease-in-out"
              style={vp.width ? { maxWidth: vp.width } : {}}
            >
              <IframePreview component={component} isDark={isDark} />
            </div>
          </div>
        ) : (
          <div className="p-5 bg-slate-900 rounded-b-xl">
            <CodeViewer component={component} />
          </div>
        )
      ) : (
        <div className="h-48 bg-gray-50 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-gray-300 border-t-indigo-400 rounded-full animate-spin" />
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
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
          </svg>
          <span>{formatLabel(group)}</span>
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
          </svg>
          <span className="text-gray-900 font-medium">{formatLabel(type)}</span>
        </nav>
        <h2 className="text-xl font-bold text-gray-900">{formatLabel(type)}</h2>
        <p className="text-sm text-gray-400 mt-0.5">
          {components.length} variant{components.length !== 1 ? 's' : ''} · drag the right handle on each preview to resize
        </p>
      </div>

      <div className="space-y-6">
        {components.map((component) => (
          <ComponentCard key={component.path} component={component} />
        ))}
      </div>
    </div>
  )
}

// ── Search results view ───────────────────────────────────────────────────────
function SearchResults({ query, onSelectType }) {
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

  // Group results by section/group/type
  const grouped = {}
  for (const result of results) {
    const key = `${result.section}/${result.group}/${result.type}`
    if (!grouped[key]) grouped[key] = { ...result, components: [] }
    grouped[key].components.push(result.component)
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-lg font-bold text-gray-900">
          Results for <span className="text-indigo-600">"{query}"</span>
        </h2>
        <p className="text-sm text-gray-400 mt-0.5">{results.length} component{results.length !== 1 ? 's' : ''}</p>
      </div>

      <div className="space-y-8">
        {Object.entries(grouped).map(([key, { section, group, type, components }]) => (
          <div key={key}>
            {/* Type heading */}
            <div className="flex items-start justify-between gap-4 mb-4">
              <button
                onClick={() => onSelectType({ section, group, type })}
                className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 transition-colors"
              >
                <span>{SECTION_LABELS[section] ?? formatLabel(section)}</span>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
                <span>{formatLabel(group)}</span>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
                <span className="text-gray-900 font-semibold">{formatLabel(type)}</span>
              </button>
            </div>
            <div className="space-y-6">
              {components.map((component) => (
                <ComponentCard key={component.path} component={component} />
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
      <div className="flex items-center justify-between px-4 py-2 bg-[#1e2127] border-b border-white/5">
        <div className="flex gap-1">
          {CATALYST_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                tab === t.id ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-white/5 rounded-md transition-colors"
        >
          {copied ? (
            <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>Copied!</>
          ) : (
            <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" /></svg>Copy</>
          )}
        </button>
      </div>
      {!code ? (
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

// ── Catalyst main panel ───────────────────────────────────────────────────────
function CatalystPanel({ component }) {
  if (!component) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 p-12 text-center">
        <div className="w-16 h-16 bg-violet-500/10 border border-violet-500/20 rounded-2xl flex items-center justify-center mb-6">
          <svg className="w-8 h-8 text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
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
            <div key={c.name} className="px-2 py-1.5 bg-violet-50 border border-violet-100 rounded-lg text-xs text-violet-700 font-medium text-center">
              {c.label}
            </div>
          ))}
        </div>
      </div>
    )
  }

  // Build a synthetic component object compatible with IframePreview
  const previewComponent = component.demoLoader
    ? { path: `../components/catalyst-demos/${component.name}.jsx`, label: component.label, loader: component.demoLoader }
    : null

  // IframePreview expects paths like ../components/X.jsx → preview-entry maps ./components/X.jsx
  // For catalyst demos, path is ./catalyst-demos/X.jsx
  const iframeComponentId = `catalyst-demos/${component.name}`

  return (
    <div className="p-6 space-y-6">
      <div>
        <span className="text-xs text-gray-400 uppercase tracking-wide font-semibold">Catalyst UI Kit</span>
        <h2 className="text-xl font-bold text-gray-900 mt-1">{component.label}</h2>
        <p className="text-sm text-gray-400 mt-0.5 font-mono">{component.name}.jsx / .tsx</p>
      </div>

      {/* Live preview */}
      {component.demoLoader && (
        <div className="rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-gray-100">
            <span className="text-sm font-medium text-gray-700">Preview</span>
          </div>
          <CatalystIframePreview componentId={iframeComponentId} label={component.label} />
        </div>
      )}

      {/* Code */}
      <CatalystCodeViewer component={component} />
    </div>
  )
}

// Minimal iframe preview for Catalyst demos (no dark mode toggle needed here)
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
      <iframe
        key={iframeId}
        src={src}
        title={label}
        style={{ width: '100%', height: iframeHeight, border: 'none', display: 'block', opacity: loading ? 0 : 1, transition: 'opacity 0.2s' }}
      />
    </div>
  )
}

// ── Main catalog app ──────────────────────────────────────────────────────────
export default function CatalogApp() {
  const [library, setLibrary] = useState('tailwind-plus')
  const [selectedType, setSelectedType] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCatalyst, setSelectedCatalyst] = useState(null)
  const searchInputRef = useRef(null)

  // Persistent preferences
  const { favorites, toggleFavorite } = useFavorites()
  const { recents, addRecent } = useRecents()
  const [darkPreference, setDarkPreference] = useDarkPreference()

  // ⌘K / Ctrl+K → focus search; Escape → clear search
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
  }, [])

  const renderMain = () => {
    if (library === 'catalyst') {
      return <CatalystPanel component={selectedCatalyst} />
    }
    if (searchQuery) {
      return <SearchResults query={searchQuery} onSelectType={handleSelectType} />
    }
    if (selectedType) {
      return <ComponentGrid selectedType={selectedType} />
    }
    return <WelcomeScreen onSelectType={handleSelectType} />
  }

  return (
    <CatalogContext.Provider value={{ favorites, toggleFavorite, darkPreference, setDarkPreference }}>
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
        />
        <main className="flex-1 overflow-auto flex flex-col bg-white">
          {renderMain()}
        </main>
      </div>
    </CatalogContext.Provider>
  )
}
