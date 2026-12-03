import { Archive, ChevronDown, Clipboard, Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Settings } from '../types'

export interface ExportActions {
  onCopy: () => void
  onDownload: () => void
  onZip: () => void
  progress: string
}

interface Props extends ExportActions {
  settings: Settings
  onSettings: (patch: Partial<Settings>) => void
  disabled: boolean
}

export function ExportMenu({ settings, onSettings, disabled, onCopy, onDownload, onZip, progress }: Props) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <>
      <button className="button icon-button top-copy" onClick={onCopy} disabled={disabled} title="复制当前卡片" aria-label="复制当前卡片"><Clipboard size={17} /></button>
      <button className="button button-outline zip-button" onClick={onZip} disabled={disabled} title="全部打包下载 ZIP" aria-label={progress ? '正在打包 ' + progress : '全部打包下载 ZIP'}><Archive size={16} /><span className={progress ? 'export-progress' : undefined}>{progress || '打包 ZIP'}</span></button>
      <div className="export-control" ref={menu}>
        <div className="split-button">
          <button className="button button-primary export-download" onClick={onDownload} disabled={disabled} title="下载当前卡片" aria-label="下载当前卡片"><Download size={16} /><span>导出图片</span></button>
          <button className="button button-primary export-select" ref={trigger} onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="export-popover" aria-label="导出设置" title="导出设置"><ChevronDown size={15} /></button>
        </div>
        {open && <div className="popover export-popover" id="export-popover">
          <h2>导出设置</h2>
          <div className="popover-field"><span>图片格式</span><div className="segmented">
            <button aria-pressed={settings.format === 'png'} onClick={() => onSettings({ format: 'png' })}>PNG</button>
            <button aria-pressed={settings.format === 'jpeg'} onClick={() => onSettings({ format: 'jpeg' })}>JPEG</button>
          </div></div>
          <div className="popover-field"><span>分辨率</span><div className="segmented">
            <button aria-pressed={settings.scale === 2} onClick={() => onSettings({ scale: 2 })}>2×</button>
            <button aria-pressed={settings.scale === 3} onClick={() => onSettings({ scale: 3 })}>3×</button>
          </div></div>
        </div>}
      </div>
    </>
  )
}
