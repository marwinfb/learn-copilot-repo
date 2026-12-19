import { useState, useCallback } from 'react'
import { uid } from './utils'

const STORAGE_KEY = 'course-archive-v1'

function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : { modules: [] }
  } catch {
    return { modules: [] }
  }
}

function writeStorage(data) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)) } catch {}
}

export function useArchiveStore() {
  const [data, setData] = useState(() => readStorage())

  const update = useCallback((updater) => {
    setData((prev) => {
      const next = updater(prev)
      writeStorage(next)
      return next
    })
  }, [])

  // ── Modules ──────────────────────────────────────────────────────────────
  const addModule = useCallback((title) => {
    const mod = { id: uid(), title, createdAt: new Date().toISOString(), lessons: [] }
    update((prev) => ({ ...prev, modules: [...prev.modules, mod] }))
    return mod.id
  }, [update])

  const updateModule = useCallback((moduleId, changes) => {
    update((prev) => ({
      ...prev,
      modules: prev.modules.map((m) => m.id === moduleId ? { ...m, ...changes } : m),
    }))
  }, [update])

  const deleteModule = useCallback((moduleId) => {
    update((prev) => ({ ...prev, modules: prev.modules.filter((m) => m.id !== moduleId) }))
  }, [update])

  const reorderModules = useCallback((fromIndex, toIndex) => {
    update((prev) => {
      const mods = [...prev.modules]
      const [moved] = mods.splice(fromIndex, 1)
      mods.splice(toIndex, 0, moved)
      return { ...prev, modules: mods }
    })
  }, [update])

  // ── Lessons ───────────────────────────────────────────────────────────────
  const addLesson = useCallback((moduleId, title) => {
    const lesson = {
      id: uid(), title, url: '', notes: '',
      completed: false, createdAt: new Date().toISOString(),
      snippets: [], exercises: [],
    }
    update((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === moduleId ? { ...m, lessons: [...m.lessons, lesson] } : m
      ),
    }))
    return lesson.id
  }, [update])

  const updateLesson = useCallback((moduleId, lessonId, changes) => {
    update((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === moduleId
          ? { ...m, lessons: m.lessons.map((l) => l.id === lessonId ? { ...l, ...changes } : l) }
          : m
      ),
    }))
  }, [update])

  const deleteLesson = useCallback((moduleId, lessonId) => {
    update((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === moduleId ? { ...m, lessons: m.lessons.filter((l) => l.id !== lessonId) } : m
      ),
    }))
  }, [update])

  // ── Snippets ──────────────────────────────────────────────────────────────
  const addSnippet = useCallback((moduleId, lessonId) => {
    const snippet = { id: uid(), title: 'Untitled snippet', language: 'jsx', code: '' }
    update((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === moduleId ? {
          ...m, lessons: m.lessons.map((l) =>
            l.id === lessonId ? { ...l, snippets: [...l.snippets, snippet] } : l
          )
        } : m
      ),
    }))
  }, [update])

  const updateSnippet = useCallback((moduleId, lessonId, snippetId, changes) => {
    update((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === moduleId ? {
          ...m, lessons: m.lessons.map((l) =>
            l.id === lessonId ? {
              ...l, snippets: l.snippets.map((s) =>
                s.id === snippetId ? { ...s, ...changes } : s
              )
            } : l
          )
        } : m
      ),
    }))
  }, [update])

  const deleteSnippet = useCallback((moduleId, lessonId, snippetId) => {
    update((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === moduleId ? {
          ...m, lessons: m.lessons.map((l) =>
            l.id === lessonId ? { ...l, snippets: l.snippets.filter((s) => s.id !== snippetId) } : l
          )
        } : m
      ),
    }))
  }, [update])

  // ── Exercises ─────────────────────────────────────────────────────────────
  const addExercise = useCallback((moduleId, lessonId) => {
    const ex = { id: uid(), title: 'Untitled exercise', prompt: '', solution: '' }
    update((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === moduleId ? {
          ...m, lessons: m.lessons.map((l) =>
            l.id === lessonId ? { ...l, exercises: [...l.exercises, ex] } : l
          )
        } : m
      ),
    }))
  }, [update])

  const updateExercise = useCallback((moduleId, lessonId, exerciseId, changes) => {
    update((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === moduleId ? {
          ...m, lessons: m.lessons.map((l) =>
            l.id === lessonId ? {
              ...l, exercises: l.exercises.map((e) =>
                e.id === exerciseId ? { ...e, ...changes } : e
              )
            } : l
          )
        } : m
      ),
    }))
  }, [update])

  const deleteExercise = useCallback((moduleId, lessonId, exerciseId) => {
    update((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === moduleId ? {
          ...m, lessons: m.lessons.map((l) =>
            l.id === lessonId ? { ...l, exercises: l.exercises.filter((e) => e.id !== exerciseId) } : l
          )
        } : m
      ),
    }))
  }, [update])

  // ── Import / Export ───────────────────────────────────────────────────────
  const exportData = useCallback(() => {
    const json = JSON.stringify(data, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `course-archive-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [data])

  const importData = useCallback((file) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target.result)
        if (Array.isArray(imported.modules)) {
          setData(imported)
          writeStorage(imported)
        }
      } catch {}
    }
    reader.readAsText(file)
  }, [])

  return {
    modules: data.modules,
    addModule, updateModule, deleteModule, reorderModules,
    addLesson, updateLesson, deleteLesson,
    addSnippet, updateSnippet, deleteSnippet,
    addExercise, updateExercise, deleteExercise,
    exportData, importData,
  }
}
