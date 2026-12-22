import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { StudioFileInput } from '@/components/studio/StudioFileInput'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('StudioFileInput', () => {
  it('Browse is a file input the user can activate', () => {
    const onFile = vi.fn()
    render(createElement(StudioFileInput, { onFile }))

    const input = screen.getByLabelText('Browse') as HTMLInputElement
    expect(input.type).toBe('file')
    expect(input.hasAttribute('hidden')).toBe(false)
    expect(input.disabled).toBe(false)

    const file = new File(['photo'], 'hallesches-tor.jpg', { type: 'image/jpeg' })
    fireEvent.change(input, { target: { files: [file] } })
    expect(onFile).toHaveBeenCalledWith(file)
  })
})
