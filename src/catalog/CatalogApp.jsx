import React, { useState, useCallback, useEffect, useMemo } from 'react'
import { catalog, getCatalogStats, searchCatalog, formatLabel } from './registry'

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
function IframePreview({ component, viewport }) {
  const [iframeHeight, setIframeHeight] = useState(400)
  const [loading, setLoading] = useState(true)

  const componentId = useMemo(
    () => component.path.replace('../components/', '').replace('.jsx', ''),
    [component.path],
  )

  // Listen for height reports from the preview iframe
  useEffect(() => {
    setLoading(true)
    setIframeHeight(400)

    const handler = (e) => {
      if (e.data?.type === 'tw-catalog-height') {
        setIframeHeight(Math.max(e.data.height, 200))
        setLoading(false)
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [component.path])

  const src = `/preview.html?c=${encodeURIComponent(componentId)}`

  return (
    <iframe
      key={component.path}
      src={src}
      title={component.label}
      style={{ width: '100%', height: iframeHeight, border: 'none', display: 'block', opacity: loading ? 0 : 1, transition: 'opacity 0.2s' }}
    />
  )
}

// ── Code viewer ───────────────────────────────────────────────────────────────
function CodeViewer({ component }) {
  const [code, setCode] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setCode(null)
    component.rawLoader().then((raw) => {
      setCode(raw.replace(/^['"]use client['"]\s*\n?/, ''))
    })
  }, [component.path])

  const handleCopy = () => {
    if (!code) return
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!code) return <Spinner />

  return (
    <div className="relative">
      <button
        onClick={handleCopy}
        className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-md transition-colors"
      >
        {copied ? (
          <>
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
            Copied!
          </>
        ) : (
          <>
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
            </svg>
            Copy
          </>
        )}
      </button>
      <pre className="text-sm text-slate-300 bg-slate-900 p-5 pt-4 rounded-lg overflow-auto max-h-[75vh] leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  )
}

// ── Sidebar navigation ────────────────────────────────────────────────────────
function Sidebar({ selectedType, onSelectType, searchQuery, onSearchChange }) {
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
        <div className="flex items-center gap-2 mb-4">
          <div className="w-7 h-7 bg-indigo-500 rounded-md flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-semibold text-white leading-none">Component Catalog</h1>
            <p className="text-xs text-slate-500 mt-0.5">{stats.total} components</p>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search components…"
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
      </div>

      {/* Navigation tree */}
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
                <span className="text-xs text-slate-600 font-mono">{stats.bySection[section]}</span>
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
                      <span className="text-xs text-slate-600 font-mono">{groupCount}</span>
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

// ── Component grid for a selected type ───────────────────────────────────────
function ComponentGrid({ selectedType, onViewComponent }) {
  const { section, group, type } = selectedType
  const components = catalog[section]?.[group]?.[type] ?? []

  return (
    <div className="p-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-gray-400 mb-5">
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

      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl font-bold text-gray-900">{formatLabel(type)}</h2>
        <span className="text-sm text-gray-500">{components.length} variant{components.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {components.map((component) => (
          <div
            key={component.path}
            className="bg-white rounded-xl border border-gray-200 p-4 hover:border-indigo-300 hover:shadow-sm transition-all group"
          >
            <h3 className="text-sm font-medium text-gray-900 mb-3 leading-snug">{component.label}</h3>
            <div className="flex gap-2">
              <button
                onClick={() => onViewComponent(component, 'preview')}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Preview
              </button>
              <button
                onClick={() => onViewComponent(component, 'code')}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
                </svg>
                Code
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Component detail view (preview + code) ────────────────────────────────────
const VIEWPORTS = [
  {
    id: 'desktop',
    label: 'Desktop',
    width: null,
    icon: (
      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0H3" />
      </svg>
    ),
  },
  {
    id: 'tablet',
    label: 'Tablet',
    width: 768,
    icon: (
      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5h3m-6.75 2.25h10.5a2.25 2.25 0 002.25-2.25v-15a2.25 2.25 0 00-2.25-2.25H6.75A2.25 2.25 0 004.5 4.5v15a2.25 2.25 0 002.25 2.25z" />
      </svg>
    ),
  },
  {
    id: 'mobile',
    label: 'Mobile',
    width: 390,
    icon: (
      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" />
      </svg>
    ),
  },
]

function ComponentDetail({ component, selectedType, activeView, onSetView, onBack }) {
  const { type } = selectedType
  const [viewport, setViewport] = useState('desktop')
  const vp = VIEWPORTS.find((v) => v.id === viewport)

  return (
    <div className="flex flex-col h-full">
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-200 bg-white sticky top-0 z-10 gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 transition-colors shrink-0"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
            {formatLabel(type)}
          </button>
          <span className="text-gray-300">/</span>
          <h2 className="text-sm font-semibold text-gray-900 truncate">{component.label}</h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Viewport toggle — only shown in preview mode */}
          {activeView === 'preview' && (
            <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-1">
              {VIEWPORTS.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setViewport(v.id)}
                  title={v.label}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    viewport === v.id
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-400 hover:text-gray-600'
                  }`}
                >
                  {v.icon}
                  <span className="hidden sm:inline">{v.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Preview / Code tabs */}
          <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => onSetView('preview')}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                activeView === 'preview'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Preview
            </button>
            <button
              onClick={() => onSetView('code')}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                activeView === 'code'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
              </svg>
              Code
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        {activeView === 'preview' ? (
          <div className="bg-gray-100 min-h-full flex flex-col items-center py-6 px-4">
            {vp.width && (
              <div className="mb-3 text-xs font-mono text-gray-400 select-none">{vp.width}px</div>
            )}
            {/* Constrained container — IframePreview sees the iframe's own viewport */}
            <div
              className="bg-white shadow-sm overflow-hidden transition-[width] duration-300 ease-in-out"
              style={vp.width ? { width: vp.width, minHeight: 400, borderRadius: 12 } : { width: '100%' }}
            >
              <IframePreview component={component} viewport={viewport} />
            </div>
          </div>
        ) : (
          <div className="p-6">
            <CodeViewer component={component} />
          </div>
        )}
      </div>
    </div>
  )
}

// ── Search results view ───────────────────────────────────────────────────────
function SearchResults({ query, onViewComponent, onSelectType }) {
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
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-bold text-gray-900">
          Search results for <span className="text-indigo-600">"{query}"</span>
        </h2>
        <span className="text-sm text-gray-500">{results.length} component{results.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="space-y-6">
        {Object.entries(grouped).map(([key, { section, group, type, components }]) => (
          <div key={key}>
            <button
              onClick={() => onSelectType({ section, group, type })}
              className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 mb-2 transition-colors"
            >
              <span>{SECTION_LABELS[section] ?? formatLabel(section)}</span>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
              <span>{formatLabel(group)}</span>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
              <span className="text-gray-900">{formatLabel(type)}</span>
            </button>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {components.map((component) => (
                <div
                  key={component.path}
                  className="bg-white rounded-xl border border-gray-200 p-4 hover:border-indigo-300 hover:shadow-sm transition-all"
                >
                  <h3 className="text-sm font-medium text-gray-900 mb-3">{component.label}</h3>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { onSelectType({ section, group, type }); onViewComponent(component, 'preview') }}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
                    >
                      Preview
                    </button>
                    <button
                      onClick={() => { onSelectType({ section, group, type }); onViewComponent(component, 'code') }}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      Code
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Main catalog app ──────────────────────────────────────────────────────────
export default function CatalogApp() {
  const [selectedType, setSelectedType] = useState(null)
  const [selectedComponent, setSelectedComponent] = useState(null)
  const [activeView, setActiveView] = useState('preview')
  const [searchQuery, setSearchQuery] = useState('')

  const handleSelectType = useCallback((typeInfo) => {
    setSelectedType(typeInfo)
    setSelectedComponent(null)
    setSearchQuery('')
  }, [])

  const handleViewComponent = useCallback((component, view) => {
    setSelectedComponent(component)
    setActiveView(view)
  }, [])

  const handleBack = useCallback(() => {
    setSelectedComponent(null)
  }, [])

  const handleSearchChange = useCallback((query) => {
    setSearchQuery(query)
    if (query) {
      setSelectedComponent(null)
    }
  }, [])

  const renderMain = () => {
    if (selectedComponent && selectedType) {
      return (
        <ComponentDetail
          component={selectedComponent}
          selectedType={selectedType}
          activeView={activeView}
          onSetView={setActiveView}
          onBack={handleBack}
        />
      )
    }

    if (searchQuery) {
      return (
        <SearchResults
          query={searchQuery}
          onViewComponent={handleViewComponent}
          onSelectType={handleSelectType}
        />
      )
    }

    if (selectedType) {
      return (
        <ComponentGrid
          selectedType={selectedType}
          onViewComponent={handleViewComponent}
        />
      )
    }

    return <WelcomeScreen onSelectType={handleSelectType} />
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar
        selectedType={selectedType}
        onSelectType={handleSelectType}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
      />
      <main className="flex-1 overflow-auto flex flex-col bg-white">
        {renderMain()}
      </main>
    </div>
  )
}
