import { useState, useCallback } from 'react'

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw !== null ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
}

export function useLocalStorage(key, fallback) {
  const [value, setValue] = useState(() => readStorage(key, fallback))
  const set = useCallback((updater) => {
    setValue((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      writeStorage(key, next)
      return next
    })
  }, [key])
  return [value, set]
}

// Set-based favorites stored as array in localStorage
export function useFavorites() {
  const [arr, setArr] = useLocalStorage('catalog-favorites-v1', [])
  const favorites = new Set(arr)

  const toggleFavorite = useCallback((path) => {
    setArr((prev) => {
      const set = new Set(prev)
      if (set.has(path)) set.delete(path)
      else set.add(path)
      return [...set]
    })
  }, [setArr])

  return { favorites, toggleFavorite }
}

// Array of recently navigated types (last N)
export function useRecents(limit = 15) {
  const [recents, setRecents] = useLocalStorage('catalog-recents-v1', [])

  const addRecent = useCallback(({ section, group, type, label }) => {
    setRecents((prev) => {
      const key = `${section}/${group}/${type}`
      const filtered = prev.filter((r) => `${r.section}/${r.group}/${r.type}` !== key)
      return [{ section, group, type, label }, ...filtered].slice(0, limit)
    })
  }, [setRecents, limit])

  const removeRecent = useCallback((section, group, type) => {
    setRecents((prev) => prev.filter((r) => !(r.section === section && r.group === group && r.type === type)))
  }, [setRecents])

  const clearRecents = useCallback(() => setRecents([]), [setRecents])

  return { recents, addRecent, removeRecent, clearRecents }
}

// Global dark mode preference (initial state for new component cards)
export function useDarkPreference() {
  return useLocalStorage('catalog-dark-pref-v1', false)
}

// Per-component notes stored as { [path]: string }
export function useNotes() {
  const [notes, setNotes] = useLocalStorage('catalog-notes-v1', {})
  const setNote = useCallback((path, text) => {
    setNotes((prev) => {
      const next = { ...prev }
      if (text) next[path] = text
      else delete next[path]
      return next
    })
  }, [setNotes])
  return { notes, setNote }
}

// Custom collections stored as [{ id, name, componentPaths[] }]
export function useCollections() {
  return useLocalStorage('catalog-collections-v1', [])
}

// Color presets for component preview backgrounds
export function useColorPresets() {
  return useLocalStorage('catalog-color-presets-v1', ['#f1f5f9', '#1e293b', '#fef3c7', '#f0fdf4'])
}

// Tutorial lesson progress stored as array of "sectionId.lessonId" strings
export function useTutorialProgress() {
  return useLocalStorage('catalog-tutorial-progress-v1', [])
}
