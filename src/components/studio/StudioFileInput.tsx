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
 * A visible button opens the picker. The input stays in the document without
 * display:none — Safari will not open a file dialog for a hidden input, and
 * it also ignores the styled native Browse button inside studio forms.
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
      <StudioButton type="button" variant="secondary" disabled={disabled} onClick={() => localRef.current?.click()}>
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
        onChange={onChange}
      />
    </div>
  )
})
