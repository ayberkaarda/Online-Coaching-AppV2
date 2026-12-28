// Shared class lists for buttons and fields. 44px tall, labels wrap
// instead of being cut, filled means `brand`.

const BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 text-base leading-tight font-bold transition-transform duration-fast active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50'

export const buttonPrimary = `${BUTTON} bg-brand text-brand-fg hover:bg-brand/90`
export const buttonOutline = `${BUTTON} border border-border-control bg-surface text-fg hover:bg-surface-sunken`
export const buttonQuiet = `${BUTTON} text-accent hover:bg-accent-soft`
export const buttonDanger = `${BUTTON} border border-danger bg-surface text-danger hover:bg-danger/10`
export const buttonDangerFilled = `${BUTTON} bg-danger text-surface hover:bg-danger/90`

export const field =
  'min-h-11 w-full rounded-control border border-border-control bg-surface px-3 py-2.5 text-base text-fg'
export const fieldLabel = 'mb-1.5 block text-sm font-bold text-fg'
