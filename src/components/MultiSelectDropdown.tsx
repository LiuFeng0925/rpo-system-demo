import React, { useEffect, useMemo, useRef, useState } from 'react'

interface MultiSelectOption {
  value: string
  label: string
  disabled?: boolean
}

interface Props {
  options: MultiSelectOption[]
  selectedValues: string[]
  onChange: (values: string[]) => void
  placeholder?: string
  disabled?: boolean
}

const MultiSelectDropdown: React.FC<Props> = ({
  options,
  selectedValues,
  onChange,
  placeholder = '请选择',
  disabled = false,
}) => {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return undefined

    const handleClickOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    window.addEventListener('mousedown', handleClickOutside)
    return () => window.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues])

  const summary = useMemo(() => {
    const selectedLabels = options.filter(option => selectedSet.has(option.value)).map(option => option.label)
    if (selectedLabels.length === 0) return placeholder
    if (selectedLabels.length <= 2) return selectedLabels.join('、')
    return `${selectedLabels.slice(0, 2).join('、')} +${selectedLabels.length - 2}`
  }, [options, placeholder, selectedSet])

  const toggleValue = (value: string) => {
    if (disabled) return
    onChange(
      selectedSet.has(value)
        ? selectedValues.filter(item => item !== value)
        : [...selectedValues, value],
    )
  }

  return (
    <div ref={rootRef} className="multi-select">
      <button
        type="button"
        className="select multi-select-trigger"
        disabled={disabled}
        onClick={() => setOpen(current => !current)}
        title={summary}
      >
        <span className={`multi-select-summary ${selectedValues.length === 0 ? 'is-placeholder' : ''}`}>{summary}</span>
      </button>

      {open && (
        <div className="multi-select-menu">
          {options.length === 0 ? (
            <div className="multi-select-empty">暂无可选项</div>
          ) : (
            options.map(option => (
              <label key={option.value} className={`multi-select-option ${option.disabled ? 'is-disabled' : ''}`}>
                <input
                  type="checkbox"
                  checked={selectedSet.has(option.value)}
                  disabled={option.disabled}
                  onChange={() => toggleValue(option.value)}
                />
                <span>{option.label}</span>
              </label>
            ))
          )}
        </div>
      )}
    </div>
  )
}

export default MultiSelectDropdown
