import { Bold, Braces, CircleHelp, FileCode2, Heading1, Heading2, Highlighter, ImagePlus, Info, Quote, SeparatorHorizontal } from 'lucide-react'
import { forwardRef, useImperativeHandle, useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { CardBlocks, type BlockAction } from './CardBlocks'
import { editableSlideBody } from '../lib/slides'
import { acceptsImage, saveImage } from '../lib/imageStore'
import type { Layout, Slide } from '../types'

interface Props {
  value: string
  slides: Slide[]
  active: number
  long: boolean
  saved: boolean
  overflow: ReadonlySet<number>
  onChange: (value: string, cursor: number) => void
  onCursor: (cursor: number) => void
  onBlockChange: (index: number, body: string) => void
  onBlockActive: (index: number) => void
  onBlockAction: (action: BlockAction, index: number, to?: number) => void
  onLayout: (index: number, layout: Layout) => void
  onNotice: (message: string, error?: boolean) => void
}

export interface EditorHandle {
  reveal: (index: number, position: number, focus?: boolean) => void
}

const fullSource = -1
const tools = [
  { label: '一级标题', icon: Heading1, prefix: '# ', placeholder: '标题', line: true },
  { label: '二级标题', icon: Heading2, prefix: '## ', placeholder: '小标题', line: true },
  { label: '粗体', icon: Bold, prefix: '**', suffix: '**', placeholder: '重点' },
  { label: '荧光标注', icon: Highlighter, prefix: '==', suffix: '==', placeholder: '高亮文字' },
  { label: '引用', icon: Quote, prefix: '> ', placeholder: '引用文字', line: true },
  { label: '代码块', icon: Braces, prefix: '\x60\x60\x60text\n', suffix: '\n\x60\x60\x60', placeholder: '代码', block: true },
  { label: '插入 Callout', icon: Info, prefix: '> [!TIP]\n> ', placeholder: '写下提示', block: true },
  { label: '插入分页', icon: SeparatorHorizontal, prefix: '---', placeholder: '', block: true },
]

export const MarkdownEditor = forwardRef<EditorHandle, Props>(function MarkdownEditor({
  value, slides, active, long, saved, overflow, onChange, onCursor, onBlockChange, onBlockActive, onBlockAction, onLayout, onNotice,
}, ref) {
  const [mode, setMode] = useState<'blocks' | 'source'>('blocks')
  const fields = useRef(new Map<number, HTMLTextAreaElement>())
  const gutter = useRef<HTMLDivElement>(null)
  const files = useRef<HTMLInputElement>(null)
  const fileTarget = useRef(fullSource)
  const [dragging, setDragging] = useState<number | null>(null)
  const [help, setHelp] = useState(false)
  const [importing, setImporting] = useState(false)
  const dragDepth = useRef(0)
  const importingRef = useRef(false)
  const blockCount = useRef(slides.length)
  blockCount.current = slides.length
  const releaseTab = useRef(false)
  const current = mode === 'blocks' ? active : fullSource

  const syncScroll = () => {
    const field = fields.current.get(fullSource)
    if (field && gutter.current) gutter.current.scrollTop = field.scrollTop
  }

  function reveal(index: number, position: number, focus = true) {
    requestAnimationFrame(() => {
      const field = fields.current.get(index) ?? fields.current.get(fullSource)
      if (!field) return
      if (focus) field.focus({ preventScroll: true })
      if (field === fields.current.get(fullSource)) {
        field.setSelectionRange(position, position)
        const line = field.value.slice(0, position).split('\n').length
        const row = gutter.current?.querySelector<HTMLElement>('[data-line="' + line + '"]')
        if (row) field.scrollTop = Math.max(0, row.offsetTop - 52)
        syncScroll()
      } else if (field.getClientRects().length) {
        const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
        field.closest('.card-block')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion || !focus ? 'instant' : 'smooth' })
      }
    })
  }

  useImperativeHandle(ref, () => ({ reveal }))

  function switchMode(next: typeof mode) {
    if (next === mode) return
    setMode(next)
    reveal(active, slides[active].start)
  }

  function change(index: number, text: string, cursor: number, activate = true) {
    if (index === fullSource) onChange(text, cursor)
    else {
      onBlockChange(index, text)
      if (activate) onBlockActive(index)
    }
  }

  function replace(index: number, start: number, end: number, insertion: string, selectionStart = insertion.length, selectionEnd = selectionStart, focus = true) {
    const field = fields.current.get(index)
    if (!field) return
    const next = field.value.slice(0, start) + insertion + field.value.slice(end)
    const nextStart = start + selectionStart
    const nextEnd = start + selectionEnd
    const scroll = field.scrollTop
    if (focus) field.focus({ preventScroll: true })
    field.setRangeText(insertion, start, end, 'end')
    field.setSelectionRange(nextStart, nextEnd)
    field.scrollTop = scroll
    change(index, next, nextStart, focus)
    requestAnimationFrame(() => {
      if (document.activeElement === field && field.value === next) field.setSelectionRange(nextStart, nextEnd)
    })
  }

  function apply(tool: typeof tools[number]) {
    if (tool.prefix === '---' && mode === 'blocks') {
      onBlockAction('insert', active)
      return
    }
    const field = fields.current.get(current)
    if (!field) return
    const source = field.value
    let { selectionStart: start, selectionEnd: end } = field
    const selected = source.slice(start, end)
    if (tool.line) {
      start = start ? source.lastIndexOf('\n', start - 1) + 1 : 0
      if (end > start && source[end - 1] === '\n') end--
      const lineEnd = source.indexOf('\n', end)
      end = lineEnd < 0 ? source.length : lineEnd
      const lines = source.slice(start, end)
      const input = lines || tool.placeholder
      const insertion = input.split('\n').map((line) => tool.prefix + (tool.prefix.startsWith('#') ? line.replace(/^#{1,6} +/, '') : line)).join('\n')
      replace(current, start, end, insertion, lines ? insertion.length : tool.prefix.length, insertion.length)
    } else if (tool.block) {
      if (tool.prefix === '---') end = start
      const before = start > 0 ? source.slice(0, start).endsWith('\n\n') ? '' : source[start - 1] === '\n' ? '\n' : '\n\n' : ''
      const after = source.slice(end).startsWith('\n\n') ? '' : source[end] === '\n' ? '\n' : '\n\n'
      const contents = tool.prefix === '---' ? '' : selected || tool.placeholder
      const insertion = before + tool.prefix + contents + (tool.suffix ?? '') + after
      const from = before.length + tool.prefix.length
      replace(current, start, end, insertion, contents ? from : insertion.length, contents ? from + contents.length : insertion.length)
    } else {
      const contents = selected || tool.placeholder
      replace(current, start, end, tool.prefix + contents + tool.suffix, tool.prefix.length, tool.prefix.length + contents.length)
    }
  }

  function indent(index: number, event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Escape') {
      releaseTab.current = true
      return
    }
    if (event.key !== 'Tab' || event.ctrlKey || event.metaKey || event.altKey) return
    if (releaseTab.current) {
      releaseTab.current = false
      return
    }
    event.preventDefault()
    const { value: source, selectionStart, selectionEnd } = event.currentTarget
    if (!event.shiftKey && selectionStart === selectionEnd) {
      replace(index, selectionStart, selectionEnd, '  ')
      return
    }
    const start = selectionStart ? source.lastIndexOf('\n', selectionStart - 1) + 1 : 0
    const end = selectionEnd > start && source[selectionEnd - 1] === '\n' ? selectionEnd - 1 : selectionEnd
    const old = source.slice(start, end)
    const updated = old.split('\n').map((line) => event.shiftKey ? line.replace(/^(?: {1,2}|\t)/, '') : '  ' + line).join('\n')
    if (updated === old) return
    if (selectionStart === selectionEnd) replace(index, start, end, updated)
    else replace(index, start, end, updated, 0, updated.length)
  }

  async function importImages(index: number, incoming: File[]) {
    if (importingRef.current) {
      onNotice('正在存入图片，请稍后再试。')
      return
    }
    const images = incoming.filter(acceptsImage)
    if (!images.length) {
      onNotice('请选择浏览器支持的图片文件。', true)
      return
    }
    const target = fields.current.get(index)
    if (!target) return
    const original = target.value
    const count = blockCount.current
    const selection = { start: target.selectionStart, end: target.selectionEnd }
    importingRef.current = true
    setImporting(true)
    try {
      const results = await Promise.allSettled(images.map(saveImage))
      if (!target.isConnected || fields.current.get(index) !== target) return
      if (index !== fullSource && count !== blockCount.current) {
        onNotice('卡片分块已变化，请重新插入图片。', true)
        return
      }
      const tokens = results.flatMap((result, fileIndex) => {
        if (result.status !== 'fulfilled') return []
        const label = images[fileIndex].name.replace(/\.[^.]+$/, '').replace(/[[\]\\\r\n]/g, '') || '图片说明'
        return ['![' + label + '](local-img://' + result.value + ')']
      })
      if (tokens.length) {
        const text = target.value
        const { start, end } = text === original ? selection : { start: target.selectionStart, end: target.selectionEnd }
        const head = text.slice(0, start)
        const tail = text.slice(end)
        const before = !head || head.endsWith('\n\n') ? '' : head.endsWith('\n') ? '\n' : '\n\n'
        const after = tail.startsWith('\n\n') ? '' : !tail || tail.startsWith('\n') ? '\n' : '\n\n'
        replace(index, start, end, before + tokens.join('\n\n') + after, undefined, undefined, document.activeElement === target)
      }
      if (tokens.length !== images.length) onNotice(tokens.length ? '部分图片无法存入，请检查文件格式或本地存储空间。' : '图片无法存入，请检查格式或本地存储空间。', true)
      else onNotice('已插入 ' + tokens.length + ' 张本地图片。')
    } finally {
      importingRef.current = false
      setImporting(false)
    }
  }

  function pickImage(index: number, append = false) {
    const field = fields.current.get(index)
    if (append && field) field.setSelectionRange(field.value.length, field.value.length)
    fileTarget.current = index
    files.current?.click()
  }

  function mediaEvents(index: number) {
    return {
      onDragEnter(event: DragEvent<HTMLDivElement>) {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        dragDepth.current++
        setDragging(index)
      },
      onDragOver(event: DragEvent<HTMLDivElement>) {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      },
      onDragLeave() {
        dragDepth.current = Math.max(0, dragDepth.current - 1)
        if (!dragDepth.current) setDragging(null)
      },
      onDrop(event: DragEvent<HTMLDivElement>) {
        dragDepth.current = 0
        setDragging(null)
        if (!event.dataTransfer.files.length) return
        event.preventDefault()
        void importImages(index, Array.from(event.dataTransfer.files))
      },
    }
  }

  function field(index: number, text: string) {
    return <textarea ref={(node) => {
      if (node) fields.current.set(index, node)
      else fields.current.delete(index)
    }} aria-label={index < 0 ? 'Markdown 文稿' : '卡片 ' + String(index + 1).padStart(2, '0') + ' 内容'}
      spellCheck={false} autoCapitalize="off" value={text} placeholder={index < 0 ? '从一个标题开始…' : '在这张卡片里写 Markdown…'}
      onChange={(event) => change(index, event.target.value, event.target.selectionStart)}
      onSelect={index < 0 ? (event) => onCursor(event.currentTarget.selectionStart) : undefined}
      onScroll={index < 0 ? syncScroll : undefined} onKeyDown={(event) => indent(index, event)}
      onPaste={(event) => {
        const pasted = [...event.clipboardData.items].filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
          .map((item) => item.getAsFile()).filter((item): item is File => !!item)
        if (pasted.length) {
          event.preventDefault()
          void importImages(index, pasted)
        }
      }} />
  }

  const lines = mode === 'source' ? value.split('\n') : []
  const wordCount = value.match(/\p{Script=Han}|(?:(?!\p{Script=Han})[\p{L}\p{N}])+/gu)?.length ?? 0

  return (
    <section className="editor-pane" aria-label="编辑">
      <div className="pane-heading editor-heading">
        <div className="pane-title"><FileCode2 size={17} /><h2>Markdown 编辑器</h2></div>
        <div className="editor-heading-actions">
          <div className="segmented editor-mode" aria-label="编辑模式">
            <button disabled={importing} aria-pressed={mode === 'blocks'} onClick={() => switchMode('blocks')}>卡片分块</button>
            <button disabled={importing} aria-pressed={mode === 'source'} onClick={() => switchMode('source')}>全文源码</button>
          </div>
          <button className="button icon-button" onClick={() => setHelp(!help)} aria-label="Markdown 语法提示" aria-expanded={help} title="Markdown 语法提示"><CircleHelp size={16} /></button>
        </div>
        {help && <div className="popover editor-help">
          <h3>Markdown 语法提示</h3>
          <dl><dt># 标题</dt><dd>一级标题</dd><dt>==文字==</dt><dd>荧光标注</dd><dt>&gt; [!TIP]</dt><dd>提示框</dd><dt>---</dt><dd>在全文源码中开始新卡片</dd></dl>
          <p>按 Tab 缩进。先按 Esc 再按 Tab 可离开编辑器。可粘贴或拖入图片。</p>
        </div>}
      </div>
      <div className="editor-toolbar" role="toolbar" aria-label="Markdown 工具栏">
        {tools.map((tool, index) => <button key={tool.label} className={'button icon-button editor-tool' + ([4, 7].includes(index) ? ' tool-group-start' : '')}
          disabled={importing && tool.prefix === '---'} onMouseDown={(event) => event.preventDefault()} onClick={() => apply(tool)} title={tool.label} aria-label={tool.label}><tool.icon size={17} /></button>)}
        <button className="button icon-button editor-tool" disabled={importing} onMouseDown={(event) => event.preventDefault()} onClick={() => pickImage(current)} title="插入图片" aria-label="插入图片"><ImagePlus size={17} /></button>
        <input ref={files} data-image-input type="file" accept="image/*" multiple hidden onChange={(event) => {
          if (event.target.files?.length) void importImages(fileTarget.current, Array.from(event.target.files))
          event.target.value = ''
        }} />
      </div>
      {mode === 'blocks' ? <CardBlocks slides={slides} active={active} long={long} overflow={overflow} importing={importing}
        onSelect={onBlockActive} onLayout={onLayout} onAction={onBlockAction} onImage={(index) => pickImage(index, true)} renderField={(index) => {
          const text = editableSlideBody(value, slides[index])
          return <div className="block-field" data-value={text} {...mediaEvents(index)}>
            {field(index, text)}
            {dragging === index && <div className="drop-overlay"><ImagePlus size={22} />放开以插入图片</div>}
          </div>
        }} /> : <div className="editor-writing" {...mediaEvents(fullSource)}>
        <div className="editor-gutter" ref={gutter} aria-hidden="true">
          {lines.map((line, index) => <div className="editor-line" data-line={index + 1} key={index}><b>{index + 1}</b><span>{line || ' '}</span></div>)}
        </div>
        {field(fullSource, value)}
        {dragging === fullSource && <div className="drop-overlay"><ImagePlus size={26} />放开以插入本地图片</div>}
      </div>}
      <footer className="editor-footer">
        <span>{wordCount} 字</span><span>{slides.length} 个分块</span>
        <span className={'autosave' + (saved ? '' : ' save-error')}><i />{saved ? '已保存到本地' : '本地保存失败'}</span>
      </footer>
    </section>
  )
})
