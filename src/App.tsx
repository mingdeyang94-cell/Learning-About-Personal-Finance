import { useEffect, useMemo, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowRight, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight,
  Circle, Clock3, Copy, Download, ExternalLink, FileText, Flame, FolderUp, GraduationCap,
  LayoutDashboard, Library, Lightbulb, LockKeyhole, Menu, MessageSquareText,
  NotebookPen, Pencil, PlaySquare, Plus, Route, Search, Settings2, Sparkles, Target, Trash2, Upload, X,
} from 'lucide-react'
import { FlaskConical } from 'lucide-react'
import FinanceLab from './components/FinanceLab'
import BookStudyCenter from './components/BookStudyCenter'
import { getStageObjectives, initialBooks, stages, type Book } from './data/curriculum'
import { clearCustomModel, readCustomModel, saveCustomModel, testCustomModel, validateCustomModel, type CustomModelConfig } from './lib/custom-model'
import './App.css'

type View = 'overview' | 'path' | 'library' | 'notes' | 'studio' | 'lab' | 'bookStudy'
type Note = { id: string; title: string; book: string; content: string; updatedAt: string }
type Task = { id: number; label: string; meta: string; done: boolean }
type UploadContext = {
  title: string
  author: string
  stageTitle: string
  objectiveTitle: string
  returnView: 'library' | 'path'
}

function StageObjectives({ stage, onUpload }: { stage: (typeof stages)[number]; onUpload: (context: UploadContext) => void }) {
  const objectives = getStageObjectives(stage)
  return <div className="objective-list">
    <div className="objectives-caption"><Target size={18} /><strong>细分学习目标</strong><span>{objectives.length} 项 · 每项均有书籍与视频</span></div>
    {objectives.map((objective, index) => <article className="learning-objective" key={objective.id}>
      <div className="objective-heading"><span className="objective-index">{String(index + 1).padStart(2, '0')}</span><div><h3>{objective.title}</h3><p>{objective.outcome}</p></div></div>
      <div className="objective-resources">
        <div className="objective-book"><div className="objective-resource-label"><BookOpen size={16} /> 对应学习书籍</div><div className="objective-book-row"><div><strong>《{objective.book.title}》</strong><span>{objective.book.author} · {objective.book.focus}</span></div><button className="secondary-button" aria-label={`上传《${objective.book.title}》`} onClick={() => onUpload({ title: objective.book.title, author: objective.book.author, stageTitle: stage.title, objectiveTitle: objective.title, returnView: 'path' })}><Upload size={15} /> 上传书籍</button></div></div>
        <div className="objective-video"><div className="objective-resource-label"><PlaySquare size={16} /> 对应视频课程</div><a href={objective.video.url} target="_blank" rel="noreferrer" aria-label={`在B站学习${objective.title}`}><div><strong>{objective.video.title}</strong><span>{objective.video.provider} · 围绕本目标检索系统课程</span></div><ExternalLink size={16} /></a></div>
      </div>
    </article>)}
  </div>
}

const BOOK_FORMATS = ['PDF', 'EPUB', 'DOCX', 'MOBI', 'TXT', 'MD']
const MAX_BOOK_SIZE = 80 * 1024 * 1024

