import { useRef } from 'react'

const minWidth = 32
const maxWidth = 62
const widthKey = 'kamicard.editor-width'
const clampWidth = (width: number) => Math.max(minWidth, Math.min(maxWidth, width))

export function loadEditorWidth() {
  try {
    const width = Number(localStorage.getItem(widthKey))
    if (width >= minWidth && width <= maxWidth) return width
  } catch {
    // 禁用存储时仍可在当前会话调整宽度。
  }
  return 46
}

export function WorkspaceSplitter({ width, onChange }: { width: number; onChange: (width: number) => void }) {
  const dragging = useRef(false)

  function resize(value: number) {
    const next = clampWidth(Math.round(value * 10) / 10)
    onChange(next)
    try { localStorage.setItem(widthKey, String(next)) } catch { /* 本地存储不可用 */ }
  }

  return <div className="workspace-splitter" role="separator" tabIndex={0} aria-label="调整编辑区宽度" aria-orientation="vertical"
    aria-valuemin={minWidth} aria-valuemax={maxWidth} aria-valuenow={width}
    onPointerDown={(event) => {
      if (event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      dragging.current = true
    }}
    onPointerMove={(event) => {
      if (!dragging.current) return
      const bounds = event.currentTarget.parentElement?.getBoundingClientRect()
      if (bounds) resize((event.clientX - bounds.left) / bounds.width * 100)
    }}
    onLostPointerCapture={() => { dragging.current = false }}
    onKeyDown={(event) => {
      const next = { ArrowLeft: width - 2, ArrowRight: width + 2, Home: minWidth, End: maxWidth }[event.key]
      if (next === undefined) return
      event.preventDefault()
      resize(next)
    }} />
}
