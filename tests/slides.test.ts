import { describe, expect, test } from 'bun:test'
import { deleteSlide, duplicateSlide, editableSlideBody, insertSlideAfter, longMarkdown, moveSlide, updateSlideBody, resolveLayout, setSlideLayout, slideAt, splitSlides } from '../src/lib/slides'
import { renderMarkdown } from '../src/lib/markdown'

describe('Markdown 卡片分隔', () => {
  test('只有独立分隔行开启新卡片，并保留光标对应的源码位置', () => {
    const source = '# 开头\n\n不是---分隔\n\n--- \n\n## 第二页\n---\n第三页'
    const slides = splitSlides(source)
    expect(slides.map(({ markdown }) => markdown)).toEqual(['# 开头\n\n不是---分隔', '## 第二页', '第三页'])
    expect(slideAt(slides, source.indexOf('第二页'))).toBe(1)
    expect(slideAt(slides, source.length)).toBe(2)
    expect(slideAt(slides, 0)).toBe(0)
  })

  test('忽略反引号、波浪线及列表内的围栏内容', () => {
    const source = '````ts\n---\n```\n---\n````\n\n---\n\n~~~md\n---\n~~~\n\n- 代码\n  ~~~\n  ---\n  ~~~\n\n---\n\n尾页'
    const slides = splitSlides(source)
    expect(slides).toHaveLength(3)
    expect(slides[0].markdown).toContain('\n```\n---\n')
    expect(slides[1].markdown).toContain('  ---')
    expect(slides[2].markdown).toBe('尾页')
  })

  test('未闭合的围栏仍保护到文稿末尾', () => {
    expect(splitSlides('第一张\n---\n```md\n---\n尾部')).toHaveLength(2)
  })

  test('空白分隔段不占页，空草稿仍显示一张卡片', () => {
    expect(splitSlides(' \n---\n\n甲\n\n---\n \t\n---\n乙\n---\n').map(({ markdown }) => markdown)).toEqual(['甲', '乙'])
    expect(splitSlides('')).toEqual([{ start: 0, end: 0, markdown: '', layout: 'auto' }])
    expect(splitSlides('\n  \n---\n\n')).toHaveLength(1)
    expect(splitSlides('    缩进代码\n    ---')[0].markdown).toBe('    缩进代码\n    ---')
  })

  test('长图把分隔行变为真正的横线，并保留围栏内文本', () => {
    const html = renderMarkdown(longMarkdown('# A\n---\n<!-- layout: quote -->\n```md\n---\n```\n---\n结尾'))
    expect(html.match(/<hr>/g)).toHaveLength(2)
    expect(html).toContain('---')
    expect(html).not.toContain('layout:')
  })
})

describe('卡片版式指令', () => {
  test('插入、替换、删除后源码可往返，兼容 CRLF', () => {
    const original = '# 开头\r\n\r\n---\r\n\r\n> 引文\r\n'
    const quoted = setSlideLayout(original, splitSlides(original)[1], 'quote')
    expect(quoted).toBe('# 开头\r\n\r\n---\r\n\r\n<!-- layout: quote -->\r\n> 引文\r\n')
    expect(splitSlides(quoted)[1]).toMatchObject({ layout: 'quote', markdown: '> 引文' })
    const list = setSlideLayout(quoted, splitSlides(quoted)[1], 'list')
    expect(list).not.toContain('layout: quote')
    expect(splitSlides(list)[1].layout).toBe('list')
    expect(setSlideLayout(list, splitSlides(list)[1], 'auto')).toBe(original)
  })

  test('手写指令立即生效，内文里的注释不会成为指令', () => {
    expect(splitSlides('\n<!-- layout: SHOWCASE -->\n图片')[0].layout).toBe('showcase')
    expect(splitSlides('一段正文\n\n<!-- layout: cover -->')[0].layout).toBe('auto')
    expect(splitSlides('<!-- layout: unknown -->\n文字')[0].layout).toBe('auto')
    expect(splitSlides('<!-- layout: quote -->')[0].markdown).toBe('')
  })

  test('短 H1 首卡可自动变为封面，后续卡和长图默认为正文', () => {
    const [first, second] = splitSlides('# 封面\n\n简短导读\n---\n# 新章节')
    expect(resolveLayout(first, 0)).toBe('cover')
    expect(resolveLayout(second, 1)).toBe('body')
    expect(resolveLayout(first, 0, true)).toBe('body')
    expect(resolveLayout(splitSlides('# 标题\n\n' + '正文'.repeat(200))[0], 0)).toBe('body')
  })

  test('封面照片的链接和额外图片不会触发正文版式', () => {
    const url = 'https://example.com/' + 'path/'.repeat(60) + 'cover.png'
    const source = '# 标题\n\n副标题\n\n**标签**\n\n![封面](' + url + ')\n\n![配图](local-img://img_extra)'
    expect(resolveLayout(splitSlides(source)[0], 0)).toBe('cover')
  })
})

