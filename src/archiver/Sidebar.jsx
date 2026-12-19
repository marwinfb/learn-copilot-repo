import { useState, useRef } from 'react'
import {
  PlusIcon, ChevronDownIcon, ChevronRightIcon,
  TrashIcon, CheckCircleIcon, BookOpenIcon,
} from '@heroicons/react/24/outline'
import { CheckCircleIcon as CheckCircleSolid } from '@heroicons/react/24/solid'
import clsx from 'clsx'

function AddForm({ placeholder, onAdd, onCancel }) {
  const [value, setValue] = useState('')
  const ref = useRef(null)

  const submit = () => {
    const t = value.trim()
    if (t) { onAdd(t); setValue('') }
    else onCancel()
  }

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); submit() }}
      className="flex gap-1 px-2 py-1"
    >
      <input
        ref={ref}
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={submit}
        onKeyDown={(e) => { if (e.key === 'Escape') { setValue(''); onCancel() } }}
        placeholder={placeholder}
        className="flex-1 min-w-0 bg-slate-700 text-slate-100 text-sm rounded px-2 py-1 outline-none border border-slate-600 focus:border-indigo-500"
      />
    </form>
  )
}

function ModuleRow({ mod, selectedLessonId, onSelectLesson, onDeleteModule, onAddLesson, onDeleteLesson, onToggleLesson }) {
  const [expanded, setExpanded] = useState(true)
  const [addingLesson, setAddingLesson] = useState(false)

  const completedCount = mod.lessons.filter((l) => l.completed).length
  const total = mod.lessons.length
  const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0

  return (
    <div className="select-none">
      {/* Module header */}
      <div className="group flex items-center gap-1 px-2 py-1.5 hover:bg-slate-800 rounded cursor-pointer"
        onClick={() => setExpanded((p) => !p)}>
        <button
          className="text-slate-500 shrink-0"
          onClick={(e) => { e.stopPropagation(); setExpanded((p) => !p) }}
        >
          {expanded
            ? <ChevronDownIcon className="size-3.5" />
            : <ChevronRightIcon className="size-3.5" />}
        </button>
        <BookOpenIcon className="size-3.5 text-indigo-400 shrink-0" />
        <span className="flex-1 text-sm font-medium text-slate-200 truncate">{mod.title}</span>
        {total > 0 && (
          <span className="text-xs text-slate-500 shrink-0">{completedCount}/{total}</span>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onDeleteModule(mod.id) }}
          className="shrink-0 opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 transition-opacity"
        >
          <TrashIcon className="size-3.5" />
        </button>
      </div>

      {/* Progress bar */}
      {expanded && total > 0 && (
        <div className="mx-4 mb-1 h-0.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-500 rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}

      {/* Lessons */}
      {expanded && (
        <div className="ml-4">
          {mod.lessons.map((lesson) => (
            <div
              key={lesson.id}
              onClick={() => onSelectLesson(mod.id, lesson.id)}
              className={clsx(
                'group flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-sm',
                selectedLessonId === lesson.id
                  ? 'bg-indigo-600/30 text-indigo-200'
                  : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
              )}
            >
              <button
                onClick={(e) => { e.stopPropagation(); onToggleLesson(mod.id, lesson.id) }}
                className="shrink-0"
              >
                {lesson.completed
                  ? <CheckCircleSolid className="size-4 text-emerald-400" />
                  : <CheckCircleIcon className="size-4 text-slate-600 hover:text-slate-400" />}
              </button>
              <span className={clsx('flex-1 truncate', lesson.completed && 'line-through opacity-60')}>
                {lesson.title}
              </span>
              {(lesson.snippets.length > 0 || lesson.exercises.length > 0) && (
                <span className="text-xs text-slate-600 shrink-0">
                  {lesson.snippets.length + lesson.exercises.length}
                </span>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); onDeleteLesson(mod.id, lesson.id) }}
                className="shrink-0 opacity-0 group-hover:opacity-100 text-slate-600 hover:text-red-400 transition-opacity"
              >
                <TrashIcon className="size-3.5" />
              </button>
            </div>
          ))}

          {addingLesson ? (
            <AddForm
              placeholder="Lesson title…"
              onAdd={(title) => { onAddLesson(mod.id, title); setAddingLesson(false) }}
              onCancel={() => setAddingLesson(false)}
            />
          ) : (
            <button
              onClick={() => setAddingLesson(true)}
              className="flex items-center gap-1 w-full text-left px-2 py-1 text-xs text-slate-600 hover:text-indigo-400 rounded hover:bg-slate-800"
            >
              <PlusIcon className="size-3" /> Add lesson
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function Sidebar({
  modules, selectedModuleId, selectedLessonId,
  onSelectLesson, onAddModule, onDeleteModule,
  onAddLesson, onDeleteLesson, onToggleLesson,
  searchQuery, onSearchChange,
}) {
  const [addingModule, setAddingModule] = useState(false)

  const filtered = searchQuery.trim()
    ? modules.map((m) => ({
        ...m,
        lessons: m.lessons.filter((l) =>
          l.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          l.notes.toLowerCase().includes(searchQuery.toLowerCase())
        ),
      })).filter((m) => m.lessons.length > 0 || m.title.toLowerCase().includes(searchQuery.toLowerCase()))
    : modules

  return (
    <aside className="w-72 shrink-0 bg-slate-950 border-r border-slate-800 flex flex-col overflow-hidden">
      {/* Search */}
      <div className="px-3 py-3 border-b border-slate-800">
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search lessons…"
          className="w-full bg-slate-800 text-slate-200 text-sm rounded-md px-3 py-1.5 outline-none placeholder:text-slate-500 border border-transparent focus:border-indigo-500"
        />
      </div>

      {/* Module list */}
      <nav className="flex-1 overflow-y-auto py-2 px-1 space-y-1">
        {filtered.length === 0 && (
          <p className="text-xs text-slate-600 text-center py-8 px-4">
            {searchQuery ? 'No results found.' : 'No modules yet. Add your first module below.'}
          </p>
        )}
        {filtered.map((mod) => (
          <ModuleRow
            key={mod.id}
            mod={mod}
            selectedLessonId={selectedLessonId}
            onSelectLesson={onSelectLesson}
            onDeleteModule={onDeleteModule}
            onAddLesson={onAddLesson}
            onDeleteLesson={onDeleteLesson}
            onToggleLesson={onToggleLesson}
          />
        ))}
      </nav>

      {/* Add module */}
      <div className="border-t border-slate-800 py-2 px-1">
        {addingModule ? (
          <AddForm
            placeholder="Module title…"
            onAdd={(title) => { onAddModule(title); setAddingModule(false) }}
            onCancel={() => setAddingModule(false)}
          />
        ) : (
          <button
            onClick={() => setAddingModule(true)}
            className="flex items-center gap-2 w-full text-left px-3 py-2 text-sm text-slate-500 hover:text-indigo-400 rounded-md hover:bg-slate-800"
          >
            <PlusIcon className="size-4" /> New module
          </button>
        )}
      </div>
    </aside>
  )
}
