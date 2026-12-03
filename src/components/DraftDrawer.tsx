import { ArrowDownToLine, Copy, FileText, FolderOpen, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { templates, type Template } from '../data/templates'
import type { Draft } from '../types'

interface Props {
  drafts: Draft[]
  activeId: string
  open: boolean
  onClose: () => void
  onSelect: (id: string) => void
  onNew: (template?: Template) => void
  onDuplicate: (draft: Draft) => void
  onRename: (draft: Draft, title: string) => void
  onDelete: (draft: Draft) => void
  onImport: (file: File) => void
  onExport: (draft: Draft) => void
}

export function DraftDrawer({ drafts, activeId, open, onClose, onSelect, onNew, onDuplicate, onRename, onDelete, onImport, onExport }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [title, setTitle] = useState('')

  useEffect(() => {
    const surface = dialog.current
    if (open && !surface?.open) surface?.showModal()
    if (!open && surface?.open) surface.close()
    if (!open) { setDeleting(null); setRenaming(null) }
  }, [open])

  return <dialog className="draft-drawer" ref={dialog} aria-labelledby="draft-dialog-title"
    onCancel={(event) => { event.preventDefault(); onClose() }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <div className="drawer-body">
      <header className="pane-heading"><div className="pane-title"><FolderOpen size={19} /><h2 id="draft-dialog-title">草稿与模板</h2></div>
        <button className="button icon-button" aria-label="关闭草稿抽屉" onClick={onClose}><X size={19} /></button></header>
      <div className="drawer-scroll">
        <div className="drawer-actions">
          <button className="button button-primary" onClick={() => onNew()}><Plus size={17} />新建草稿</button>
          <button className="button button-outline" onClick={() => input.current?.click()}><Upload size={16} />导入 .md</button>
          <input ref={input} type="file" accept=".md,.markdown,text/markdown" hidden onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) onImport(file)
            event.target.value = ''
          }} />
        </div>
        <section className="drawer-section">
          <h3>本地草稿 <span>{drafts.length}</span></h3>
          <div className="draft-list">
            {[...drafts].sort((a, b) => b.updatedAt - a.updatedAt).map((draft) => <div className="draft-row" key={draft.id} data-active={draft.id === activeId}>
              {renaming === draft.id ? <form className="rename-form" onSubmit={(event) => { event.preventDefault(); onRename(draft, title); setRenaming(null) }}>
                <input autoFocus aria-label="重命名草稿" maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} />
                <button className="button button-primary">保存</button><button className="button" type="button" onClick={() => setRenaming(null)}>取消</button>
              </form> : <>
                <button className="draft-item-title" onClick={() => onSelect(draft.id)}><FileText size={16} /><span><strong>{draft.title.trim() || '未命名草稿'}</strong><small>{draft.updatedAt ? new Date(draft.updatedAt).toLocaleDateString('zh-CN') : '本地草稿'}</small></span></button>
                <div className="draft-item-actions">
                  <button className="button icon-button" title="重命名草稿" aria-label={'重命名 ' + draft.title} onClick={() => { setTitle(draft.title); setRenaming(draft.id) }}><Pencil size={14} /></button>
                  <button className="button icon-button" title="复制草稿" aria-label={'复制 ' + draft.title} onClick={() => onDuplicate(draft)}><Copy size={14} /></button>
                  <button className="button icon-button" title="导出 .md" aria-label={'导出 ' + draft.title + ' Markdown'} onClick={() => onExport(draft)}><ArrowDownToLine size={15} /></button>
                  <button className="button icon-button danger-icon" title="删除草稿" aria-label={'删除 ' + draft.title} onClick={() => setDeleting(draft.id)}><Trash2 size={14} /></button>
                </div>
              </>}
              {deleting === draft.id && <div className="delete-confirm"><span>删除此草稿？</span><button className="button danger-button" onClick={() => { setDeleting(null); onDelete(draft) }}>确认删除</button><button className="button" onClick={() => setDeleting(null)}>取消</button></div>}
            </div>)}
          </div>
        </section>
        <section className="drawer-section">
          <h3>起步模板</h3>
          <div className="template-list">
            {templates.map((template) => <button key={template.title} className="template-item" onClick={() => onNew(template)}>
              <span><strong>{template.title}</strong><small>{template.description}</small></span><Plus size={16} />
            </button>)}
          </div>
        </section>
      </div>
    </div>
  </dialog>
}
