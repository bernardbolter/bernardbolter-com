import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { StudioButton } from '@/components/studio/StudioButton'

afterEach(() => {
  cleanup()
})

describe('StudioButton', () => {
  it('defaults to type button and calls onClick', () => {
    const onClick = vi.fn()
    render(createElement(StudioButton, { onClick }, 'Go'))
    const button = screen.getByRole('button', { name: 'Go' })
    expect(button.getAttribute('type')).toBe('button')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('keeps an explicit submit type', () => {
    render(createElement(StudioButton, { type: 'submit' }, 'Save'))
    expect(screen.getByRole('button', { name: 'Save' }).getAttribute('type')).toBe('submit')
  })
})
