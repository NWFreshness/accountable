/** Light or dark mode, kept in this browser only (spec R34–R36, decision 16). */
export type Mode = 'light' | 'dark'

// index.html reads the same key and attribute before the first paint; keep the two in step.
const KEY = 'accountable-mode'

export function readMode(): Mode {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function saveMode(mode: Mode) {
  try {
    localStorage.setItem(KEY, mode)
  } catch {
    // Storage blocked: the mode still switches, it is just not remembered.
  }
}

export function applyMode(mode: Mode) {
  if (mode === 'dark') document.documentElement.dataset.mode = 'dark'
  else delete document.documentElement.dataset.mode
}