describe('卡片分块操作', () => {
  const source = '# 第一张\n\n---\n\n<!-- layout: quote -->\n> 引用\n\n~~~md\n---\n~~~\n\n---\n\n<!-- layout: list -->\n1. 最后一张'
  const view = (markdown: string) => splitSlides(markdown).map((slide) => [slide.layout, editableSlideBody(markdown, slide)])
  const original = view(source)

  test('编辑单块时隐藏结构标记，保留其他卡片和代码内的分隔线', () => {
    const body = '## 修改\n\n~~~md\n---\n~~~\n\n'
    const next = updateSlideBody(source, 1, body)
    expect(next).toContain('<!-- layout: quote -->')
    expect(view(next)).toEqual([original[0], ['quote', body], original[2]])
    expect(view(updateSlideBody(next, 1, '前文\n\n---\n\n后文'))[1]).toEqual(['quote', '前文\n\n***\n\n后文'])
    expect(updateSlideBody(source, 99, '无效目标')).toBe(source)
  })

  test('上移、下移和跨卡拖动都携带原版式与正文', () => {
    expect(view(moveSlide(source, 1, 0))).toEqual([original[1], original[0], original[2]])
    expect(view(moveSlide(source, 0, 2))).toEqual([original[1], original[2], original[0]])
    expect(moveSlide(source, 1, -1)).toBe(source)
    expect(moveSlide(source, 1, 1)).toBe(source)
  })

  test('可以在开头、中间和末尾保存空卡，清空内容或切回自动版式仍保留空卡', () => {
    const middle = insertSlideAfter(source, 0)
    expect(view(middle)).toEqual([original[0], ['auto', ''], original[1], original[2]])
    expect(view(insertSlideAfter(source, -1))).toEqual([['auto', ''], ...original])
    expect(view(insertSlideAfter(source, 2))).toEqual([...original, ['auto', '']])
    const blank = updateSlideBody(source, 1, '')
    expect(view(blank)[1]).toEqual(['quote', ''])
    const auto = setSlideLayout(blank, splitSlides(blank)[1], 'auto')
    expect(view(auto)).toEqual([original[0], ['auto', ''], original[2]])
    expect(view(updateSlideBody(auto, 1, '> 新的卡片'))[1]).toEqual(['auto', '> 新的卡片'])
  })

  test('复制后可以独立编辑，删除时保留其余卡片与最后一张卡', () => {
    const copied = duplicateSlide(source, 1)
    expect(view(copied)).toEqual([original[0], original[1], original[1], original[2]])
    expect(view(updateSlideBody(copied, 2, '副本'))[1]).toEqual(original[1])
    expect(view(deleteSlide(copied, 2))).toEqual(original)
    expect(view(deleteSlide(source, 0))).toEqual(original.slice(1))
    expect(deleteSlide('唯一的卡片', 0)).toBe('唯一的卡片')
    expect(deleteSlide('', 0)).toBe('')
  })

  test('保留 CRLF，移动未闭合的围栏时不会把后续卡片并入代码', () => {
    const incomplete = '甲\r\n\r\n---\r\n\r\n~~~md\r\n---\r\n乙'
    const moved = moveSlide(incomplete, 1, 0)
    expect(moved).not.toMatch(/(?<!\r)\n/)
    expect(view(moved)).toEqual([['auto', '~~~md\n---\n乙\n~~~'], ['auto', '甲']])
    expect(view(insertSlideAfter(incomplete, 1))).toHaveLength(3)
  })
})
