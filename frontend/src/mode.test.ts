import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyMode, readMode, saveMode } from './mode'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  delete document.documentElement.dataset.mode
})

describe('mode', () => {
  it('is light when nothing is saved', () => {
    expect(readMode()).toBe('light')
  })

  it('is dark when dark is saved', () => {
    localStorage.setItem('accountable-mode', 'dark')
    expect(readMode()).toBe('dark')
  })

  it('is light for a value it does not recognise', () => {
    localStorage.setItem('accountable-mode', 'blue')
    expect(readMode()).toBe('light')
  })

  it('is light when localStorage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readMode()).toBe('light')
  })

  it('saves the choice under accountable-mode', () => {
    saveMode('dark')
    expect(localStorage.getItem('accountable-mode')).toBe('dark')
  })

  it('does not fail when localStorage cannot be written', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => saveMode('dark')).not.toThrow()
  })

  it('sets data-mode on <html> for dark and removes it for light', () => {
    applyMode('dark')
    expect(document.documentElement).toHaveAttribute('data-mode', 'dark')
    applyMode('light')
    expect(document.documentElement).not.toHaveAttribute('data-mode')
  })
})
