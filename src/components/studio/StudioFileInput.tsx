'use client'

import { forwardRef, useRef, type ChangeEvent, type Ref } from 'react'

import { StudioButton } from '@/components/studio/StudioButton'

type StudioFileInputProps = {
  label?: string
  accept?: string
  capture?: 'user' | 'environment'
  disabled?: boolean
  id?: string
  onFile: (file: File | null) => void
}

function assignRef(ref: Ref<HTMLInputElement> | undefined, node: HTMLInputElement | null) {
  if (!ref) return
  if (typeof ref === 'function') ref(node)
  else ref.current = node
}

/**
 * The file input sits on top of the visible button, fully sized and transparent.
 * A click lands on the input itself. Safari will not open a picker for a clipped
 * 1px input, even when a button calls input.click() in the same gesture.
 */
export const StudioFileInput = forwardRef<HTMLInputElement, StudioFileInputProps>(function StudioFileInput(
  { label = 'Browse', accept, capture, disabled, id, onFile },
  ref,
) {
  const localRef = useRef<HTMLInputElement | null>(null)

  function setNode(node: HTMLInputElement | null) {
    localRef.current = node
    assignRef(ref, node)
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null
    onFile(file)
    event.currentTarget.value = ''
  }

  return (
    <div className="studio-file-input">
      <StudioButton type="button" variant="secondary" disabled={disabled} tabIndex={-1} aria-hidden="true">
        {label}
      </StudioButton>
      <input
        ref={setNode}
        id={id}
        className="studio-file-input__control"
        type="file"
        accept={accept}
        capture={capture}
        disabled={disabled}
        aria-label={label}
        onChange={onChange}
      />
    </div>
  )
})
