import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { StudioFileInput } from '@/components/studio/StudioFileInput'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('StudioFileInput', () => {
  it('Browse triggers the file input', () => {
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
    render(createElement(StudioFileInput, { onFile: () => {} }))

    const input = document.querySelector('input[type="file"]')
    expect(input).toBeTruthy()
    expect(input?.hasAttribute('hidden')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Browse' }))
    expect(click).toHaveBeenCalled()
  })
})
