import { Eye, PencilLine, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { BlockAction } from './components/CardBlocks'
import { CardOverflow } from './components/CardOverflow'
import { DraftDrawer } from './components/DraftDrawer'
import { HeaderBar } from './components/HeaderBar'
import { MarkdownEditor, type EditorHandle } from './components/MarkdownEditor'
import { PreviewCanvas } from './components/PreviewCanvas'
import { StylePanel } from './components/StylePanel'
import { Toast, type ToastMessage } from './components/Toast'
import { loadEditorWidth, WorkspaceSplitter } from './components/WorkspaceSplitter'
import type { CardProps } from './components/CardView'
import type { Template } from './data/templates'
import { cardOverflows, createCardSurface, waitForCard } from './lib/cardSurface'
import { createDraft, downloadFile, fileTitle, loadStudio, saveStudio } from './lib/drafts'
import { cardFilename, copyPng, exportCard, exportZip } from './lib/exporter'
import { cachedImages, imageIds, loadImages } from './lib/imageStore'
import { md, type MarkdownEnv } from './lib/markdown'
import { autoPaginate } from './lib/pagination'
import { deleteSlide, duplicateSlide, insertSlideAfter, longMarkdown, moveSlide, resolveLayout, setSlideLayout, slideAt, splitSlides, updateSlideBody } from './lib/slides'
import type { Draft, Layout, Settings, ViewMode } from './types'

interface PaginationUndo {
  id: string
  before: string
  after: string
  beforeAspect: Settings['aspect']
  afterAspect: Settings['aspect']
}

const mobileTabs = [
  { id: 'editor', label: '编辑', icon: PencilLine },
  { id: 'preview', label: '预览', icon: Eye },
  { id: 'style', label: '样式', icon: SlidersHorizontal },
] as const
const mobileViewport = '(max-width: 1023px)'

export default function App() {
  const [studio, setStudio] = useState(loadStudio)
  const draft = studio.drafts.find(({ id }) => id === studio.activeId) ?? studio.drafts[0]
  const latestDraft = useRef(draft)
  latestDraft.current = draft
  const [saved, setSaved] = useState(true)
  const [drawer, setDrawer] = useState(false)
  const [inspector, setInspector] = useState(false)
  const appearance = useRef<HTMLDialogElement>(null)
  const [editorWidth, setEditorWidth] = useState(loadEditorWidth)
  const [overflow, setOverflow] = useState<ReadonlySet<number>>(() => new Set())
  const [tab, setTab] = useState<(typeof mobileTabs)[number]['id']>('editor')
  const [mobile, setMobile] = useState(() => matchMedia(mobileViewport).matches)
  const [view, setView] = useState<ViewMode>('focus')
  const [active, setActive] = useState(0)
  const [task, setTask] = useState<'paginate' | 'copy' | 'download' | 'zip' | null>(null)
  const taskRef = useRef(false)
  const [progress, setProgress] = useState('')
  const [message, setMessage] = useState<ToastMessage | null>(null)
  const [undo, setUndo] = useState<PaginationUndo | null>(null)
  const [loadedImages, setLoadedImages] = useState<Record<string, string>>({})
  const editor = useRef<EditorHandle>(null)

  const slides = useMemo(() => splitSlides(draft.markdown), [draft.markdown])
  const continuous = useMemo(() => longMarkdown(draft.markdown), [draft.markdown])
  const references = useMemo(() => {
    const env: MarkdownEnv = {}
    md.parse(continuous, env)
    return env.references
  }, [continuous])
  const imageKey = imageIds(draft.markdown).join(' ')
  const ids = useMemo(() => imageKey ? imageKey.split(' ') : [], [imageKey])
  const env = useMemo(() => ({ images: { ...loadedImages, ...cachedImages(ids) }, references }), [ids, loadedImages, references])
  const isLong = draft.settings.aspect === 'long-vertical'
  const cards = useMemo<CardProps[]>(() => {
    const sources = isLong ? [{ ...slides[0], markdown: continuous }] : slides
    return sources.map((slide, index) => ({
      markdown: slide.markdown,
      layout: resolveLayout(slide, index, isLong),
      settings: draft.settings,
      index,
      total: sources.length,
      env,
    }))
  }, [continuous, slides, isLong, draft.settings, env])
  const activeBlock = Math.min(active, slides.length - 1)
  const current = isLong ? 0 : activeBlock
  const canUndo = !!undo && undo.id === draft.id && undo.after === draft.markdown
  const updateOverflow = useCallback((indices: Set<number>) => {
    setOverflow((old) => old.size === indices.size && [...indices].every((index) => old.has(index)) ? old : indices)
  }, [])

  useLayoutEffect(() => {
    const dialog = appearance.current
    if (inspector && !mobile && !dialog?.open) dialog?.showModal()
    if ((!inspector || mobile) && dialog?.open) dialog.close()
  }, [inspector, mobile])

  useEffect(() => {
    const media = matchMedia(mobileViewport)
    const update = () => setMobile(media.matches)
    media.addEventListener('change', update)
    update()
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    try {
      saveStudio(studio)
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [studio])

  useEffect(() => {
    let live = true
    if (ids.length) void loadImages(ids).then((images) => { if (live && Object.keys(images).length) setLoadedImages((old) => ({ ...old, ...images })) })
    return () => { live = false }
  }, [ids])

  useEffect(() => {
    if (!message || message.action) return
    const timer = window.setTimeout(() => setMessage(null), message.error ? 6500 : 3000)
    return () => clearTimeout(timer)
  }, [message])

  function notice(text: string, error = false) {
    setMessage({ text, error })
  }

  function editDraft(id: string, patch: (before: Draft) => Partial<Draft>) {
    setStudio((before) => ({
      ...before,
      drafts: before.drafts.map((item) => item.id === id ? { ...item, ...patch(item), updatedAt: Date.now() } : item),
    }))
  }

  function updateSettings(patch: Partial<Settings>) {
    editDraft(draft.id, (before) => ({ settings: { ...before.settings, ...patch } }))
  }

  function selectDraft(id: string) {
    setActive(0)
    setDrawer(false)
    setStudio((before) => ({ ...before, activeId: id }))
  }

  function addDraft(item: Draft) {
    setActive(0)
    setDrawer(false)
    setStudio((before) => ({ ...before, activeId: item.id, drafts: [item, ...before.drafts] }))
  }

  function deleteDraft(item: Draft) {
    if (draft.id === item.id) setActive(0)
    setStudio((before) => {
      const drafts = before.drafts.filter(({ id }) => id !== item.id)
      if (!drafts.length) drafts.push(createDraft())
      return { ...before, drafts, activeId: before.activeId === item.id ? drafts[0].id : before.activeId }
    })
    notice('草稿已删除。')
  }

  async function importDraft(file: File) {
    try {
      const markdown = (await file.text()).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
      addDraft({ ...createDraft(), title: file.name.replace(/\.[^.]+$/, '').slice(0, 100), markdown })
      notice('Markdown 草稿已导入。')
    } catch {
      notice('无法读取 Markdown 文件。', true)
    }
  }

  function activate(index: number) {
    const clamped = Math.max(0, Math.min(index, cards.length - 1))
    const block = isLong ? activeBlock : clamped
    setActive(block)
    editor.current?.reveal(block, slides[block].start, !mobile)
  }

  function selectTab(next: typeof tab) {
    setTab(next)
    if (next === 'editor' && tab !== 'editor') editor.current?.reveal(activeBlock, slides[activeBlock].start, false)
  }

  function changeLayout(index: number, layout: Layout) {
    editDraft(draft.id, (before) => {
      const slide = splitSlides(before.markdown)[index]
      return slide ? { markdown: setSlideLayout(before.markdown, slide, layout) } : {}
    })
  }

  function editBlocks(action: BlockAction, index: number, to = index) {
    const source = draft.markdown
    const result = action === 'insert' ? insertSlideAfter(source, index)
      : action === 'duplicate' ? duplicateSlide(source, index)
      : action === 'delete' ? deleteSlide(source, index)
      : moveSlide(source, index, to)
    if (source === result && action !== 'move') return
    const nextIndex = Math.max(0, Math.min(action === 'move' ? to : action === 'delete' ? index : index + 1, splitSlides(result).length - 1))
    editDraft(draft.id, () => ({ markdown: result }))
    setActive(nextIndex)
    editor.current?.reveal(nextIndex, 0)
  }

  async function perform(kind: NonNullable<typeof task>, action: () => Promise<void>) {
    if (taskRef.current) return
    taskRef.current = true
    setTask(kind)
    try {
      await action()
    } catch (error) {
      notice(error instanceof Error && /[\u3400-\u9fff]/.test(error.message) ? error.message : '操作未完成，请重试。', true)
    } finally {
      taskRef.current = false
      setTask(null)
      setProgress('')
    }
  }

  async function withImages(card: CardProps) {
    const images = await loadImages(imageIds(card.markdown))
    return { ...card, env: { ...card.env, images: { ...card.env.images, ...images } } }
  }

  function download(index: number) {
    void perform('download', async () => {
      const card = await withImages(cards[index])
      downloadFile(await exportCard(card), cardFilename(index, card.layout, card.settings.format))
      notice('卡片已导出。')
    })
  }

  function copy(index: number) {
    void perform('copy', async () => {
      await copyPng(async () => exportCard(await withImages(cards[index]), 'png'))
      notice('已将图片复制到剪贴板。')
    })
  }

  function zip() {
    void perform('zip', async () => {
      setProgress('0 / ' + cards.length)
      const prepared = await Promise.all(cards.map(withImages))
      const blob = await exportZip(prepared, (done, total) => setProgress(done + ' / ' + total))
      downloadFile(blob, fileTitle(draft.title) + '.zip')
      notice('已打包 ' + cards.length + ' 张卡片。')
    })
  }

  function undoPagination(entry: PaginationUndo) {
    const item = latestDraft.current
    if (item.id !== entry.id || item.markdown !== entry.after) {
      notice('文稿已更新，无法撤销这次分页。', true)
      return
    }
    editDraft(item.id, (before) => ({
      markdown: entry.before,
      settings: before.settings.aspect === entry.afterAspect ? { ...before.settings, aspect: entry.beforeAspect } : before.settings,
    }))
    setUndo(null)
    setActive(0)
    editor.current?.reveal(0, 0, false)
    notice('已撤销自动分页。')
  }

  function paginate() {
    void perform('paginate', async () => {
      const snapshot = draft
      const settings = isLong ? { ...snapshot.settings, aspect: 'xhs-3-4' as const } : snapshot.settings
      const images = await loadImages(ids)
      const surface = createCardSurface()
      try {
        const result = await autoPaginate(snapshot.markdown, async (markdown, layout, index, total) => {
          const article = surface.render({ markdown, layout, index, total, settings, env: { images, references } })
          await waitForCard(article)
          return !cardOverflows(article)
        })
        const latest = latestDraft.current
        if (latest.id !== snapshot.id || latest.markdown !== snapshot.markdown || latest.settings !== snapshot.settings) {
          notice('文稿或样式在测量时有改动，请重新分页。', true)
          return
        }
        const resultText = result.overflow ? ' · ' + result.overflow + ' 张仍超出画幅' : ''
        if (!result.changed && !isLong) {
          notice(result.overflow ? '有内容块超出画幅，请精简内容或调紧凑字阶。' : '所有卡片均适合当前画幅。', !!result.overflow)
          return
        }
        const entry = { id: draft.id, before: draft.markdown, after: result.markdown, beforeAspect: draft.settings.aspect, afterAspect: settings.aspect }
        editDraft(draft.id, () => ({ markdown: result.markdown, settings }))
        setActive(0)
        editor.current?.reveal(0, 0, false)
        setUndo(entry)
        setMessage({ text: (isLong ? '已切换为小红书画幅 · ' : '') + result.count + ' 张卡片' + resultText, action: { label: '撤销自动分页', run: () => undoPagination(entry) } })
      } finally {
        surface.dispose()
      }
    })
  }

  const stylePanel = <StylePanel key={'style-' + draft.id} settings={draft.settings} onChange={updateSettings} onClose={() => setInspector(false)} onNotice={notice} />

  return (
    <div className="studio">
      <HeaderBar draft={draft} onTitle={(title) => editDraft(draft.id, () => ({ title }))} onDrafts={() => setDrawer(true)}
        onPaginate={paginate} onSettings={updateSettings}
        onUndo={canUndo ? () => undoPagination(undo) : undefined}
        busy={!!task} paginating={task === 'paginate'} onCopy={() => copy(current)} onDownload={() => download(current)} onZip={zip} progress={progress} />
      <nav className="mobile-tabs" aria-label="工作区">
        {mobileTabs.map(({ id, label, icon: Icon }) => <button key={id} aria-pressed={tab === id} onClick={() => selectTab(id)}><Icon size={16} />{label}</button>)}
      </nav>
      <main className="workspace" data-mobile={tab} style={{ '--editor-width': editorWidth + '%' } as CSSProperties}>
        <MarkdownEditor key={'editor-' + draft.id} ref={editor} value={draft.markdown} slides={slides} active={activeBlock} long={isLong} saved={saved} overflow={isLong ? new Set() : overflow}
          onChange={(markdown, cursor) => {
            editDraft(draft.id, () => ({ markdown }))
            setActive(slideAt(splitSlides(markdown), cursor))
          }}
          onCursor={(cursor) => setActive(slideAt(slides, cursor))}
          onBlockChange={(index, body) => editDraft(draft.id, (before) => ({ markdown: updateSlideBody(before.markdown, index, body) }))}
          onBlockActive={setActive} onBlockAction={editBlocks} onLayout={changeLayout} onNotice={notice} />
        <WorkspaceSplitter width={editorWidth} onChange={setEditorWidth} />
        <PreviewCanvas cards={cards} directives={slides.map(({ layout }) => layout)} active={current} view={view} busy={!!task}
          overflow={isLong ? new Set() : overflow} onAspect={(aspect) => updateSettings({ aspect })} onView={setView}
          onTheme={(theme) => updateSettings({ theme })} onAppearance={() => mobile ? selectTab('style') : setInspector(true)}
          onActive={activate} onLayout={changeLayout} onDownload={download} onCopy={copy} />
        {mobile && stylePanel}
      </main>
      {!mobile && <dialog ref={appearance} className="appearance-drawer" aria-label="样式与纸张"
        onCancel={(event) => { event.preventDefault(); setInspector(false) }}
        onClick={(event) => { if (event.target === event.currentTarget) setInspector(false) }}>
        {stylePanel}
      </dialog>}
      <CardOverflow cards={cards} onChange={updateOverflow} />
      <DraftDrawer drafts={studio.drafts} activeId={draft.id} open={drawer} onClose={() => setDrawer(false)} onSelect={selectDraft}
        onNew={(template?: Template) => { addDraft(createDraft(template)); if (template) notice('已从模板新建草稿。') }}
        onDuplicate={(item) => { addDraft({ ...createDraft(), title: ((item.title.trim() || '未命名草稿').slice(0, 95) + ' 副本'), markdown: item.markdown, settings: { ...item.settings } }); notice('草稿已复制。') }}
        onRename={(item, title) => editDraft(item.id, () => ({ title }))}
        onDelete={deleteDraft} onImport={(file) => void importDraft(file)}
        onExport={(item) => downloadFile(new Blob([item.markdown], { type: 'text/markdown;charset=utf-8' }), fileTitle(item.title) + '.md')} />
      <Toast message={message} onClose={() => setMessage(null)} />
    </div>
  )
}
