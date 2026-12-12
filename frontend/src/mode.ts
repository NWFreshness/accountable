import { useEffect, useState } from 'react'

/** Light, Dark or System, kept in this browser only (spec R34–R36, decision 16). */
export type Theme = 'light' | 'dark' | 'system'
type Mode = 'light' | 'dark'

// index.html reads the same key, query and attribute before the first paint; keep the two in step.
const KEY = 'accountable-mode'
const DARK = '(prefers-color-scheme: dark)'

export function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // Storage blocked: the theme still switches, it is just not remembered.
  }
}

const deviceMode = (): Mode => (matchMedia(DARK).matches ? 'dark' : 'light')

/** The chosen theme, a setter that saves it, and the mode it resolves to, applied to <html>. */
export function useTheme() {
  const [theme, setChoice] = useState<Theme>(readTheme)
  const [device, setDevice] = useState<Mode>(deviceMode)

  useEffect(() => {
    const query = matchMedia(DARK)
    const onChange = () => setDevice(query.matches ? 'dark' : 'light')
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const mode = theme === 'system' ? device : theme
  useEffect(() => {
    if (mode === 'dark') document.documentElement.dataset.mode = 'dark'
    else delete document.documentElement.dataset.mode
  }, [mode])

  const setTheme = (next: Theme) => {
    saveTheme(next)
    setChoice(next)
  }
  return { theme, setTheme, mode }
}
