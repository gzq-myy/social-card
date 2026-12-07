import { Check, ImagePlus, PanelRightClose, SlidersHorizontal, X } from 'lucide-react'
import { useRef, useState, type CSSProperties } from 'react'
import { themes } from '../data/presets'
import { resizeImage } from '../lib/imageStore'
import type { Settings } from '../types'

interface Props {
  settings: Settings
  onChange: (settings: Partial<Settings>) => void
  onClose: () => void
  onNotice: (message: string, error?: boolean) => void
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <button className="toggle" aria-label={label} role="switch" aria-checked={checked} onClick={() => onChange(!checked)}><span /></button>
}

export function StylePanel({ settings, onChange, onClose, onNotice }: Props) {
  const avatarInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  async function avatar(file: File) {
    setUploading(true)
    try {
      onChange({ avatar: await resizeImage(file, 128, 'image/png') })
      onNotice('头像已更新。')
    } catch {
      onNotice('无法读取这张头像，请换一张图片。', true)
    } finally {
      setUploading(false)
    }
  }

  return (
    <aside className="style-pane" aria-label="样式">
      <div className="pane-heading style-heading">
        <div className="pane-title"><SlidersHorizontal size={17} /><h2>样式与纸张</h2></div>
        <button className="button icon-button hide-inspector" onClick={onClose} title="收起样式面板" aria-label="收起样式面板"><PanelRightClose size={17} /></button>
      </div>
      <div className="style-scroll">
        <section className="style-section theme-section">
          <h3>纸张主题</h3>
          <div className="theme-grid">
            {themes.map((theme) => <button className="theme-tile" key={theme.id} aria-pressed={settings.theme === theme.id} onClick={() => onChange({ theme: theme.id })}
              style={{ '--sample-paper': theme.paper, '--sample-ink': theme.ink, '--sample-accent': theme.accent, '--sample-line': theme.hairline, '--sample-elevated': theme.elevated } as CSSProperties}>
              <span className="theme-sample" aria-hidden="true"><span>Aa</span><i /><b /><em>{settings.theme === theme.id && <Check size={10} strokeWidth={2.7} />}</em></span>
              <span className="theme-label">{theme.label}</span>
            </button>)}
          </div>
        </section>
        <section className="style-section typography-section">
          <h3>排版</h3>
          <div className="inspector-choice">
            <span>字体搭配</span>
            <div className="segmented">
              <button aria-pressed={settings.font === 'kai'} onClick={() => onChange({ font: 'kai' })}>霞鹜文楷</button>
              <button aria-pressed={settings.font === 'serif'} onClick={() => onChange({ font: 'serif' })}>思源宋体</button>
              <button aria-pressed={settings.font === 'sans'} onClick={() => onChange({ font: 'sans' })}>现代无衬线</button>
            </div>
          </div>
          <div className="inspector-choice">
            <span>字号与密度</span>
            <div className="segmented">
              <button aria-pressed={settings.density === 'compact'} onClick={() => onChange({ density: 'compact' })}>紧凑</button>
              <button aria-pressed={settings.density === 'standard'} onClick={() => onChange({ density: 'standard' })}>标准</button>
              <button aria-pressed={settings.density === 'relaxed'} onClick={() => onChange({ density: 'relaxed' })}>宽松</button>
            </div>
          </div>
          <div className="switch-row"><span>纸张纹理</span><Toggle label="纸张纹理" checked={settings.grain} onChange={(grain) => onChange({ grain })} /></div>
        </section>
        <section className="style-section chrome-section">
          <h3>页眉与页脚</h3>
          <div className="switch-row chrome-title"><span>显示页眉</span><Toggle label="显示页眉" checked={settings.header} onChange={(header) => onChange({ header })} /></div>
          {settings.header && <div className="chrome-fields">
            <label>系列 / 栏目<input aria-label="系列 / 栏目" value={settings.series} maxLength={100} onChange={(event) => onChange({ series: event.target.value })} placeholder="栏目名称" /></label>
            <label>日期<input aria-label="日期" value={settings.date} maxLength={100} onChange={(event) => onChange({ date: event.target.value })} placeholder="2026.12" /></label>
          </div>}
          <div className="switch-row chrome-title footer-title"><span>显示页脚</span><Toggle label="显示页脚" checked={settings.footer} onChange={(footer) => onChange({ footer })} /></div>
          {settings.footer && <>
            <label className="author-field">作者 / 账号<input aria-label="作者 / 账号" value={settings.author} maxLength={100} onChange={(event) => onChange({ author: event.target.value })} placeholder="@作者" /></label>
            <div className="switch-row avatar-row">
              <span>本地头像</span>
              <div className="avatar-actions">
                {settings.avatar && <img src={settings.avatar} alt="当前头像" />}
                <button className="button icon-button button-outline" disabled={uploading} onClick={() => avatarInput.current?.click()} title="上传头像" aria-label="上传头像"><ImagePlus size={15} /></button>
                {settings.avatar && <button className="button icon-button" onClick={() => onChange({ avatar: '' })} title="移除头像" aria-label="移除头像"><X size={15} /></button>}
              </div>
              <input type="file" ref={avatarInput} accept="image/*" hidden data-avatar-input onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void avatar(file)
                event.target.value = ''
              }} />
            </div>
            <div className="switch-row"><span>自动页码</span><Toggle label="自动页码" checked={settings.pageNumbers} onChange={(pageNumbers) => onChange({ pageNumbers })} /></div>
          </>}
        </section>
      </div>
    </aside>
  )
}
