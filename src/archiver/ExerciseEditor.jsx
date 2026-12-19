import { useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { oneDark } from '@codemirror/theme-one-dark'
import { TrashIcon, ChevronDownIcon, ChevronUpIcon } from '@heroicons/react/24/outline'

export function ExerciseEditor({ exercise, onUpdate, onDelete }) {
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
          value={exercise.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          placeholder="Exercise title"
          className="flex-1 bg-transparent text-sm text-slate-200 outline-none placeholder:text-slate-600"
        />
        <button onClick={onDelete} className="text-slate-600 hover:text-red-400 shrink-0">
          <TrashIcon className="size-4" />
        </button>
      </div>

      {!collapsed && (
        <div className="p-3 space-y-3">
          {/* Prompt */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Prompt / Instructions</label>
            <textarea
              value={exercise.prompt}
              onChange={(e) => onUpdate({ prompt: e.target.value })}
              placeholder="Describe what you need to do in this exercise…"
              rows={3}
              className="w-full bg-slate-800 text-slate-200 text-sm rounded-md px-3 py-2 outline-none resize-y border border-slate-700 focus:border-indigo-500 placeholder:text-slate-600"
            />
          </div>

          {/* Solution */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Your Solution</label>
            <div className="rounded-md overflow-hidden border border-slate-700">
              <CodeMirror
                value={exercise.solution}
                onChange={(val) => onUpdate({ solution: val })}
                extensions={[javascript({ jsx: true })]}
                theme={oneDark}
                minHeight="80px"
                placeholder="// Paste or write your solution here…"
                basicSetup={{ lineNumbers: true, foldGutter: false }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
