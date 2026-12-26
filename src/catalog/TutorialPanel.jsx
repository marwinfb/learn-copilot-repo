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
    if (match[1]) parts.push(<strong key={match.index} className="font-semibold" style={{ color: 'var(--color-foreground)' }}>{match[1]}</strong>)
    else parts.push(<code key={match.index} className="px-1.5 py-0.5 rounded text-[0.82em] font-mono" style={{ background: 'var(--color-raised)', color: 'var(--color-accent)' }}>{match[2]}</code>)
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

function LessonContent({ content }) {
  const paragraphs = content.split('\n\n')
  return (
    <div className="space-y-3 text-sm leading-relaxed" style={{ color: 'var(--color-foreground-body)' }}>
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
    <div ref={cardRef} className="rounded-2xl mb-6 overflow-hidden" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border-strong)' }}>
      {/* Lesson header */}
      <div className="px-6 pt-6 pb-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full" style={{ background: viewed ? 'var(--color-accent)' : 'var(--color-border-strong)' }} />
          <h3 className="text-base font-semibold" style={{ color: 'var(--color-foreground)' }}>{lesson.title}</h3>
        </div>
        <LessonContent content={lesson.content} />
      </div>

      {/* Code block */}
      {lesson.code && (
        <div className="relative">
          <div className="border-t flex items-center justify-between px-4 py-2" style={{ background: '#282c34', borderColor: 'var(--color-border)' }}>
            <span className="text-xs font-mono" style={{ color: 'var(--color-foreground-subtle)' }}>
              {lesson.id.includes('css') || lesson.code.trim().startsWith('@') || lesson.code.trim().startsWith('/*') || lesson.code.trim().startsWith('#') ? 'CSS / Shell' : 'JSX'}
            </span>
            <div className="flex items-center gap-2">
              {lesson.preview && (
                <button
                  onClick={togglePreview}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors"
                  style={showPreview
                    ? { background: 'rgba(94,234,212,0.15)', color: 'var(--color-accent)' }
                    : { background: 'rgba(255,255,255,0.08)', color: 'var(--color-foreground-muted)' }}
                >
                  <span>{showPreview ? '▲' : '▶'}</span>
                  <span>{showPreview ? 'Hide' : 'Show'} Preview</span>
                </button>
              )}
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors"
                style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--color-foreground-muted)' }}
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
      className="w-full text-left px-3 py-2.5 rounded-lg mb-1 flex items-center gap-3 transition-colors group"
      style={isActive
        ? { background: 'rgba(94,234,212,0.08)', borderLeft: '2px solid var(--color-accent)', paddingLeft: 'calc(0.75rem - 2px)', color: 'var(--color-accent)' }
        : { color: 'var(--color-foreground-muted)' }}
    >
      <span className="text-lg flex-shrink-0 leading-none">{section.icon}</span>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium leading-tight truncate">
          {section.title}
        </div>
        <div className="flex items-center gap-1.5 mt-1">
          <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: 'var(--color-raised)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${pct}%`, background: 'var(--color-accent)' }}
            />
          </div>
          <span className="text-[10px] flex-shrink-0" style={{ color: 'var(--color-foreground-subtle)' }}>{viewedCount}/{section.lessons.length}</span>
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
      <aside className="w-64 min-w-64 overflow-y-auto flex-shrink-0 flex flex-col" style={{ background: 'var(--color-panel)', borderRight: '1px solid var(--color-border)' }}>
        {/* Progress header */}
        <div className="px-4 pt-4 pb-3" style={{ borderBottom: '1px solid var(--color-border)' }}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--color-foreground-muted)' }}>Tailwind CSS v4</span>
            <button
              onClick={resetProgress}
              title="Reset progress"
              className="text-[10px] transition-colors"
              style={{ color: 'var(--color-foreground-subtle)' }}
            >
              Reset
            </button>
          </div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px]" style={{ color: 'var(--color-foreground-subtle)' }}>{totalViewed} / {totalLessons} lessons viewed</span>
            <span className="text-[11px]" style={{ color: 'var(--color-foreground-subtle)' }}>{pct}%</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--color-raised)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${pct}%`, background: 'var(--color-accent)' }}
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
        <div className="px-4 py-3" style={{ borderTop: '1px solid var(--color-border)' }}>
          <p className="text-[10px] leading-relaxed" style={{ color: 'var(--color-foreground-subtle)' }}>
            Click "Show Preview" on any lesson to run the live demo in your browser.
          </p>
        </div>
      </aside>

      {/* ── Lesson content ───────────────────────────────────────────────────── */}
      <div ref={contentRef} className="flex-1 overflow-y-auto" style={{ background: 'var(--color-bg)' }}>
        <div className="max-w-3xl mx-auto px-8 py-8">
          {/* Section header */}
          <div className="mb-8">
            <div className="flex items-center gap-4 mb-3">
              <span className="text-4xl" role="img" aria-label={activeSection.title}>
                {activeSection.icon}
              </span>
              <div>
                <h2 className="text-2xl font-bold" style={{ color: 'var(--color-foreground)' }}>{activeSection.title}</h2>
                <p className="text-sm mt-0.5" style={{ color: 'var(--color-foreground-muted)' }}>
                  {viewedCount} of {activeSection.lessons.length} lessons viewed
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--color-foreground-body)' }}>{activeSection.description}</p>
          </div>

          {/* Lesson progress for this section */}
          <div className="flex gap-1.5 mb-8">
            {activeSection.lessons.map(l => (
              <div
                key={l.id}
                title={l.title}
                className="flex-1 h-1.5 rounded-full transition-colors"
                style={{ background: progressSet.has(`${activeSectionId}.${l.id}`) ? 'var(--color-accent)' : 'var(--color-raised)' }}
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
                <div className="mt-8 text-center py-10 rounded-2xl" style={{ background: 'var(--color-card)', border: '1px solid var(--color-border-strong)' }}>
                  <div className="text-4xl mb-3">🎉</div>
                  <h3 className="text-lg font-bold mb-2" style={{ color: 'var(--color-foreground)' }}>Tutorial Complete!</h3>
                  <p className="text-sm" style={{ color: 'var(--color-foreground-muted)' }}>You've covered all 10 Tailwind CSS v4 sections.</p>
                </div>
              )
            }
            return (
              <div className="mt-8 flex justify-end">
                <button
                  onClick={() => handleSelectSection(next.id)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-sm"
                  style={{ background: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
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
