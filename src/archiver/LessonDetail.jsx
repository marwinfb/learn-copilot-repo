import { useState, useCallback } from 'react'
import {
  PlusIcon, LinkIcon, CheckCircleIcon,
  DocumentTextIcon, CodeBracketIcon, ClipboardDocumentListIcon,
} from '@heroicons/react/24/outline'
import { CheckCircleIcon as CheckCircleSolid } from '@heroicons/react/24/solid'
import clsx from 'clsx'
import { SnippetEditor } from './SnippetEditor'
import { ExerciseEditor } from './ExerciseEditor'

const TABS = [
  { id: 'notes', label: 'Notes', Icon: DocumentTextIcon },
  { id: 'snippets', label: 'Code', Icon: CodeBracketIcon },
  { id: 'exercises', label: 'Exercises', Icon: ClipboardDocumentListIcon },
]

function useAutoSave(onUpdate, delay = 400) {
  const [timer, setTimer] = useState(null)
  return useCallback((changes) => {
    clearTimeout(timer)
    setTimer(setTimeout(() => onUpdate(changes), delay))
  }, [timer, onUpdate, delay])
}

export function LessonDetail({
  moduleId, lesson,
  onUpdate,
  onAddSnippet, onUpdateSnippet, onDeleteSnippet,
  onAddExercise, onUpdateExercise, onDeleteExercise,
}) {
  const [tab, setTab] = useState('notes')

  const handleUpdate = (changes) => onUpdate(moduleId, lesson.id, changes)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Lesson header */}
      <div className="px-6 py-4 border-b border-slate-800 bg-slate-900 shrink-0">
        <div className="flex items-start gap-3">
          <button
            onClick={() => handleUpdate({ completed: !lesson.completed })}
            className="mt-0.5 shrink-0"
            title={lesson.completed ? 'Mark incomplete' : 'Mark complete'}
          >
            {lesson.completed
              ? <CheckCircleSolid className="size-6 text-emerald-400" />
              : <CheckCircleIcon className="size-6 text-slate-600 hover:text-slate-400" />}
          </button>
          <div className="flex-1 min-w-0">
            <input
              value={lesson.title}
              onChange={(e) => handleUpdate({ title: e.target.value })}
              className="w-full bg-transparent text-xl font-semibold text-slate-100 outline-none placeholder:text-slate-600"
              placeholder="Lesson title"
            />
            <div className="flex items-center gap-1.5 mt-1">
              <LinkIcon className="size-3.5 text-slate-600 shrink-0" />
              <input
                value={lesson.url}
                onChange={(e) => handleUpdate({ url: e.target.value })}
                placeholder="Paste lesson URL (optional)"
                className="flex-1 bg-transparent text-sm text-slate-500 outline-none placeholder:text-slate-700 hover:text-slate-400 focus:text-indigo-400"
              />
              {lesson.url && (
                <a
                  href={lesson.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-indigo-500 hover:text-indigo-400 shrink-0"
                >
                  Open ↗
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-4 -mb-px">
          {TABS.map(({ id, label, Icon }) => {
            const count = id === 'snippets' ? lesson.snippets.length
              : id === 'exercises' ? lesson.exercises.length : null
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={clsx(
                  'flex items-center gap-1.5 px-3 py-1.5 text-sm border-b-2 transition-colors',
                  tab === id
                    ? 'text-indigo-400 border-indigo-500 bg-slate-800'
                    : 'text-slate-500 border-transparent hover:text-slate-300 hover:bg-slate-800/50'
                )}
              >
                <Icon className="size-4" />
                {label}
                {count != null && count > 0 && (
                  <span className="text-xs text-slate-500">
                    {count}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto">
        {tab === 'notes' && (
          <div className="p-6">
            <textarea
              value={lesson.notes}
              onChange={(e) => handleUpdate({ notes: e.target.value })}
              placeholder="Write your notes, key takeaways, and summaries here…"
              className="w-full min-h-[400px] bg-slate-800 text-slate-200 text-sm rounded-lg px-4 py-3 outline-none resize-y border border-slate-700 focus:border-indigo-500 placeholder:text-slate-600 leading-relaxed font-mono"
            />
          </div>
        )}

        {tab === 'snippets' && (
          <div className="p-6 space-y-4">
            {lesson.snippets.length === 0 && (
              <p className="text-sm text-slate-600 text-center py-8">
                No code snippets yet. Add one below.
              </p>
            )}
            {lesson.snippets.map((snippet) => (
              <SnippetEditor
                key={snippet.id}
                snippet={snippet}
                onUpdate={(changes) => onUpdateSnippet(moduleId, lesson.id, snippet.id, changes)}
                onDelete={() => onDeleteSnippet(moduleId, lesson.id, snippet.id)}
              />
            ))}
            <button
              onClick={() => onAddSnippet(moduleId, lesson.id)}
              className="flex items-center gap-2 w-full justify-center px-4 py-2.5 text-sm text-indigo-400 border border-dashed border-indigo-500/40 rounded-lg hover:bg-indigo-500/10 hover:border-indigo-500/60 transition-colors"
            >
              <PlusIcon className="size-4" /> Add code snippet
            </button>
          </div>
        )}

        {tab === 'exercises' && (
          <div className="p-6 space-y-4">
            {lesson.exercises.length === 0 && (
              <p className="text-sm text-slate-600 text-center py-8">
                No exercises yet. Add one below.
              </p>
            )}
            {lesson.exercises.map((ex) => (
              <ExerciseEditor
                key={ex.id}
                exercise={ex}
                onUpdate={(changes) => onUpdateExercise(moduleId, lesson.id, ex.id, changes)}
                onDelete={() => onDeleteExercise(moduleId, lesson.id, ex.id)}
              />
            ))}
            <button
              onClick={() => onAddExercise(moduleId, lesson.id)}
              className="flex items-center gap-2 w-full justify-center px-4 py-2.5 text-sm text-indigo-400 border border-dashed border-indigo-500/40 rounded-lg hover:bg-indigo-500/10 hover:border-indigo-500/60 transition-colors"
            >
              <PlusIcon className="size-4" /> Add exercise
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
