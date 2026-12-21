'use client'

import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'

export type StudioButtonVariant = 'primary' | 'secondary' | 'subtle' | 'danger'
export type StudioButtonSize = 'default' | 'small'

type Shared = {
  variant?: StudioButtonVariant
  size?: StudioButtonSize
  loading?: boolean
  pressed?: boolean
  className?: string
  children: ReactNode
}

type ButtonProps = Shared &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined
  }

type LinkProps = Shared &
  AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string
  }

function classNameFor(props: Shared): string {
  return [
    'studio-button',
    `studio-button--${props.variant ?? 'secondary'}`,
    `studio-button--${props.size ?? 'default'}`,
    props.loading ? 'studio-button--loading' : '',
    props.pressed ? 'studio-button--pressed' : '',
    props.className ?? '',
  ]
    .filter(Boolean)
    .join(' ')
}

export function StudioButton(props: ButtonProps | LinkProps) {
  const className = classNameFor(props)
  const spinner = props.loading ? <span className="studio-spinner" aria-hidden="true" /> : null

  if (typeof props.href === 'string') {
    const { variant: _variant, size: _size, loading, pressed: _pressed, className: _className, children, href, ...rest } =
      props
    return (
      <a {...rest} href={href} className={className} aria-busy={loading || undefined}>
        {spinner}
        {children}
      </a>
    )
  }

  const {
    variant: _variant,
    size: _size,
    loading,
    pressed: _pressed,
    className: _className,
    children,
    disabled,
    type = 'button',
    ...rest
  } = props
  return (
    <button
      {...rest}
      type={type}
      className={className}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {spinner}
      {children}
    </button>
  )
}
