import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { mockFetch } from './test-utils'

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.pushState({}, '', '/')
})

describe('App', () => {
  it('routes a section URL to its page', async () => {
    mockFetch({ 'GET /organizations': { body: [] } })
    window.history.pushState({}, '', '/organizations')
    render(<App />)
    expect(
      await screen.findByRole('heading', { name: 'Organizations', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
  })

  it('says when a page does not exist', () => {
    mockFetch({})
    window.history.pushState({}, '', '/nowhere')
    render(<App />)
    expect(screen.getByText('This page does not exist.')).toBeInTheDocument()
  })
})