function formatFileSize(bytes: number) {
  const mb = bytes / 1024 / 1024
  return mb >= .1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function validateBookFile(file: File, expectedFormat?: string) {
  const format = file.name.split('.').pop()?.toUpperCase() ?? ''
  if (!BOOK_FORMATS.includes(format)) return '当前支持 PDF、EPUB、DOCX、MOBI、TXT、MD，请先转换文件格式'
  if (expectedFormat && format !== expectedFormat.toUpperCase()) return `请选择这本书的 ${expectedFormat} 原文件`
  if (!file.size) return '文件内容为空，请选择另一份资料'
  if (file.size > MAX_BOOK_SIZE) return '为保证浏览器解析稳定，单个文件请控制在 80MB 以内'
  return ''
}

const navItems = [
  { id: 'overview' as View, label: '学习总览', shortLabel: '总览', icon: LayoutDashboard },
  { id: 'path' as View, label: '成长路径', shortLabel: '路径', icon: Route },
  { id: 'library' as View, label: '书籍资料', shortLabel: '书籍', icon: Library },
  { id: 'lab' as View, label: '理财实验室', shortLabel: '实验室', icon: FlaskConical },
  { id: 'notes' as View, label: '学习笔记', shortLabel: '笔记', icon: NotebookPen },
  { id: 'studio' as View, label: '口播创作', shortLabel: '创作', icon: MessageSquareText },
]

const initialNotes: Note[] = [
  { id: 'n1', title: '应急金不是闲置的钱', book: '小狗钱钱', content: '我原来把“收益低”等同于“没用”。学习后理解，应急金的首要任务是应对突发支出，而不是追求高收益。\n\n我的行动：先核算每月必要支出，再根据自己的收入稳定性确定目标。', updatedAt: '今天 09:40' },
  { id: 'n2', title: '复利公式里的三个变量', book: '指数基金投资指南', content: '本金、收益率、时间都会影响复利结果。我更容易控制的是持续投入和耐心持有，而不是预测短期涨跌。', updatedAt: '昨天 21:15' },
]

const initialTasks: Task[] = [
  { id: 1, label: '完成「认识资产与负债」', meta: '12 分钟微课', done: false },
  { id: 2, label: '阅读《小狗钱钱》第 6 章', meta: '约 20 分钟', done: false },
  { id: 3, label: '写下今天的 3 点收获', meta: '5 分钟笔记', done: true },
]

function useStoredState<T>(key: string, fallback: T) {
  const [state, setState] = useState<T>(() => {
    try { const saved = localStorage.getItem(key); return saved ? JSON.parse(saved) : fallback } catch { return fallback }
  })
  useEffect(() => { localStorage.setItem(key, JSON.stringify(state)) }, [key, state])
  return [state, setState] as const
}

function makeScript(topic: string, point: string, audience: string, duration: string, style: string) {
  const safeTopic = topic.trim() || '建立应急金'
  const safePoint = point.trim() || '先分清必需支出和想要支出，再决定每月能留下多少钱'
  const opening = style === '故事型'
    ? `我之前总觉得，等赚得多了再学理财也来得及。直到一次突然支出打乱计划，我才明白：真正重要的不是起点有多高，而是先弄懂「${safeTopic}」。`
    : style === '犀利型'
      ? `连「${safeTopic}」都没搞明白，就先别急着问买什么。理财不是猜涨跌，而是先把最基本的逻辑想清楚。`
      : `很多人开始理财时，第一反应是问“买什么”。但对${audience}来说，更重要的是先弄懂「${safeTopic}」。`
  const extra = duration === '3 分钟'
    ? `\n\n再举一个生活化的例子：你可以先把每月必要支出列出来，再检查这笔钱需要覆盖哪些突发情况。不要照搬别人的数字，也不要因为暂时做不到就放弃。把大目标拆成每月能够完成的小步骤，才更容易长期坚持。\n\n判断自己是否真正学会，可以看三个问题：我能不能用自己的话解释？我知不知道它解决什么问题？我能不能说出它不适合什么情况？能回答这三点，才算从“听过”走向“理解”。`
    : duration === '90 秒'
      ? `\n\n你可以从一张简单清单开始：先记录现状，再写下目标，最后拆成本周能完成的一小步。别追求一步到位，先把逻辑跑通。`
      : ''
  return `${opening}\n\n今天只讲一个关键点：${safePoint}。\n\n为什么它重要？因为理财首先是管理自己的生活，其次才是选择工具。如果没有目标和边界，再好的方法也可能被用错。${extra}\n\n所以，今天先不用急着操作。把你的理解写在评论区，或者记录下来：你现在最想解决的财务问题是什么？\n\n关注我，我们一起把理财知识学明白。以上内容仅作知识分享，不构成投资建议。`
}

function bookIdentity(title: string, author: string) {
  const normalize = (value: string) => value.trim().replace(/[\s《》]/g, '').toLowerCase()
  return `${normalize(title)}|${normalize(author)}`
}

function hasUploadedSource(book: Book) {
  return book.uploaded ?? (book.category === '我的资料' || book.author === '我的上传')
}

type PlanSnapshot = { tasks?: { done?: boolean }[] }
type EntrySnapshot = { id?: string }

function mergeDuplicateBooks(items: Book[]) {
  const groups = new Map<string, Book[]>()
  items.forEach(book => {
    const key = bookIdentity(book.title, book.author)
    groups.set(key, [...(groups.get(key) ?? []), book])
  })
  const books: Book[] = []
  let mergedCount = 0
  groups.forEach(group => {
    const master = [...group].sort((a, b) => Number(hasUploadedSource(b)) - Number(hasUploadedSource(a)) || b.progress - a.progress)[0]
    if (group.length === 1) { books.push({ ...master, uploaded: hasUploadedSource(master) }); return }
    mergedCount += group.length - 1
    const duplicates = group.filter(book => book.id !== master.id)
    const planCandidates = group.map(book => {
      try {
        const value = localStorage.getItem(`licai-learning-plan-${book.id}`)
        return { book, plan: value ? JSON.parse(value) as PlanSnapshot : null }
      } catch { return { book, plan: null } }
    }).filter(candidate => candidate.plan?.tasks?.length)
    const bestPlan = planCandidates.sort((a, b) => (b.plan?.tasks?.filter(task => task.done).length ?? 0) - (a.plan?.tasks?.filter(task => task.done).length ?? 0))[0]
    if (bestPlan?.plan) localStorage.setItem(`licai-learning-plan-${master.id}`, JSON.stringify(bestPlan.plan))
    const framework = group.map(book => localStorage.getItem(`licai-framework-${book.id}`)).find(Boolean)
    if (framework) localStorage.setItem(`licai-framework-${master.id}`, framework)
    const entries = group.flatMap(book => {
      try {
        const value = localStorage.getItem(`licai-feynman-${book.id}`)
        const parsed: unknown = value ? JSON.parse(value) : []
        return Array.isArray(parsed) ? parsed as EntrySnapshot[] : []
      } catch { return [] }
    })
    if (entries.length) {
      const unique = [...new Map(entries.map((entry, index) => [entry.id ?? `merged-${index}`, entry])).values()]
      localStorage.setItem(`licai-feynman-${master.id}`, JSON.stringify(unique))
    }
    duplicates.forEach(book => ['licai-framework', 'licai-learning-plan', 'licai-feynman'].forEach(prefix => localStorage.removeItem(`${prefix}-${book.id}`)))
    books.push({
      ...master,
      uploaded: group.some(hasUploadedSource),
      progress: Math.max(...group.map(book => book.progress)),
    })
  })
  return { books, mergedCount }
}

export default function App() {
  const [view, setView] = useState<View>('overview')
  const [mobileNav, setMobileNav] = useState(false)
  const [books, setBooks] = useStoredState<Book[]>('licai-books-v3', initialBooks)
  const [notes, setNotes] = useStoredState<Note[]>('licai-notes', initialNotes)
  const [tasks, setTasks] = useStoredState<Task[]>('licai-tasks', initialTasks)
  const [stagePeriods, setStagePeriods] = useStoredState<Record<string, string>>('licai-stage-periods', Object.fromEntries(stages.map(stage => [stage.title, stage.period])))
  const [editingStage, setEditingStage] = useState<number | null>(null)
  const [periodDraft, setPeriodDraft] = useState('')
  const [periodError, setPeriodError] = useState('')
  const [lessonDone, setLessonDone] = useStoredState('licai-lesson-done', false)
  const [toast, setToast] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('全部')
  const [expandedStage, setExpandedStage] = useState(0)
  const [lessonOpen, setLessonOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadContext, setUploadContext] = useState<UploadContext | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [studyReturnView, setStudyReturnView] = useState<'library' | 'path'>('library')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedBook, setSelectedBook] = useState<Book | null>(null)
  const [bookDraft, setBookDraft] = useState<Book | null>(null)
  const [bookEditError, setBookEditError] = useState('')
  const [deletingBook, setDeletingBook] = useState<Book | null>(null)
  const [learningBook, setLearningBook] = useState<Book | null>(null)
  const [bookFiles, setBookFiles] = useState<Record<string, File>>({})
  const [activeNoteId, setActiveNoteId] = useState(notes[0]?.id ?? '')
  const activeNote = notes.find(n => n.id === activeNoteId)
  const [noteTitle, setNoteTitle] = useState(activeNote?.title ?? '')
  const [noteBook, setNoteBook] = useState(activeNote?.book ?? books[0]?.title ?? '')
  const [noteContent, setNoteContent] = useState(activeNote?.content ?? '')
  const [topic, setTopic] = useState('为什么要先建立应急金')
  const [keyPoint, setKeyPoint] = useState('应急金首先解决突发支出，其次才考虑收益')
  const [audience, setAudience] = useState('理财新手')
  const [duration, setDuration] = useState('60 秒')
  const [style, setStyle] = useState('通俗型')
  const [script, setScript] = useState('')
  const [modelConfig, setModelConfig] = useState<CustomModelConfig | null>(() => readCustomModel())
  const [modelDraft, setModelDraft] = useState<CustomModelConfig>({ baseUrl: '', apiKey: '', model: '' })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [modelTesting, setModelTesting] = useState(false)
  const [modelStatus, setModelStatus] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const mergedBooksRef = useRef(false)

  useEffect(() => {
    if (mergedBooksRef.current) return
    mergedBooksRef.current = true
    const result = mergeDuplicateBooks(books)
    setBooks(result.books)
    if (result.mergedCount) {
      setToast(`已合并 ${result.mergedCount} 本重复书籍，学习记录已保留`)
    }
  }, [books, setBooks])
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 2600); return () => clearTimeout(timer) }, [toast])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileNav(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'auto' }) }, [view])

  const completedTasks = tasks.filter(t => t.done).length
  const filteredBooks = useMemo(() => books.filter(book =>
    (category === '全部' || book.category === category) && `${book.title}${book.author}`.toLowerCase().includes(query.toLowerCase())
  ), [books, query, category])
  const currentView = view === 'bookStudy' ? '上传书籍学习' : navItems.find(item => item.id === view)?.label ?? '学习总览'

  function navigate(next: View) { setView(next); setMobileNav(false); if (next !== 'bookStudy') setLearningBook(null) }
  function openModelSettings() {
    setModelDraft(modelConfig ?? { baseUrl: '', apiKey: '', model: '' })
    setModelStatus('')
    setSettingsOpen(true)
  }
  function saveModelSettings() {
    const error = validateCustomModel(modelDraft)
    if (error) { setModelStatus(error); return }
    const next = { baseUrl: modelDraft.baseUrl.trim(), apiKey: modelDraft.apiKey.trim(), model: modelDraft.model.trim() }
    saveCustomModel(next)
    setModelConfig(next)
    setSettingsOpen(false)
    setToast('自定义大模型已保存到当前标签页会话')
  }
  async function testModelConnection() {
    const error = validateCustomModel(modelDraft)
    if (error) { setModelStatus(error); return }
    setModelTesting(true); setModelStatus('正在测试模型连接…')
    try {
      await testCustomModel({ baseUrl: modelDraft.baseUrl.trim(), apiKey: modelDraft.apiKey.trim(), model: modelDraft.model.trim() })
      setModelStatus('连接成功，可以保存并使用此模型。')
    } catch (error) { setModelStatus(error instanceof Error ? error.message : '连接失败，请检查配置') }
    finally { setModelTesting(false) }
  }
  function removeModelSettings() {
    clearCustomModel()
    setModelConfig(null)
    setModelDraft({ baseUrl: '', apiKey: '', model: '' })
    setSettingsOpen(false)
    setToast('已清除自定义模型配置')
  }
  function openPeriodEditor(index: number) {
    setEditingStage(index)
    setPeriodDraft(stagePeriods[stages[index].title] ?? stages[index].period)
    setPeriodError('')
  }
  function saveStagePeriod() {
    if (editingStage === null) return
    if (!periodDraft.trim()) { setPeriodError('请填写阶段学习时间'); return }
    setPeriodError('')
    setStagePeriods(periods => ({ ...periods, [stages[editingStage].title]: periodDraft.trim().slice(0, 40) }))
    setEditingStage(null)
    setToast('阶段学习时间已更新')
  }
  function openUpload(context?: UploadContext) {
    setSelectedFile(null)
    setUploadError('')
    if (fileRef.current) fileRef.current.value = ''
    setUploadContext(context ?? null)
    setUploadOpen(true)
  }
  function openBook(book: Book) {
    if (hasUploadedSource(book)) {
      setStudyReturnView('library')
      setLearningBook(book)
      setView('bookStudy')
      window.scrollTo({ top: 0, behavior: 'auto' })
    } else setSelectedBook(book)
  }
  function openBookEditor(book: Book) {
    setBookDraft({ ...book })
    setBookEditError('')
  }
  function saveBookEdit() {
    if (!bookDraft) return
    if (!bookDraft.title.trim()) { setBookEditError('请填写书籍名称'); return }
    const next = {
      ...bookDraft,
      title: bookDraft.title.trim(),
      author: bookDraft.author.trim() || '未填写作者',
      category: bookDraft.category.trim() || '未分类',
      level: bookDraft.level.trim() || '未设置',
      description: bookDraft.description.trim(),
    }
    if (books.some(item => item.id !== next.id && bookIdentity(item.title, item.author) === bookIdentity(next.title, next.author))) {
      setBookEditError('书架中已存在相同书名和作者的书籍，请保留不同书名或作者信息')
      return
    }
    setBooks(items => items.map(item => item.id === next.id ? next : item))
    setBookDraft(null)
    setBookEditError('')
    setToast('书籍信息已更新')
  }
  function deleteBook() {
    if (!deletingBook) return
    const id = deletingBook.id
    setBooks(items => items.filter(item => item.id !== id))
    setBookFiles(files => { const next = { ...files }; delete next[id]; return next })
    ;['licai-framework', 'licai-learning-plan', 'licai-feynman'].forEach(prefix => localStorage.removeItem(`${prefix}-${id}`))
    if (selectedBook?.id === id) setSelectedBook(null)
    setDeletingBook(null)
    setToast('书籍及其学习记录已删除，相关笔记已保留')
  }
  function connectBookFile(file: File) {
    if (!learningBook) return
    const error = validateBookFile(file, learningBook.format)
    if (error) { setToast(error); return }
    setBookFiles(files => ({ ...files, [learningBook.id]: file }))
    setToast('原文件已重新连接，可以继续学习')
  }
  function updateBookProgress(progress: number) {
    if (!learningBook) return
    setBooks(items => items.map(item => item.id === learningBook.id ? { ...item, progress: Math.max(item.progress, progress) } : item))
  }
  function toggleTask(id: number) { setTasks(items => items.map(item => item.id === id ? { ...item, done: !item.done } : item)) }
  function startNote(book?: string) {
    setActiveNoteId(''); setNoteTitle(''); setNoteBook(book ?? books[0]?.title ?? ''); setNoteContent(''); setSelectedBook(null); navigate('notes')
  }
  function chooseNote(note: Note) { setActiveNoteId(note.id); setNoteTitle(note.title); setNoteBook(note.book); setNoteContent(note.content) }
  function saveNote() {
    if (!noteTitle.trim() || !noteContent.trim()) { setToast('请先填写标题和笔记内容'); return }
    const now = new Date().toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
    if (activeNoteId) {
      setNotes(items => items.map(item => item.id === activeNoteId ? { ...item, title: noteTitle.trim(), book: noteBook, content: noteContent.trim(), updatedAt: now } : item))
    } else {
      const id = `n${Date.now()}`; setNotes(items => [{ id, title: noteTitle.trim(), book: noteBook, content: noteContent.trim(), updatedAt: now }, ...items]); setActiveNoteId(id)
    }
    setToast('笔记已保存到当前浏览器')
  }
  function deleteNote() {
    if (!activeNoteId) { startNote(); return }
    const remaining = notes.filter(item => item.id !== activeNoteId); setNotes(remaining)
    const next = remaining[0]; setActiveNoteId(next?.id ?? ''); setNoteTitle(next?.title ?? ''); setNoteBook(next?.book ?? books[0]?.title ?? ''); setNoteContent(next?.content ?? '')
    setToast('笔记已删除')
  }
  function downloadText(name: string, content: string, type = 'text/markdown;charset=utf-8') {
    const url = URL.createObjectURL(new Blob([content], { type })); const anchor = document.createElement('a'); anchor.href = url; anchor.download = name; anchor.click(); URL.revokeObjectURL(url)
  }
  function uploadBook() {
    if (!selectedFile) { setUploadError('请先选择要上传的文件'); return }
    const error = validateBookFile(selectedFile)
    if (error) { setUploadError(error); return }
    const ext = selectedFile.name.split('.').pop()?.toUpperCase() || '文件'
    const title = uploadContext?.title ?? selectedFile.name.replace(/\.[^.]+$/, '')
    const author = uploadContext?.author ?? '我的上传'
    const existing = books.find(book => bookIdentity(book.title, book.author) === bookIdentity(title, author))
      ?? (!uploadContext ? books.find(book => bookIdentity(book.title, '') === bookIdentity(title, '') && book.author !== '我的上传') : undefined)
    const book: Book = existing ? {
      ...existing,
      uploaded: true,
      format: ext,
      size: formatFileSize(selectedFile.size),
    } : {
      id: `b${Date.now()}`,
      title,
      author,
      category: '我的资料',
      level: uploadContext ? `${uploadContext.stageTitle} · ${uploadContext.objectiveTitle}` : '上传书籍',
      progress: 0,
      format: ext,
      size: formatFileSize(selectedFile.size),
      uploaded: true,
      description: uploadContext
        ? `对应“${uploadContext.stageTitle}”阶段的“${uploadContext.objectiveTitle}”目标。通过逐段阅读、费曼讲解和间隔复习完成本项学习。`
        : '本地上传的学习书籍。先生成学习框架，再通过逐段阅读、费曼讲解和间隔复习掌握内容。',
    }
    setBooks(items => existing ? items.map(item => item.id === book.id ? book : item) : [book, ...items])
    setBookFiles(files => ({ ...files, [book.id]: selectedFile }))
    setStudyReturnView(uploadContext?.returnView ?? 'library')
    setLearningBook(book)
    setSelectedFile(null)
    setUploadError('')
    setUploadContext(null)
    setUploadOpen(false)
    setView('bookStudy')
    window.scrollTo({ top: 0, behavior: 'auto' })
    setToast(existing ? '已使用书架中的同名书籍，原学习记录已保留' : '资料已加入书架，正在准备学习框架')
  }
  async function copyScript() {
    try { await navigator.clipboard.writeText(script); setToast('口播稿已复制') } catch { setToast('复制失败，请手动选择文本复制') }
  }

  return (
    <div className="app-shell">
      {mobileNav && <button className="nav-backdrop" aria-label="关闭导航" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar ${mobileNav ? 'is-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark" aria-hidden="true"><GraduationCap size={23} /></div>
          <div><strong>知富</strong><span>理财成长工作台</span></div>
          <button className="mobile-close icon-button" aria-label="关闭导航" onClick={() => setMobileNav(false)}><X size={20} /></button>
        </div>
        <nav className="main-nav" aria-label="主导航">
          <p className="nav-caption">我的学习空间</p>
          {navItems.map(item => { const active = view === item.id || (view === 'bookStudy' && item.id === 'library'); return <button key={item.id} className={active ? 'active' : ''} onClick={() => navigate(item.id)}><item.icon size={19} /><span>{item.label}</span>{active && <ChevronRight size={16} />}</button> })}
        </nav>
        <div className="sidebar-journey">
          <div className="journey-top"><span>24 个月成长计划</span><strong>8%</strong></div>
          <div className="progress-track"><span style={{ width: lessonDone ? '12%' : '8%' }} /></div>
          <p>当前：财务启蒙 · 第 1 阶段</p>
          <button onClick={() => navigate('path')}>查看完整路径 <ArrowRight size={15} /></button>
        </div>
        <div className="sidebar-foot"><BookOpen size={16} /><span>学习记录仅保存于此浏览器</span></div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-title"><button className="menu-button icon-button" aria-label="打开导航" onClick={() => setMobileNav(true)}><Menu size={21} /></button><span>知富工作台</span><ChevronRight size={14} /><strong>{currentView}</strong></div>
          <div className="topbar-right"><span className="local-badge"><Circle size={7} fill="currentColor" /> {import.meta.env.VITE_STATIC_DEPLOY === 'true' ? 'GitHub静态版' : '实时行情版'}</span><button className="icon-button model-settings-button" aria-label="大模型设置" title="大模型设置" onClick={openModelSettings}><Settings2 size={18} /></button><div className="avatar" title="学习者">学</div></div>
        </header>

        <main>
          {view === 'bookStudy' && learningBook && <BookStudyCenter
            key={learningBook.id}
            book={learningBook}
            file={bookFiles[learningBook.id]}
            onFileSelect={connectBookFile}
            onBack={() => navigate(studyReturnView)}
            backLabel={studyReturnView === 'path' ? '返回成长路径' : '返回书架'}
            onNotify={setToast}
            onProgress={updateBookProgress}
            modelConfig={modelConfig}
            onOpenModelSettings={openModelSettings}
          />}

          {view === 'overview' && <>
            <section className="page-heading overview-heading">
              <div><p className="eyebrow">MY LEARNING JOURNEY</p><h1>把理财，学成一项<span>终身能力。</span></h1><p>不追热点，从理解自己的财务开始。今天只需完成一小步。</p></div>
              <div className="streak"><Flame size={19} /><strong>连续学习 6 天</strong><span>本周已学习 126 分钟</span></div>
            </section>
            <div className="overview-grid">
              <div className="overview-main">
                <section className="lesson-hero">
                  <div className="lesson-copy"><div className="lesson-label"><span>正在进行</span> 第 1 阶段 · 财务启蒙</div><h2>先建立安全垫，<br />再谈投资收益。</h2><p>第 04 课 · 认识资产与负债</p><button className="primary-button" onClick={() => setLessonOpen(true)}>{lessonDone ? '复习本课' : '继续学习'} <ArrowRight size={18} /></button></div>
                  <div className="lesson-progress"><div className="progress-ring" style={{ '--value': lessonDone ? '100%' : '32%' } as React.CSSProperties}><div><strong>{lessonDone ? '100' : '32'}<small>%</small></strong><span>本课进度</span></div></div><p><Clock3 size={15} /> 约 12 分钟</p></div>
                </section>

                <section className="section-block roadmap-preview">
                  <div className="section-title"><div><p className="eyebrow">LEARNING PATH</p><h2>你的成长路线</h2></div><button className="text-button" onClick={() => navigate('path')}>全部 {stages.length} 个阶段 <ArrowRight size={16} /></button></div>
                  <div className="mini-roadmap">
                    {stages.map((stage, index) => <button key={stage.title} className={index === 0 ? 'current' : ''} onClick={() => { setExpandedStage(index); navigate('path') }}><span className="mini-node">{index === 0 ? '01' : <LockKeyhole size={14} />}</span><strong>{stage.title}</strong><small>{stagePeriods[stage.title] ?? stage.period}</small></button>)}
                  </div>
                </section>

                <section className="section-block continue-block">
                  <div className="section-title"><div><p className="eyebrow">KEEP THE LOOP</p><h2>让学习形成闭环</h2></div></div>
                  <div className="loop-list">
                    <button onClick={() => navigate('library')}><BookOpen size={21} /><div><strong>读一本好书</strong><span>继续《小狗钱钱》 · 已读 68%</span></div><ArrowRight size={18} /></button>
                    <button onClick={() => startNote()}><NotebookPen size={21} /><div><strong>写一篇总结</strong><span>把“知道”变成“自己的理解”</span></div><ArrowRight size={18} /></button>
                    <button onClick={() => navigate('lab')}><FlaskConical size={21} /><div><strong>做一次模拟实验</strong><span>用真实行情和虚拟资金验证学习成果</span></div><ArrowRight size={18} /></button>
                    <button onClick={() => navigate('studio')}><MessageSquareText size={21} /><div><strong>输出一条口播</strong><span>用通俗表达检验是否真正学会</span></div><ArrowRight size={18} /></button>
                  </div>
                </section>
              </div>

              <aside className="right-rail">
                <section className="today-panel"><div className="panel-heading"><div><p className="eyebrow">TODAY</p><h2>今日学习清单</h2></div><span>{completedTasks}/{tasks.length}</span></div><div className="task-list">{tasks.map(task => <label key={task.id} className={task.done ? 'done' : ''}><input type="checkbox" checked={task.done} onChange={() => toggleTask(task.id)} /><span className="custom-check">{task.done && <Check size={14} />}</span><span><strong>{task.label}</strong><small>{task.meta}</small></span></label>)}</div><div className="weekly-goal"><div><span>本周目标</span><strong>126 / 180 分钟</strong></div><div className="progress-track"><span style={{ width: '70%' }} /></div></div></section>
                <section className="tip-panel"><Lightbulb size={21} /><p className="eyebrow">今日一点</p><blockquote>“先求知，再投资。不要用真金白银去验证一个自己还讲不明白的方法。”</blockquote><button onClick={() => startNote()}>记下我的理解 <ArrowRight size={15} /></button></section>
                <section className="next-review"><div><CheckCircle2 size={20} /><strong>阶段复盘</strong></div><p>完成本阶段 12 课后，将解锁财务体检与阶段测评。</p><span>已完成 4 / 12 课</span></section>
              </aside>
            </div>
          </>}

          {view === 'path' && <>
            <section className="page-heading"><div><p className="eyebrow">24-MONTH ROADMAP</p><h1>从零基础，到独立判断。</h1><p>每个阶段拆成具体学习目标，每项目标都有完成标准、对应书籍和B站视频；上传原书后即可开始学习。</p></div><div className="heading-stat"><strong>{stages.length}</strong><span>个系统阶段</span></div></section>
            <div className="path-layout">
              <section className="timeline">{stages.map((stage, index) => <article key={stage.title} className={`stage ${index === 0 ? 'current' : ''} ${expandedStage === index ? 'expanded' : ''}`}><div className="stage-summary-wrap"><button className="stage-summary" onClick={() => setExpandedStage(expandedStage === index ? -1 : index)} aria-expanded={expandedStage === index}><span className="stage-node">{index === 0 ? '01' : String(index + 1).padStart(2, '0')}</span><div className="stage-title"><span>{stagePeriods[stage.title] ?? stage.period} · {index === 0 ? '进行中' : '待解锁'}</span><h2>{stage.title}</h2><p>{stage.subtitle}</p></div><ChevronDown size={20} /></button><button className="stage-period-edit" aria-label={`编辑${stage.title}学习时间`} title="编辑阶段时间" onClick={() => openPeriodEditor(index)}><Pencil size={15} /><span>编辑时间</span></button></div>{expandedStage === index && <div className="stage-detail"><p>{stage.goal}</p><StageObjectives stage={stage} onUpload={openUpload} /><div className="stage-outcome"><Target size={20} /><div><strong>阶段通关任务</strong><p>{stage.outcome}</p><span>{stage.assessment}</span></div></div>{index === 0 && <button className="primary-button small" onClick={() => setLessonOpen(true)}>学习当前课程 <ArrowRight size={16} /></button>}</div>}</article>)}</section>
              <aside className="path-aside"><p className="eyebrow">LIFELONG LEARNING</p><h2>毕业不是终点</h2><p>24 个月后，工作台将切换为终身学习模式，用持续输入与定期复盘保持认知更新。</p>{['每月一个主题深读', '每季一次知识复盘', '每年更新个人原则', '持续输出科普作品'].map((item, i) => <div className="lifelong-row" key={item}><span>0{i + 1}</span><strong>{item}</strong></div>)}<div className="target-note"><Target size={20} /><p>目标不是承诺收益，而是做到<span>懂原理、会分析、能复盘、善表达。</span></p></div></aside>
            </div>
          </>}

          {view === 'library' && <>
            <section className="page-heading"><div><p className="eyebrow">PERSONAL LIBRARY</p><h1>把好书，读成自己的东西。</h1><p>推荐书单只用于选书；上传自己的 PDF、EPUB、DOCX、MOBI、TXT、MD 原文件后，即可生成框架并开始费曼学习。</p></div><button className="primary-button" onClick={() => openUpload()}><Upload size={18} /> 上传书籍</button></section>
            <div className="library-tools"><label className="search-box"><Search size={18} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="搜索书名或作者" aria-label="搜索书籍" />{query && <button aria-label="清空搜索" onClick={() => setQuery('')}><X size={16} /></button>}</label><label className="category-filter"><span>学习分类</span><select value={category} onChange={e => setCategory(e.target.value)}>{['全部', '财务启蒙', '预算与保障', '投资基础', '资产配置', '财税与财会', '研究与实践', '体系与表达', '我的资料'].map(item => <option key={item}>{item}</option>)}</select></label><span className="book-count">{filteredBooks.length} 本资料</span></div>
            {filteredBooks.length ? <section className="book-grid">{filteredBooks.map((book, index) => <article className="book-card" key={book.id}><button className="book-main" onClick={() => openBook(book)}><div className={`book-cover cover-${index % 4}`}><span>{book.category}</span><strong>{book.title}</strong><small>{book.author}</small><i>{book.format}</i></div><div className="book-info"><div><span>{book.level}</span><span>{book.format}{book.size ? ` · ${book.size}` : ''}</span></div><h2>{book.title}</h2><p>{book.author}</p><div className="reading-progress"><div className="progress-track"><span style={{ width: `${book.progress}%` }} /></div><small>{book.progress ? `已读 ${book.progress}%` : '尚未开始'}</small></div></div></button><div className="book-actions"><button className="book-note" onClick={() => startNote(book.title)}><NotebookPen size={15} /> 写读书笔记</button><button className="book-action" aria-label={`编辑《${book.title}》`} onClick={() => openBookEditor(book)}><Pencil size={15} /> 编辑</button><button className="book-action delete" aria-label={`删除《${book.title}》`} onClick={() => setDeletingBook(book)}><Trash2 size={15} /> 删除</button></div></article>)}</section> : <div className="empty-state"><Search size={28} /><h2>没有找到相关资料</h2><p>换个关键词或分类试试。</p><button className="secondary-button" onClick={() => { setQuery(''); setCategory('全部') }}>清除筛选</button></div>}
          </>}

          {view === 'lab' && <FinanceLab onNotify={setToast} />}

          {view === 'notes' && <>
            <section className="page-heading"><div><p className="eyebrow">LEARNING NOTES</p><h1>写下来，才是真正学会。</h1><p>记录概念、自己的理解和下一步行动，不让学习只停留在“看过”。</p></div><button className="primary-button" onClick={() => startNote()}><Plus size={18} /> 新建笔记</button></section>
            <div className="notes-layout"><aside className="notes-list"><div className="notes-list-head"><strong>全部笔记</strong><span>{notes.length} 篇</span></div>{notes.length ? notes.map(note => <button key={note.id} className={activeNoteId === note.id ? 'active' : ''} onClick={() => chooseNote(note)}><FileText size={17} /><span><strong>{note.title}</strong><small>{note.book} · {note.updatedAt}</small></span></button>) : <p className="notes-empty">还没有笔记，从第一篇开始吧。</p>}<div className="note-prompt"><Lightbulb size={17} /><p>不知道写什么？试试：<br />我学到了什么？<br />哪一点改变了我？<br />接下来准备怎么做？</p></div></aside><section className="note-editor"><div className="editor-toolbar"><span>{activeNoteId ? '编辑笔记' : '新笔记'}</span><div><button className="icon-button" title="导出笔记" aria-label="导出笔记" onClick={() => noteContent.trim() ? downloadText(`${noteTitle || '理财笔记'}.md`, `# ${noteTitle}\n\n关联书籍：${noteBook}\n\n${noteContent}`) : setToast('请先写一点内容')}><Download size={18} /></button><button className="icon-button danger" title="删除笔记" aria-label="删除笔记" onClick={deleteNote}><Trash2 size={18} /></button></div></div><label className="field"><span>笔记标题</span><input value={noteTitle} onChange={e => setNoteTitle(e.target.value)} placeholder="用一句话概括这次收获" /></label><label className="field"><span>关联书籍 / 课程</span><select value={noteBook} onChange={e => setNoteBook(e.target.value)}>{books.map(book => <option key={book.id}>{book.title}</option>)}</select></label><label className="field content-field"><span>我的总结</span><textarea value={noteContent} onChange={e => setNoteContent(e.target.value)} placeholder={'今天我学到了……\n\n我的理解是……\n\n接下来我会……'} /></label><div className="editor-footer"><span>{noteContent.length} 字 · 点击保存后存入当前浏览器</span><button className="primary-button small" onClick={saveNote}><Check size={17} /> 保存笔记</button></div></section></div>
          </>}

          {view === 'studio' && <>
            <section className="page-heading"><div><p className="eyebrow">SHORT VIDEO STUDIO</p><h1>把复杂知识，讲给普通人听。</h1><p>从学习笔记提炼选题，生成口播初稿，再用自己的表达进行修改。</p></div><span className="prototype-label"><Sparkles size={16} /> 首版为模板生成</span></section>
            <div className="studio-layout"><section className="script-settings"><div className="panel-heading"><div><p className="eyebrow">CONTENT BRIEF</p><h2>创作设置</h2></div></div><label className="field"><span>从笔记带入</span><select defaultValue="" onChange={e => { const note = notes.find(n => n.id === e.target.value); if (note) { setTopic(note.title); setKeyPoint(note.content.split('\n')[0].slice(0, 80)); setToast('已带入笔记主题与核心观点') } }}><option value="">选择一篇学习笔记</option>{notes.map(note => <option key={note.id} value={note.id}>{note.title}</option>)}</select></label><label className="field"><span>视频主题</span><input value={topic} onChange={e => setTopic(e.target.value)} /></label><label className="field"><span>最想讲清的一点</span><textarea className="point-input" value={keyPoint} onChange={e => setKeyPoint(e.target.value)} /></label><div className="two-fields"><label className="field"><span>目标观众</span><select value={audience} onChange={e => setAudience(e.target.value)}><option>理财新手</option><option>年轻职场人</option><option>家庭财务管理者</option></select></label><label className="field"><span>视频时长</span><select value={duration} onChange={e => setDuration(e.target.value)}><option>60 秒</option><option>90 秒</option><option>3 分钟</option></select></label></div><div className="field"><span>表达风格</span><div className="style-options">{['通俗型', '故事型', '犀利型'].map(item => <button type="button" key={item} className={style === item ? 'active' : ''} onClick={() => setStyle(item)}>{item}</button>)}</div></div><button className="primary-button generate-button" onClick={() => { if (!topic.trim()) { setToast('请先填写视频主题'); return } setScript(makeScript(topic, keyPoint, audience, duration, style)); setToast('口播初稿已生成，可继续修改') }}><Sparkles size={18} /> 生成口播初稿</button><p className="generation-note">当前使用内置结构模板演示，正式版可接入 AI 进行个性化改写。</p></section><section className="script-preview"><div className="preview-toolbar"><div><span className="status-dot" />口播稿预览</div>{script && <div><button className="icon-button" title="复制文稿" aria-label="复制文稿" onClick={copyScript}><Copy size={18} /></button><button className="icon-button" title="下载文稿" aria-label="下载文稿" onClick={() => downloadText(`${topic}-口播稿.txt`, script, 'text/plain;charset=utf-8')}><Download size={18} /></button></div>}</div>{script ? <textarea className="script-output" value={script} onChange={e => setScript(e.target.value)} aria-label="生成的口播稿" /> : <div className="script-empty"><MessageSquareText size={35} /><h2>一条口播，从一次学习开始</h2><p>填写左侧主题和核心观点，生成包含开场钩子、知识讲解、行动引导与风险提示的完整初稿。</p><div><span>01 开场吸引</span><span>02 讲清一点</span><span>03 行动收尾</span></div></div>}<div className="compliance-note"><CheckCircle2 size={17} /><p>内容用于知识分享，不推荐具体产品，不承诺收益；发布前请自行核对事实与平台规范。</p></div></section></div>
          </>}
        </main>
        <footer className="app-footer">知富 · 理财学习工作台 <span>仅用于学习，不构成投资或税务建议；税务事项以官方最新规定为准</span></footer>
      </div>

      <nav className="mobile-bottom-nav" aria-label="手机快捷导航">
        {navItems.map(item => { const active = view === item.id || (view === 'bookStudy' && item.id === 'library'); return <button key={item.id} className={active ? 'active' : ''} aria-label={item.label} aria-current={active ? 'page' : undefined} onClick={() => navigate(item.id)}><item.icon size={18} /><span>{item.shortLabel}</span></button> })}
      </nav>

      <Dialog.Root open={lessonOpen} onOpenChange={setLessonOpen}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content lesson-dialog"><Dialog.Close className="dialog-close icon-button" aria-label="关闭课程"><X size={20} /></Dialog.Close><p className="eyebrow">LESSON 04 · 12 MIN</p><Dialog.Title>认识资产与负债</Dialog.Title><Dialog.Description>财务启蒙 · 第 1 阶段</Dialog.Description><div className="lesson-body"><h3>本课学习目标</h3><p>能够用自己的话区分资产与负债，并开始盘点个人财务现状。</p><h3>核心概念</h3><p>在入门学习中，可以先把资产理解为“你拥有、具有经济价值的东西”，把负债理解为“你需要偿还的义务”。房子、车子并不能脱离贷款、用途与现金流被简单归类。</p><div className="lesson-example"><Lightbulb size={20} /><p><strong>想一想</strong>同样是一套房，自住和出租对你的现金流有什么不同？</p></div><h3>课后行动</h3><p>列出你的现金、存款、投资与未偿贷款，先完成记录，不急着评价好坏。</p></div><button className="primary-button" onClick={() => { setLessonDone(true); setTasks(items => items.map(item => item.id === 1 ? { ...item, done: true } : item)); setLessonOpen(false); setToast('本课已完成，进度已更新') }}><CheckCircle2 size={18} /> {lessonDone ? '完成复习' : '完成本节学习'}</button></Dialog.Content></Dialog.Portal></Dialog.Root>

      <Dialog.Root open={editingStage !== null} onOpenChange={open => !open && setEditingStage(null)}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content period-dialog"><Dialog.Close className="dialog-close icon-button" aria-label="关闭时间编辑"><X size={20} /></Dialog.Close><p className="eyebrow">CUSTOMIZE YOUR PACE</p><Dialog.Title>{editingStage !== null ? `编辑${stages[editingStage].title}时间` : '编辑阶段时间'}</Dialog.Title><Dialog.Description>根据自己的工作与学习节奏调整，例如“第 1—3 月”或“2027 年春季”。</Dialog.Description><label className="field period-field"><span>阶段学习时间</span><input autoFocus maxLength={40} value={periodDraft} onChange={event => setPeriodDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') saveStagePeriod() }} placeholder="第 1—2 月" /></label>{periodError && <p className="upload-error" role="alert">{periodError}</p>}<button className="primary-button" onClick={saveStagePeriod}><Check size={17} /> 保存学习时间</button></Dialog.Content></Dialog.Portal></Dialog.Root>

      <Dialog.Root open={settingsOpen} onOpenChange={setSettingsOpen}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content model-dialog"><Dialog.Close className="dialog-close icon-button" aria-label="关闭大模型设置"><X size={20} /></Dialog.Close><p className="eyebrow">OPTIONAL AI PROVIDER</p><Dialog.Title>自定义大模型</Dialog.Title><Dialog.Description>填写你自己的 OpenAI 兼容服务。API Key 只保存在当前标签页会话，关闭标签页后清除，不写入项目或 GitHub。服务商需允许浏览器跨域访问。</Dialog.Description><div className="model-privacy"><Settings2 size={17} /><p>不填写时：动态版使用平台模型，GitHub 静态版使用本地学习框架。填写后，书籍任务规划和费曼追问优先使用你的模型。</p></div><label className="field"><span>接口地址（Base URL）</span><input value={modelDraft.baseUrl} onChange={event => setModelDraft(draft => ({ ...draft, baseUrl: event.target.value }))} placeholder="https://your-provider.example/v1" autoComplete="off" /></label><label className="field"><span>API Key</span><input type="password" value={modelDraft.apiKey} onChange={event => setModelDraft(draft => ({ ...draft, apiKey: event.target.value }))} placeholder="只保留在当前标签页会话" autoComplete="new-password" /></label><label className="field"><span>模型名称</span><input value={modelDraft.model} onChange={event => setModelDraft(draft => ({ ...draft, model: event.target.value }))} placeholder="your-model-id" autoComplete="off" /></label>{modelStatus && <p className="model-status" role="status">{modelStatus}</p>}<div className="model-actions"><button className="secondary-button" onClick={testModelConnection} disabled={modelTesting}>{modelTesting ? '正在测试…' : '测试连接'}</button><button className="primary-button" onClick={saveModelSettings}><Check size={16} /> 保存配置</button></div>{modelConfig && <button className="text-button clear-model" onClick={removeModelSettings}><Trash2 size={15} /> 清除已保存配置</button>}</Dialog.Content></Dialog.Portal></Dialog.Root>

      <Dialog.Root open={!!bookDraft} onOpenChange={open => { if (!open) setBookDraft(null) }}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content book-edit-dialog"><Dialog.Close className="dialog-close icon-button" aria-label="关闭书籍编辑"><X size={20} /></Dialog.Close><p className="eyebrow">EDIT BOOK</p><Dialog.Title>编辑书籍信息</Dialog.Title><Dialog.Description>修改书名、作者和分类；文件格式、阅读进度及原文件保持不变。</Dialog.Description>{bookDraft && <><p className="model-status">格式：{bookDraft.format} · 阅读进度：{bookDraft.progress}% · 学习记录继续保留</p><label className="field"><span>书籍名称</span><input autoFocus maxLength={200} value={bookDraft.title} onChange={event => setBookDraft(draft => draft ? { ...draft, title: event.target.value } : draft)} /></label><label className="field"><span>作者</span><input maxLength={100} value={bookDraft.author} onChange={event => setBookDraft(draft => draft ? { ...draft, author: event.target.value } : draft)} /></label><div className="two-fields"><label className="field"><span>学习分类</span><input maxLength={50} value={bookDraft.category} onChange={event => setBookDraft(draft => draft ? { ...draft, category: event.target.value } : draft)} /></label><label className="field"><span>难度 / 阶段</span><input maxLength={100} value={bookDraft.level} onChange={event => setBookDraft(draft => draft ? { ...draft, level: event.target.value } : draft)} /></label></div><label className="field"><span>书籍说明</span><textarea className="point-input" maxLength={500} value={bookDraft.description} onChange={event => setBookDraft(draft => draft ? { ...draft, description: event.target.value } : draft)} /></label>{bookEditError && <p className="upload-error" role="alert">{bookEditError}</p>}<button className="primary-button" onClick={saveBookEdit}><Check size={17} /> 保存书籍信息</button></>}</Dialog.Content></Dialog.Portal></Dialog.Root>

      <Dialog.Root open={!!deletingBook} onOpenChange={open => { if (!open) setDeletingBook(null) }}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content reset-dialog"><Dialog.Close className="dialog-close icon-button" aria-label="关闭删除确认"><X size={20} /></Dialog.Close><Dialog.Title>删除《{deletingBook?.title}》？</Dialog.Title><Dialog.Description>将从当前浏览器删除这本书，以及它的学习框架、任务和复习记录。相关学习笔记会保留，此操作不可撤销。</Dialog.Description><div className="dialog-actions"><button className="secondary-button" onClick={() => setDeletingBook(null)}>取消</button><button className="primary-button danger-confirm" onClick={deleteBook}><Trash2 size={17} /> 确认删除</button></div></Dialog.Content></Dialog.Portal></Dialog.Root>

      <Dialog.Root open={uploadOpen} onOpenChange={open => { setUploadOpen(open); if (!open) { setSelectedFile(null); setUploadContext(null); setUploadError('') } }}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content upload-dialog"><Dialog.Close className="dialog-close icon-button" aria-label="关闭上传"><X size={20} /></Dialog.Close><p className="eyebrow">START DEEP LEARNING</p><Dialog.Title>{uploadContext ? `上传《${uploadContext.title}》` : '上传原书，开始学习'}</Dialog.Title><Dialog.Description>{uploadContext ? `${uploadContext.stageTitle} · ${uploadContext.objectiveTitle}。` : ''}支持 PDF、EPUB、DOCX、MOBI、TXT、MD；单文件不超过 80MB。扫描版 PDF 请先 OCR，加密文件请先解密。</Dialog.Description><button className="upload-zone" onClick={() => fileRef.current?.click()}><FolderUp size={34} /><strong>{selectedFile ? selectedFile.name : '点击选择本地原书文件'}</strong><span>{selectedFile ? `${formatFileSize(selectedFile.size)} · 再次点击可更换` : '本地解析 · 按页或学习段拆分 · 自动生成学习框架'}</span></button><input ref={fileRef} hidden type="file" accept=".pdf,.epub,.docx,.mobi,.txt,.md" onChange={e => { const file = e.target.files?.[0] ?? null; if (file) { const error = validateBookFile(file); if (error) { setUploadError(error); e.target.value = ''; setSelectedFile(null); return } } setUploadError(''); setSelectedFile(file) }} />{uploadError && <p className="upload-error" role="alert">{uploadError}</p>}<div className="upload-notice"><LockKeyhole size={16} /><p>原文件仅在当前会话本地解析，不会上传服务器，刷新后需重新选择。AI只接收学习所需的内容片段，并会消耗网站所有者的API额度；框架、讲解和复习记录保存在当前浏览器。</p></div><button className="primary-button" onClick={uploadBook}><BookOpen size={18} /> 生成框架并开始学习</button></Dialog.Content></Dialog.Portal></Dialog.Root>

      <Dialog.Root open={!!selectedBook} onOpenChange={open => !open && setSelectedBook(null)}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content book-dialog"><Dialog.Close className="dialog-close icon-button" aria-label="关闭书籍详情"><X size={20} /></Dialog.Close>{selectedBook && <><p className="eyebrow">{selectedBook.category} · {selectedBook.level}</p><Dialog.Title>{selectedBook.title}</Dialog.Title><Dialog.Description>{selectedBook.author} · 推荐选书</Dialog.Description><p className="book-description">{selectedBook.description}</p><div className="recommendation-note"><BookOpen size={18} /><p>这本书目前只是选书建议。上传你已准备好的原书文件后，才能生成基于实际内容的学习框架，并开始逐段费曼训练。</p></div><div className="dialog-actions"><button className="secondary-button" onClick={() => startNote(selectedBook.title)}><NotebookPen size={17} /> 写选书笔记</button><button className="primary-button" onClick={() => { const book = selectedBook; setSelectedBook(null); openUpload({ title: book.title, author: book.author, stageTitle: '书籍资料', objectiveTitle: book.category, returnView: 'library' }) }}><Upload size={17} /> 上传原书开始学习</button></div></>}</Dialog.Content></Dialog.Portal></Dialog.Root>

      {toast && <div className="toast" role="status"><CheckCircle2 size={18} />{toast}</div>}
    </div>
  )
}
