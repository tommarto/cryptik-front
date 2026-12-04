import type { ReactNode } from 'react'

export function ToggleChip({
  icon,
  label,
  checked,
  disabled = false,
  title,
  onChange,
}: {
  icon: ReactNode
  label: string
  checked: boolean
  disabled?: boolean
  title?: string
  onChange: (checked: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      title={title}
      onClick={() => onChange(!checked)}
      className={`flex h-8 items-center gap-2 rounded-lg px-3 text-xs font-medium ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        checked
          ? 'bg-indigo-600/15 text-indigo-300 ring-indigo-500/30'
          : 'bg-slate-800 text-slate-300 ring-slate-700 hover:bg-slate-700'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}
