import { FileText, FolderOpen, Pencil, Undo2, WandSparkles } from 'lucide-react'
import type { ChangeEvent } from 'react'
import { ExportMenu, type ExportActions } from './ExportMenu'
import type { Draft, Settings } from '../types'

interface Props extends ExportActions {
  draft: Draft
  onTitle: (title: string) => void
  onDrafts: () => void
  onPaginate: () => void
  onUndo?: () => void
  onSettings: (settings: Partial<Settings>) => void
  busy: boolean
  paginating: boolean
}

export function HeaderBar({ draft, onTitle, onDrafts, onPaginate, onUndo, onSettings, busy, paginating, ...actions }: Props) {
  return (
    <header className="top-bar">
      <div className="top-identity">
        <div className="brand">
          <div className="brand-mark"><FileText size={19} strokeWidth={1.65} aria-hidden="true" /></div>
          <span className="brand-title">紙箋</span>
          <span className="brand-latin">KamiCard</span>
        </div>
        <span className="top-divider" />
        <button className="button drafts-trigger" onClick={onDrafts} title="打开草稿抽屉" aria-label="草稿">
          <FolderOpen size={17} /><span>草稿</span>
        </button>
        <label className="draft-title">
          <input
            aria-label="当前草稿标题" value={draft.title} maxLength={100} placeholder="未命名草稿"
            onChange={(event: ChangeEvent<HTMLInputElement>) => onTitle(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
          />
          <Pencil size={13} aria-hidden="true" />
        </label>
      </div>
      <div className="top-actions">
        <button title="一键自动分页" aria-label="一键自动分页" className="button button-outline paginate-button" disabled={busy}
          onClick={onPaginate}><WandSparkles size={16} /><span>{paginating ? '正在分页…' : '一键自动分页'}</span></button>
        {onUndo && <button className="button icon-button" aria-label="撤销最近的自动分页" title="撤销自动分页" onClick={onUndo}><Undo2 size={16} /></button>}
        <span className="top-divider action-divider" />
        <ExportMenu settings={draft.settings} onSettings={onSettings} disabled={busy} {...actions} />
      </div>
    </header>
  )
}
