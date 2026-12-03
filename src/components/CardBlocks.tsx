import { ArrowDown, ArrowUp, ChevronDown, Copy, GripVertical, ImagePlus, Info, Plus, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { layouts } from '../data/presets'
import type { Layout, Slide } from '../types'

export type BlockAction = 'insert' | 'duplicate' | 'delete' | 'move'

interface Props {
  slides: Slide[]
  active: number
  long: boolean
  overflow: ReadonlySet<number>
  importing: boolean
  renderField: (index: number) => ReactNode
  onSelect: (index: number) => void
  onLayout: (index: number, layout: Layout) => void
  onAction: (action: BlockAction, index: number, to?: number) => void
  onImage: (index: number) => void
}

const cardDragType = 'application/x-kamicard-block'

export function CardBlocks({ slides, active, long, overflow, importing, renderField, onSelect, onLayout, onAction, onImage }: Props) {
  const [dragging, setDragging] = useState<number | null>(null)
  const [destination, setDestination] = useState<number | null>(null)

  function endDrag() {
    setDragging(null)
    setDestination(null)
  }

  return <div className="card-blocks">
    {long && <p className="long-mode-note"><Info size={15} />当前为自适应长图，所有分块会按顺序合成一张卡片。</p>}
    {slides.map((slide, index) => {
      const number = String(index + 1).padStart(2, '0')
      return <div className="card-block-row" key={index}>
        <section className="card-block" data-active={active === index} data-drop-target={destination === index}
          aria-label={'卡片 ' + number} onFocusCapture={() => onSelect(index)} onClick={(event) => {
            if (!(event.target as Element).closest('button, select')) onSelect(index)
          }}
          onDragOver={(event) => {
            if (importing || dragging === null || !event.dataTransfer.types.includes(cardDragType)) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            setDestination(index)
          }}
          onDrop={(event) => {
            if (importing || dragging === null || !event.dataTransfer.types.includes(cardDragType)) return
            event.preventDefault()
            onAction('move', dragging, index)
            endDrag()
          }}>
          <header className="card-block-header">
            <span className="card-drag-handle" title="拖动卡片排序" draggable={!importing} aria-hidden="true" onDragStart={(event) => {
              event.dataTransfer.setData(cardDragType, String(index))
              event.dataTransfer.effectAllowed = 'move'
              setDragging(index)
            }} onDragEnd={endDrag}><GripVertical size={17} /></span>
            <span className="block-number">{number}</span>
            <label className="select-box layout-select">
              <select aria-label={'卡片 ' + number + ' 版式'} value={slide.layout} onChange={(event) => onLayout(index, event.target.value as Layout)}>
                {(Object.keys(layouts) as Layout[]).map((key) => <option key={key} value={key}>{layouts[key]}</option>)}
              </select><ChevronDown size={12} />
            </label>
            {overflow.has(index) && <span className="block-overflow" role="img" aria-label="内容超出画幅" title="内容超出画幅" />}
            <div className="block-actions">
              <button className="button icon-button" aria-label={'上移卡片 ' + number} title="上移卡片" disabled={importing || index === 0} onClick={() => onAction('move', index, index - 1)}><ArrowUp size={15} /></button>
              <button className="button icon-button" aria-label={'下移卡片 ' + number} title="下移卡片" disabled={importing || index === slides.length - 1} onClick={() => onAction('move', index, index + 1)}><ArrowDown size={15} /></button>
              <button className="button icon-button" aria-label={'复制卡片 ' + number} title="复制卡片" disabled={importing} onClick={() => onAction('duplicate', index)}><Copy size={14} /></button>
              <button className="button icon-button" aria-label={'为卡片 ' + number + ' 插入图片'} title="插入图片" disabled={importing} onClick={() => onImage(index)}><ImagePlus size={16} /></button>
              <button className="button icon-button danger-icon" aria-label={'删除卡片 ' + number} title="删除卡片" disabled={importing || slides.length === 1} onClick={() => onAction('delete', index)}><Trash2 size={15} /></button>
            </div>
          </header>
          {renderField(index)}
        </section>
        {index < slides.length - 1 && <button className="insert-card-between" aria-label={'在卡片 ' + number + ' 后添加新卡片'} title="在下方添加新卡片" disabled={importing} onClick={() => onAction('insert', index)}><Plus size={14} /></button>}
      </div>
    })}
    <button className="button add-card" disabled={importing} onClick={() => onAction('insert', slides.length - 1)}><Plus size={17} />添加新卡片</button>
  </div>
}
