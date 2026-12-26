import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { oneDark } from '@codemirror/theme-one-dark'
import { tutorialSections, totalLessons } from './tutorialData'
import { useTutorialProgress } from './useLocalStorage'

// ── SrcDoc builder (mirrors CatalogApp's buildLivePreviewSrcDoc) ──────────────
function buildTutorialSrcDoc(code) {
  const clean = code
    .replace(/^['"]use client['"]\s*\n?/m, '')
    .replace(/^import\s[^\n]+\n?/gm, '')
    .replace(/export\s+default\s+/, '')
  const match = clean.match(/(?:^|\n)(?:function|const)\s+([A-Z][A-Za-z0-9]*)/)
  const name = match?.[1] ?? 'Demo'
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://cdn.tailwindcss.com"></script>
<script src="https://unpkg.com/react@18/umd/react.development.js"></script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
<style>body{margin:0;padding:0;min-height:100vh;}</style>
</head>
<body>
<div id="root"></div>
<script type="text/babel" data-presets="react">
const {useState,useEffect,useRef,useCallback,useMemo,Fragment,createContext,useContext,useReducer}=React
${clean}
try{ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(${name}))}
catch(e){document.getElementById('root').innerHTML='<pre style="color:#f87171;padding:1.5rem;font-size:12px;white-space:pre-wrap;background:#1e293b;min-height:100vh;margin:0">'+e.message+'</pre>'}
</script>
</body>
</html>`
}

// ── Live preview iframe ───────────────────────────────────────────────────────
function TutorialLivePreview({ code }) {
  const [srcDoc, setSrcDoc] = useState(() => buildTutorialSrcDoc(code))
  useEffect(() => {
    const t = setTimeout(() => setSrcDoc(buildTutorialSrcDoc(code)), 400)
    return () => clearTimeout(t)
  }, [code])
  return (
    <iframe
      srcDoc={srcDoc}
      sandbox="allow-scripts"
      title="Tutorial live preview"
      className="w-full border-0 block rounded-b-xl"
      style={{ height: 420 }}
    />
  )
}

// ── Inline content parser ─────────────────────────────────────────────────────
function parseInline(text) {
  const parts = []
  const regex = /\*\*(.+?)\*\*|`([^`]+)`/g
  let last = 0
  let match
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index))
    if (match[1]) parts.push(<strong key={match.index} className="font-semibold text-slate-900">{match[1]}</strong>)
    else parts.push(<code key={match.index} className="px-1.5 py-0.5 bg-slate-100 text-sky-700 rounded text-[0.82em] font-mono">{match[2]}</code>)
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

function LessonContent({ content }) {
  const paragraphs = content.split('\n\n')
  return (
    <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
      {paragraphs.map((para, i) => <p key={i}>{parseInline(para)}</p>)}
    </div>
  )
}

// ── CodeMirror extensions (memoised) ─────────────────────────────────────────
const CODE_EXTENSIONS = [javascript({ jsx: true })]

// ── Individual lesson card ────────────────────────────────────────────────────
function LessonCard({ lesson, sectionId, viewed, onView }) {
  const [showPreview, setShowPreview] = useState(false)
  const [copied, setCopied] = useState(false)
  const cardRef = useRef(null)

  // Mark as viewed when card enters viewport
  useEffect(() => {
    if (viewed) return
    const el = cardRef.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) onView() },
      { threshold: 0.3 },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [viewed, onView])

  const handleCopy = useCallback(() => {
    if (!lesson.code) return
    navigator.clipboard.writeText(lesson.code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }, [lesson.code])

  const togglePreview = useCallback(() => setShowPreview(v => !v), [])

  return (
    <div ref={cardRef} className="bg-white rounded-2xl shadow-sm mb-6 overflow-hidden border border-slate-100">
      {/* Lesson header */}
      <div className="px-6 pt-6 pb-4">
        <div className="flex items-center gap-2 mb-3">
          <div className={`w-2 h-2 rounded-full ${viewed ? 'bg-sky-500' : 'bg-slate-300'}`} />
          <h3 className="text-base font-semibold text-slate-900">{lesson.title}</h3>
        </div>
        <LessonContent content={lesson.content} />
      </div>

      {/* Code block */}
      {lesson.code && (
        <div className="relative">
          <div className="border-t border-slate-100 flex items-center justify-between px-4 py-2 bg-[#282c34]">
            <span className="text-xs text-slate-500 font-mono">
              {lesson.id.includes('css') || lesson.code.trim().startsWith('@') || lesson.code.trim().startsWith('/*') || lesson.code.trim().startsWith('#') ? 'CSS / Shell' : 'JSX'}
            </span>
            <div className="flex items-center gap-2">
              {lesson.preview && (
                <button
                  onClick={togglePreview}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    showPreview
                      ? 'bg-sky-500/20 text-sky-400 hover:bg-sky-500/30'
                      : 'bg-white/10 text-slate-400 hover:bg-white/20 hover:text-slate-200'
                  }`}
                >
                  <span>{showPreview ? '▲' : '▶'}</span>
                  <span>{showPreview ? 'Hide' : 'Show'} Preview</span>
                </button>
              )}
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium bg-white/10 text-slate-400 hover:bg-white/20 hover:text-slate-200 transition-colors"
              >
                {copied ? (
                  <>
                    <svg className="w-3 h-3 text-emerald-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span className="text-emerald-400">Copied!</span>
                  </>
                ) : (
                  <>
                    <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" />
                      <path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z" />
                    </svg>
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>
          <CodeMirror
            value={lesson.code}
            readOnly
            extensions={CODE_EXTENSIONS}
            theme={oneDark}
            basicSetup={{ lineNumbers: true, foldGutter: false, highlightActiveLine: false, highlightSelectionMatches: false }}
            style={{ fontSize: 13 }}
          />
          {showPreview && (
            <div className="border-t border-slate-700">
              <TutorialLivePreview code={lesson.code} />
            </div>
          )}
        </div>
      )}

      {/* Show preview button when no code block but lesson has preview */}
      {!lesson.code && lesson.preview && (
        <div className="px-6 pb-6">
          <p className="text-xs text-slate-400 italic">Preview available but no code example.</p>
        </div>
      )}
    </div>
  )
}

// ── Section sidebar item ──────────────────────────────────────────────────────
function SectionItem({ section, isActive, viewedCount, onClick }) {
  const pct = Math.round((viewedCount / section.lessons.length) * 100)
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-3 py-2.5 rounded-lg mb-1 flex items-center gap-3 transition-colors group ${
        isActive
          ? 'bg-sky-500/10 text-sky-400'
          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
      }`}
      style={isActive ? { borderLeft: '2px solid #38bdf8', paddingLeft: 'calc(0.75rem - 2px)' } : {}}
    >
      <span className="text-lg flex-shrink-0 leading-none">{section.icon}</span>
      <div className="flex-1 min-w-0">
        <div className={`text-xs font-medium leading-tight truncate ${isActive ? 'text-sky-300' : ''}`}>
          {section.title}
        </div>
        <div className="flex items-center gap-1.5 mt-1">
          <div className="flex-1 h-1 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-500 rounded-full transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-[10px] text-slate-600 flex-shrink-0">{viewedCount}/{section.lessons.length}</span>
        </div>
      </div>
    </button>
  )
}

// ── Main TutorialPanel export ─────────────────────────────────────────────────
export function TutorialPanel() {
  const [activeSectionId, setActiveSectionId] = useState(tutorialSections[0].id)
  const [progress, setProgress] = useTutorialProgress()
  const contentRef = useRef(null)

  const progressSet = useMemo(() => new Set(progress), [progress])

  const activeSection = useMemo(
    () => tutorialSections.find(s => s.id === activeSectionId) ?? tutorialSections[0],
    [activeSectionId],
  )

  const viewedCount = useMemo(
    () => progress.filter(id => id.startsWith(activeSectionId + '.')).length,
    [progress, activeSectionId],
  )

  const totalViewed = progress.length

  const handleSelectSection = useCallback((sectionId) => {
    setActiveSectionId(sectionId)
    if (contentRef.current) contentRef.current.scrollTop = 0
  }, [])

  const markViewed = useCallback((sectionId, lessonId) => {
    const key = `${sectionId}.${lessonId}`
    setProgress(prev => {
      if (prev.includes(key)) return prev
      return [...prev, key]
    })
  }, [setProgress])

  const resetProgress = useCallback(() => {
    if (window.confirm('Reset all tutorial progress?')) setProgress([])
  }, [setProgress])

  const pct = totalLessons > 0 ? Math.round((totalViewed / totalLessons) * 100) : 0

  return (
    <div className="flex flex-1 overflow-hidden" style={{ minHeight: 0 }}>
      {/* ── Section sidebar ─────────────────────────────────────────────────── */}
      <aside className="w-64 min-w-64 bg-slate-900 overflow-y-auto flex-shrink-0 border-r border-slate-800 flex flex-col">
        {/* Progress header */}
        <div className="px-4 pt-4 pb-3 border-b border-slate-800">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-slate-300">Tailwind CSS v4</span>
            <button
              onClick={resetProgress}
              title="Reset progress"
              className="text-[10px] text-slate-600 hover:text-slate-400 transition-colors"
            >
              Reset
            </button>
          </div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] text-slate-500">{totalViewed} / {totalLessons} lessons viewed</span>
            <span className="text-[11px] text-slate-500">{pct}%</span>
          </div>
          <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-500 rounded-full transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Section list */}
        <nav className="p-2 flex-1 overflow-y-auto">
          {tutorialSections.map(section => (
            <SectionItem
              key={section.id}
              section={section}
              isActive={section.id === activeSectionId}
              viewedCount={section.lessons.filter(l => progressSet.has(`${section.id}.${l.id}`)).length}
              onClick={() => handleSelectSection(section.id)}
            />
          ))}
        </nav>

        {/* Footer hint */}
        <div className="px-4 py-3 border-t border-slate-800">
          <p className="text-[10px] text-slate-600 leading-relaxed">
            Click "Show Preview" on any lesson to run the live demo in your browser.
          </p>
        </div>
      </aside>

      {/* ── Lesson content ───────────────────────────────────────────────────── */}
      <div ref={contentRef} className="flex-1 overflow-y-auto bg-gray-50">
        <div className="max-w-3xl mx-auto px-8 py-8">
          {/* Section header */}
          <div className="mb-8">
            <div className="flex items-center gap-4 mb-3">
              <span className="text-4xl" role="img" aria-label={activeSection.title}>
                {activeSection.icon}
              </span>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">{activeSection.title}</h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  {viewedCount} of {activeSection.lessons.length} lessons viewed
                </p>
              </div>
            </div>
            <p className="text-slate-600 text-sm leading-relaxed">{activeSection.description}</p>
          </div>

          {/* Lesson progress for this section */}
          <div className="flex gap-1.5 mb-8">
            {activeSection.lessons.map(l => (
              <div
                key={l.id}
                title={l.title}
                className={`flex-1 h-1.5 rounded-full transition-colors ${
                  progressSet.has(`${activeSectionId}.${l.id}`) ? 'bg-sky-500' : 'bg-slate-200'
                }`}
              />
            ))}
          </div>

          {/* Lessons */}
          {activeSection.lessons.map(lesson => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              sectionId={activeSectionId}
              viewed={progressSet.has(`${activeSectionId}.${lesson.id}`)}
              onView={() => markViewed(activeSectionId, lesson.id)}
            />
          ))}

          {/* Next section button */}
          {(() => {
            const idx = tutorialSections.findIndex(s => s.id === activeSectionId)
            const next = tutorialSections[idx + 1]
            if (!next) {
              return (
                <div className="mt-8 text-center py-10 bg-white rounded-2xl shadow-sm border border-slate-100">
                  <div className="text-4xl mb-3">🎉</div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">Tutorial Complete!</h3>
                  <p className="text-sm text-slate-500">You've covered all 10 Tailwind CSS v4 sections.</p>
                </div>
              )
            }
            return (
              <div className="mt-8 flex justify-end">
                <button
                  onClick={() => handleSelectSection(next.id)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-medium transition-colors shadow-sm"
                >
                  <span>Next: {next.title}</span>
                  <span>{next.icon}</span>
                  <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            )
          })()}

          <div className="h-16" />
        </div>
      </div>
    </div>
  )
}

export default TutorialPanel
