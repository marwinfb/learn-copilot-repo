import { useState, useRef } from 'react'
import {
  ArrowDownTrayIcon, ArrowUpTrayIcon, BookOpenIcon,
} from '@heroicons/react/24/outline'
import { useArchiveStore } from './useArchiveStore'
import { Sidebar } from './Sidebar'
import { LessonDetail } from './LessonDetail'

function WelcomeScreen() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-8 gap-4">
      <div className="size-16 rounded-2xl bg-indigo-500/10 flex items-center justify-center">
        <BookOpenIcon className="size-8 text-indigo-400" />
      </div>
      <div>
        <h2 className="text-xl font-semibold text-slate-200 mb-1">Your Course Archive</h2>
        <p className="text-sm text-slate-500 max-w-sm leading-relaxed">
          Organize lessons from react-tutorial.app before your subscription expires.
          Add a module on the left, then select a lesson to start taking notes.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3 mt-4 text-xs text-slate-500 max-w-sm">
        {[
          ['📝', 'Notes', 'Write summaries and key takeaways'],
          ['💻', 'Code', 'Save code snippets with syntax highlighting'],
          ['🎯', 'Exercises', 'Store exercise prompts and your solutions'],
        ].map(([emoji, title, desc]) => (
          <div key={title} className="bg-slate-800 rounded-lg p-3 text-left">
            <div className="text-base mb-1">{emoji}</div>
            <div className="font-medium text-slate-300 mb-0.5">{title}</div>
            <div className="leading-snug">{desc}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function CourseArchiver() {
  const store = useArchiveStore()
  const [selectedModuleId, setSelectedModuleId] = useState(null)
  const [selectedLessonId, setSelectedLessonId] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const importRef = useRef(null)

  const handleSelectLesson = (moduleId, lessonId) => {
    setSelectedModuleId(moduleId)
    setSelectedLessonId(lessonId)
  }

  const handleAddModule = (title) => {
    store.addModule(title)
  }

  const handleDeleteModule = (moduleId) => {
    if (selectedModuleId === moduleId) {
      setSelectedModuleId(null)
      setSelectedLessonId(null)
    }
    store.deleteModule(moduleId)
  }

  const handleAddLesson = (moduleId, title) => {
    const lessonId = store.addLesson(moduleId, title)
    setSelectedModuleId(moduleId)
    setSelectedLessonId(lessonId)
  }

  const handleDeleteLesson = (moduleId, lessonId) => {
    if (selectedLessonId === lessonId) {
      setSelectedModuleId(null)
      setSelectedLessonId(null)
    }
    store.deleteLesson(moduleId, lessonId)
  }

  const handleToggleLesson = (moduleId, lessonId) => {
    const mod = store.modules.find((m) => m.id === moduleId)
    const lesson = mod?.lessons.find((l) => l.id === lessonId)
    if (lesson) store.updateLesson(moduleId, lessonId, { completed: !lesson.completed })
  }

  const selectedModule = store.modules.find((m) => m.id === selectedModuleId)
  const selectedLesson = selectedModule?.lessons.find((l) => l.id === selectedLessonId)

  // Stats for header
  const totalModules = store.modules.length
  const totalLessons = store.modules.reduce((acc, m) => acc + m.lessons.length, 0)
  const completedLessons = store.modules.reduce(
    (acc, m) => acc + m.lessons.filter((l) => l.completed).length, 0
  )

  return (
    <div className="flex flex-col h-screen bg-slate-900 text-slate-100">
      {/* Top header */}
      <header className="shrink-0 flex items-center justify-between px-4 py-2.5 bg-slate-950 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <BookOpenIcon className="size-5 text-indigo-400" />
          <span className="font-semibold text-slate-100 text-sm">Course Archive</span>
          <span className="text-slate-700 text-xs">react-tutorial.app</span>
        </div>

        {totalLessons > 0 && (
          <div className="hidden sm:flex items-center gap-4 text-xs text-slate-500">
            <span>{totalModules} module{totalModules !== 1 ? 's' : ''}</span>
            <span>{completedLessons}/{totalLessons} lessons done</span>
            {totalLessons > 0 && (
              <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all"
                  style={{ width: `${Math.round((completedLessons / totalLessons) * 100)}%` }}
                />
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-1">
          <input
            ref={importRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) { store.importData(file); e.target.value = '' }
            }}
          />
          <button
            onClick={() => importRef.current?.click()}
            title="Import archive (.json)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-md transition-colors"
          >
            <ArrowUpTrayIcon className="size-3.5" /> Import
          </button>
          <button
            onClick={store.exportData}
            title="Export archive (.json)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-md transition-colors"
          >
            <ArrowDownTrayIcon className="size-3.5" /> Export
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          modules={store.modules}
          selectedModuleId={selectedModuleId}
          selectedLessonId={selectedLessonId}
          onSelectLesson={handleSelectLesson}
          onAddModule={handleAddModule}
          onDeleteModule={handleDeleteModule}
          onAddLesson={handleAddLesson}
          onDeleteLesson={handleDeleteLesson}
          onToggleLesson={handleToggleLesson}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main className="flex-1 overflow-hidden bg-slate-900">
          {selectedLesson ? (
            <LessonDetail
              moduleId={selectedModuleId}
              lesson={selectedLesson}
              onUpdate={store.updateLesson}
              onAddSnippet={store.addSnippet}
              onUpdateSnippet={store.updateSnippet}
              onDeleteSnippet={store.deleteSnippet}
              onAddExercise={store.addExercise}
              onUpdateExercise={store.updateExercise}
              onDeleteExercise={store.deleteExercise}
            />
          ) : (
            <WelcomeScreen />
          )}
        </main>
      </div>
    </div>
  )
}
