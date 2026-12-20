export type BookSegment = { title: string; text: string }

function segmentText(text: string): BookSegment[] {
  const paragraphs = text.replace(/\r/g, '').split(/\n{2,}/).map(item => item.trim()).filter(Boolean)
  const segments: BookSegment[] = []
  let current = ''
  const push = () => { if (current.trim()) segments.push({ title: `学习段 ${segments.length + 1}`, text: current.trim() }); current = '' }
  for (const paragraph of paragraphs) {
    if (paragraph.length > 1800) {
      if (current) push()
      for (let start = 0; start < paragraph.length; start += 1700) {
        segments.push({ title: `学习段 ${segments.length + 1}`, text: paragraph.slice(start, start + 1700) })
      }
      continue
    }
    if ((current + '\n\n' + paragraph).length > 1800) push()
    current += `${current ? '\n\n' : ''}${paragraph}`
  }
  if (current) push()
  return segments
}

function normalizePath(base: string, href: string) {
  const parts = `${base}/${href}`.split('/')
  const resolved: string[] = []
  for (const part of parts) {
    if (!part || part === '.') continue
    if (part === '..') resolved.pop()
    else resolved.push(part)
  }
  return resolved.join('/')
}

async function parsePdf(file: File): Promise<BookSegment[]> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const assetBase = import.meta.env.BASE_URL
  const document = await pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: `${assetBase}pdfjs/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${assetBase}pdfjs/standard_fonts/`,
  }).promise
  const segments: BookSegment[] = []
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
    const page = await document.getPage(pageNumber)
    const content = await page.getTextContent()
    const text = content.items.map(item => 'str' in item ? item.str : '').join(' ')
      .replace(/\s+/g, ' ')
      .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1')
      .replace(/([，。；：、？！])\s+/g, '$1')
      .replace(/\s+([，。；：、？！])/g, '$1')
      .trim()
    if (text) segments.push({ title: `第 ${pageNumber} 页`, text })
  }
  return segments
}

async function parseEpub(file: File): Promise<BookSegment[]> {
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const containerFile = zip.file('META-INF/container.xml')
  if (!containerFile) throw new Error('无法读取EPUB目录')
  const container = new DOMParser().parseFromString(await containerFile.async('text'), 'application/xml')
  const rootfile = container.querySelector('rootfile')?.getAttribute('full-path')
  if (!rootfile) throw new Error('无法定位EPUB正文')
  const opfFile = zip.file(rootfile)
  if (!opfFile) throw new Error('EPUB正文索引缺失')
  const opf = new DOMParser().parseFromString(await opfFile.async('text'), 'application/xml')
  const base = rootfile.split('/').slice(0, -1).join('/')
  const manifest = new Map<string, string>()
  opf.querySelectorAll('manifest item').forEach(item => {
    const id = item.getAttribute('id'); const href = item.getAttribute('href')
    if (id && href) manifest.set(id, normalizePath(base, decodeURIComponent(href)))
  })
  const segments: BookSegment[] = []
  const spine = Array.from(opf.querySelectorAll('spine itemref'))
  for (const reference of spine) {
    const id = reference.getAttribute('idref') ?? ''
    const path = manifest.get(id)
    if (!path) continue
    const chapter = zip.file(path)
    if (!chapter) continue
    const html = new DOMParser().parseFromString(await chapter.async('text'), 'application/xhtml+xml')
    html.querySelectorAll('script, style, nav').forEach(element => element.remove())
    html.querySelectorAll('p, div, section, article, li, h1, h2, h3, h4, h5, h6, br, tr').forEach(element => element.append('\n\n'))
    const text = html.body?.textContent?.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim() ?? ''
    if (text) segments.push(...segmentText(text))
  }
  return segments
}

async function parseMobi(file: File): Promise<BookSegment[]> {
  const { initMobiFile } = await import('@lingo-reader/mobi-parser')
  let mobi
  try {
    mobi = await initMobiFile(file)
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (/drm|encrypt/i.test(message)) throw new Error('受DRM保护的MOBI暂不支持，请使用无DRM文件')
    throw new Error('MOBI文件无法读取，请确认文件完整且未加密，或转换为EPUB后上传')
  }

  try {
    const segments: BookSegment[] = []
    for (const chapter of mobi.getSpine()) {
      const source = mobi.loadChapter(chapter.id)?.html ?? chapter.text
      if (!source) continue
      const html = new DOMParser().parseFromString(source, 'text/html')
      html.querySelectorAll('script, style, nav').forEach(element => element.remove())
      html.querySelectorAll('p, div, section, article, li, h1, h2, h3, h4, h5, h6, br, tr').forEach(element => element.append('\n\n'))
      const text = html.body?.textContent
        ?.replace(/\u00a0/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim() ?? ''
      if (text) segments.push(...segmentText(text))
    }
    return segments
  } finally {
    mobi.destroy()
  }
}

export async function parseBookFile(file: File): Promise<BookSegment[]> {
  const extension = file.name.split('.').pop()?.toLowerCase()
  let segments: BookSegment[] = []
  if (extension === 'txt' || extension === 'md') segments = segmentText(await file.text())
  else if (extension === 'pdf') segments = await parsePdf(file)
  else if (extension === 'epub') segments = await parseEpub(file)
  else if (extension === 'mobi') segments = await parseMobi(file)
  else if (extension === 'docx') {
    const mammoth = await import('mammoth')
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
    segments = segmentText(result.value)
  } else throw new Error('当前支持 PDF、EPUB、DOCX、MOBI、TXT、MD，请先转换文件格式')

  if (!segments.length) {
    if (extension === 'mobi') throw new Error('没有解析到MOBI正文，请确认文件未加密，或转换为EPUB后上传')
    throw new Error('没有解析到可学习文本；扫描版PDF请先进行OCR，加密文件请先解密')
  }
  return segments
}
