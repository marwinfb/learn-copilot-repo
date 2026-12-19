import { useState, useRef } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { html } from '@codemirror/lang-html'
import { oneDark } from '@codemirror/theme-one-dark'
import { TrashIcon, ChevronDownIcon, ChevronUpIcon } from '@heroicons/react/24/outline'

const LANGUAGES = [
  { value: 'jsx', label: 'JSX' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'text', label: 'Plain text' },
]

function getExtensions(lang) {
  if (lang === 'jsx') return [javascript({ jsx: true })]
  if (lang === 'javascript') return [javascript()]
  if (lang === 'html') return [html()]
  return []
}

export function SnippetEditor({ snippet, onUpdate, onDelete }) {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <div className="rounded-lg border border-slate-700 overflow-hidden bg-slate-900">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 bg-slate-800 border-b border-slate-700">
        <button onClick={() => setCollapsed((p) => !p)} className="text-slate-500 hover:text-slate-300">
          {collapsed
            ? <ChevronDownIcon className="size-4" />
            : <ChevronUpIcon className="size-4" />}
        </button>
        <input
          value={snippet.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          placeholder="Snippet title"
          className="flex-1 bg-transparent text-sm text-slate-200 outline-none placeholder:text-slate-600"
        />
        <select
          value={snippet.language}
          onChange={(e) => onUpdate({ language: e.target.value })}
          className="bg-slate-700 text-slate-300 text-xs rounded px-2 py-0.5 border border-slate-600 outline-none cursor-pointer"
        >
          {LANGUAGES.map((l) => (
            <option key={l.value} value={l.value}>{l.label}</option>
          ))}
        </select>
        <button onClick={onDelete} className="text-slate-600 hover:text-red-400 shrink-0">
          <TrashIcon className="size-4" />
        </button>
      </div>

      {/* Editor */}
      {!collapsed && (
        <div className="text-sm">
          {snippet.language === 'text' ? (
            <textarea
              value={snippet.code}
              onChange={(e) => onUpdate({ code: e.target.value })}
              placeholder="Paste your text here…"
              rows={6}
              className="w-full bg-[#282c34] text-slate-200 text-sm font-mono px-4 py-3 outline-none resize-y"
            />
          ) : (
            <CodeMirror
              value={snippet.code}
              onChange={(val) => onUpdate({ code: val })}
              extensions={getExtensions(snippet.language)}
              theme={oneDark}
              minHeight="80px"
              basicSetup={{ lineNumbers: true, foldGutter: false }}
            />
          )}
        </div>
      )}
    </div>
  )
}
