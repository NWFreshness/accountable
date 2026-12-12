import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readTheme, saveTheme, useTheme } from './mode'
import { fakeDevice } from './test-utils'

const html = document.documentElement

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  delete html.dataset.mode
})

describe('readTheme and saveTheme', () => {
  it.each(['light', 'dark', 'system'] as const)('saves and reads %s', (theme) => {
    saveTheme(theme)
    expect(localStorage.getItem('accountable-mode')).toBe(theme)
    expect(readTheme()).toBe(theme)
  })

  it('is system when nothing is saved', () => {
    expect(readTheme()).toBe('system')
  })

  it('is system for a value it does not recognise', () => {
    localStorage.setItem('accountable-mode', 'blue')
    expect(readTheme()).toBe('system')
  })

  it('is system when localStorage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readTheme()).toBe('system')
  })

  it('keeps a light or dark choice saved before System existed', () => {
    localStorage.setItem('accountable-mode', 'dark')
    expect(readTheme()).toBe('dark')
    localStorage.setItem('accountable-mode', 'light')
    expect(readTheme()).toBe('light')
  })

  it('does not fail when localStorage cannot be written', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => saveTheme('dark')).not.toThrow()
  })
})

describe('useTheme', () => {
  it('in System follows the device, and its change event', () => {
    const device = fakeDevice(true)
    const { result } = renderHook(() => useTheme())
    expect(result.current.theme).toBe('system')
    expect(result.current.mode).toBe('dark')
    expect(html).toHaveAttribute('data-mode', 'dark')
    act(() => device.set(false))
    expect(result.current.mode).toBe('light')
    expect(html).not.toHaveAttribute('data-mode')
  })

  it('applies and saves a choice, which then ignores the device', () => {
    const device = fakeDevice(false)
    const { result } = renderHook(() => useTheme())
    act(() => result.current.setTheme('dark'))
    expect(localStorage.getItem('accountable-mode')).toBe('dark')
    expect(html).toHaveAttribute('data-mode', 'dark')
    act(() => device.set(false))
    expect(result.current.mode).toBe('dark')
    act(() => result.current.setTheme('light'))
    expect(html).not.toHaveAttribute('data-mode')
  })

  it('stops listening to the device when unmounted', () => {
    const device = fakeDevice(false)
    const { unmount } = renderHook(() => useTheme())
    expect(device.listeners.size).toBe(1)
    unmount()
    expect(device.listeners.size).toBe(0)
  })
})
