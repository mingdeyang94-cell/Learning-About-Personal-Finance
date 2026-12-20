import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, BookOpen, Brain, CalendarDays, Check, CheckCircle2,
  ChevronLeft, ChevronRight, CircleHelp, Eye, EyeOff, FileUp, Lightbulb,
  LoaderCircle, MessageCircleQuestion, RefreshCw, Settings2, Sparkles, Target,
} from 'lucide-react'
import type { Book } from '../data/curriculum'
import { parseBookFile, type BookSegment } from '../lib/book-parser'
import { generateCustomObject, hasCustomModel, type CustomModelConfig, type LearningRequest } from '../lib/custom-model'

type AITask = { title: string; action: string; output: string; minutes: number }
type LearningTask = AITask & { id: string; segmentStart: number; segmentEnd: number; moduleIndex: number; done: boolean }
type TaskPlan = { source: 'AI' | '本地'; tasks: LearningTask[] }
type Framework = { coreQuestion: string; outcomes: string[]; modules: { title: string; focus: string; question: string }[]; finalTask: string; tasks?: AITask[]; source: 'AI' | '通用' }
type Challenge = { followUp: string; missingPoint: string; suggestion: string; source: 'AI' | '本地' }
type FeynmanEntry = {
  id: string; segmentIndex: number; segmentTitle: string; moduleTitle: string
  keywords: string; explanation: string; example: string; gaps: string
  confidence: 'mastered' | 'review'; createdAt: string; nextReview: string
  reviewStep: number; reviewCount: number
}

type Props = {
  book: Book
  file?: File
  onFileSelect: (file: File) => void
  onBack: () => void
  backLabel?: string
  onNotify: (message: string) => void
  onProgress: (progress: number) => void
  modelConfig?: CustomModelConfig | null
  onOpenModelSettings: () => void
}

const REVIEW_DAYS = [1, 3, 7, 14, 30]
const STATIC_DEPLOY = import.meta.env.VITE_STATIC_DEPLOY === 'true'
const ACCEPT = '.pdf,.epub,.docx,.mobi,.txt,.md'
const later = (days: number) => new Date(Date.now() + days * 86400000).toISOString()
const readJSON = <T,>(key: string, fallback: T): T => { try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback } catch { return fallback } }

function frameworkExcerpt(segments: BookSegment[]) {
  if (segments.length <= 6) return segments.map(item => item.text).join('\n\n').slice(0, 14000)
  const candidates = [0, 1, Math.floor(segments.length * .25), Math.floor(segments.length * .5), Math.floor(segments.length * .75), segments.length - 1]
  return [...new Set(candidates)].map(index => `【${segments[index].title}】\n${segments[index].text}`).join('\n\n').slice(0, 14000)
}

function localChallenge(excerpt: string, explanation: string): Challenge {
  const firstSentence = excerpt.split(/[。！？\n]/).map(item => item.trim()).find(item => item.length >= 8) ?? '本段核心观点'
  const topic = firstSentence.length <= 32 ? firstSentence : '本段核心观点'
  const hasReason = /因为|所以|因此|意味着|由于|导致/.test(explanation)
  const hasExample = /例如|比如|假设|\d|百分之|元|个月|年/.test(explanation)
  return {
    followUp: `请不用原文术语，再解释一次“${topic}”：它为什么重要，又在什么情况下不适用？`,
    missingPoint: !hasReason
      ? '目前的讲解更偏向结论，还缺少“为什么成立”的因果说明。'
      : !hasExample
        ? '已经解释了原因，但还缺少一个具体数字或生活案例来验证理解。'
        : '讲解已有逻辑和例子，还可以补充结论的适用条件与例外。',
    suggestion: '按“核心定义—为什么—我的数字例子—适用边界”的顺序再讲一次。这里是本地结构检查，用于提示思考，不做AI语义判分。',
    source: '本地',
  }
}

function fallbackFramework(book: Book): Framework {
  return {
    coreQuestion: `《${book.title}》试图解决什么问题，我如何把它转化为自己的理财知识？`,
    outcomes: ['画出全书核心概念地图', '能脱稿讲清关键原理', '能把原理放进生活案例', '形成一份可执行的实践总结'],
    modules: [
      { title: '概念地图', focus: '找出核心概念、定义和相互关系', question: '我能不用原书术语解释这些概念吗？' },
      { title: '逻辑与证据', focus: '理解作者如何推导观点及其适用边界', question: '这个结论为什么成立，在什么情况下不成立？' },
      { title: '案例与迁移', focus: '把书中方法放进个人财务情境', question: '我能举一个自己的例子说明它吗？' },
      { title: '输出与复盘', focus: '通过讲解、实践和回顾形成长期记忆', question: '我能教会别人，并指出自己的卡点吗？' },
    ],
    finalTask: '完成一份全书知识地图、至少三次费曼讲解和一份个人实践清单。',
    source: '通用',
  }
}

const DEFAULT_TASKS: AITask[] = [
  { title: '建立全书学习地图', action: '浏览学习框架与首个学习段，标记核心概念和想解决的问题。', output: '一张概念地图和问题清单', minutes: 20 },
  { title: '讲清核心概念', action: '阅读对应内容，提炼关键词并隐藏原文完成第一次脱稿讲解。', output: '一段自己的概念讲解', minutes: 30 },
  { title: '理解逻辑与适用边界', action: '找出观点成立的原因、证据和例外，使用AI或本地检查追问自己。', output: '一份因果与边界笔记', minutes: 35 },
  { title: '迁移到个人生活', action: '把书中方法放进自己的收入、支出或投资情境，补充具体数字。', output: '一个个人生活案例', minutes: 30 },
  { title: '回读卡点并再次讲解', action: '对照上次讲解找出遗漏，回读原书后重新脱稿表达。', output: '一次改进后的费曼讲解', minutes: 25 },
  { title: '形成实践输出', action: '整理概念、案例和行动原则，完成全书实践任务并安排复习。', output: '一份个人实践清单', minutes: 30 },
]

function normalizeFramework(data: Partial<Framework>, book: Book): Framework {
  const fallback = fallbackFramework(book)
  const modules = Array.isArray(data.modules) && data.modules.length >= 4 ? data.modules.slice(0, 4) : fallback.modules
  const outcomes = Array.isArray(data.outcomes) && data.outcomes.length >= 4 ? data.outcomes.slice(0, 4) : fallback.outcomes
  return {
    coreQuestion: data.coreQuestion || fallback.coreQuestion,
    outcomes,
    modules,
    finalTask: data.finalTask || fallback.finalTask,
    tasks: Array.isArray(data.tasks) ? data.tasks : undefined,
    source: 'AI',
  }
}

function buildTaskPlan(framework: Framework, segments: BookSegment[]): TaskPlan {
  const valid = (framework.tasks ?? []).filter(task => task?.title && task?.action && task?.output && Number.isFinite(task.minutes))
  const templates = valid.length === 6 ? valid : DEFAULT_TASKS
  const total = Math.max(1, segments.length)
  return {
    source: valid.length === 6 ? 'AI' : '本地',
    tasks: templates.map((task, index) => {
      const segmentStart = Math.min(Math.floor(index * total / templates.length), total - 1)
      const segmentEnd = Math.max(segmentStart, Math.min(Math.floor((index + 1) * total / templates.length) - 1, total - 1))
      return {
        ...task,
        minutes: Math.max(10, Math.min(90, Math.round(task.minutes))),
        id: `${framework.coreQuestion.slice(0, 12)}-${index}`,
        segmentStart,
        segmentEnd,
        moduleIndex: index % 4,
        done: false,
      }
    }),
  }
}

async function requestLearningAI<T>(input: LearningRequest, config?: CustomModelConfig | null): Promise<T> {
  if (hasCustomModel(config)) return generateCustomObject<T>(config, input)
  const response = await fetch('/api/learning/ai', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || '模型请求暂时失败')
  return data.result as T
}

export default function BookStudyCenter({ book, file, onFileSelect, onBack, backLabel = '返回书架', onNotify, onProgress, modelConfig, onOpenModelSettings }: Props) {
  const frameworkKey = `licai-framework-${book.id}`
  const entriesKey = `licai-feynman-${book.id}`
  const planKey = `licai-learning-plan-${book.id}`
  const [tab, setTab] = useState<'tasks' | 'framework' | 'session' | 'reviews'>('tasks')
  const [segments, setSegments] = useState<BookSegment[]>([])
  const [parsing, setParsing] = useState(false)
  const [parseError, setParseError] = useState('')
  const [parseNonce, setParseNonce] = useState(0)
  const [framework, setFramework] = useState<Framework | null>(() => readJSON<Framework | null>(frameworkKey, null))
  const [frameworkLoading, setFrameworkLoading] = useState(false)
  const [aiNotice, setAiNotice] = useState('')
  const [selectedModule, setSelectedModule] = useState(0)
  const [currentSegment, setCurrentSegment] = useState(0)
  const [step, setStep] = useState(1)
  const [hideOriginal, setHideOriginal] = useState(false)
  const [keywords, setKeywords] = useState('')
  const [explanation, setExplanation] = useState('')
  const [example, setExample] = useState('')
  const [gaps, setGaps] = useState('')
  const [confidence, setConfidence] = useState<'mastered' | 'review' | ''>('')
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const [challengeLoading, setChallengeLoading] = useState(false)
  const [challengeError, setChallengeError] = useState('')
  const [reviewingEntry, setReviewingEntry] = useState<FeynmanEntry | null>(null)
  const [showPrevious, setShowPrevious] = useState(false)
  const [entries, setEntries] = useState<FeynmanEntry[]>(() => readJSON<FeynmanEntry[]>(entriesKey, []))
  const [plan, setPlan] = useState<TaskPlan | null>(() => readJSON<TaskPlan | null>(planKey, null))
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)
  const modelConfigRef = useRef(modelConfig)
  useEffect(() => { modelConfigRef.current = modelConfig }, [modelConfig])

  useEffect(() => { localStorage.setItem(entriesKey, JSON.stringify(entries)) }, [entries, entriesKey])
  useEffect(() => { if (plan) localStorage.setItem(planKey, JSON.stringify(plan)) }, [plan, planKey])

  useEffect(() => {
    if (!file) return
    let cancelled = false
    setParsing(true); setParseError(''); setSegments([])
    parseBookFile(file).then(async parsed => {
      if (cancelled) return
      setSegments(parsed); setParsing(false)
      const saved = readJSON<Framework | null>(frameworkKey, null)
      if (saved) {
        setFramework(saved)
        setPlan(current => current ?? buildTaskPlan(saved, parsed))
        return
      }
      setFrameworkLoading(true)
      if (STATIC_DEPLOY && !hasCustomModel(modelConfigRef.current)) {
        const next = fallbackFramework(book)
        setFramework(next)
        setPlan(buildTaskPlan(next, parsed))
        setAiNotice('GitHub静态版使用本地学习框架，无需配置密钥')
        localStorage.setItem(frameworkKey, JSON.stringify(next))
        setFrameworkLoading(false)
        return
      }
      try {
        const result = await requestLearningAI<Partial<Framework>>({ action: 'framework', title: book.title, category: book.category, excerpt: frameworkExcerpt(parsed) }, modelConfigRef.current)
        const next = normalizeFramework(result, book)
        if (!cancelled) {
          setFramework(next)
          setPlan(buildTaskPlan(next, parsed))
          localStorage.setItem(frameworkKey, JSON.stringify(next))
        }
      } catch (error) {
        if (!cancelled) {
          const next = fallbackFramework(book)
          setFramework(next)
          setPlan(buildTaskPlan(next, parsed))
          setAiNotice(error instanceof Error ? error.message : 'AI暂不可用，已使用通用框架')
        }
      } finally { if (!cancelled) setFrameworkLoading(false) }
    }).catch(error => {
      if (!cancelled) { setParsing(false); setParseError(error instanceof Error ? error.message : '文件解析失败') }
    })
    return () => { cancelled = true }
  }, [file, book, frameworkKey, parseNonce])

  const sortedEntries = useMemo(() => [...entries].sort((a, b) => a.nextReview.localeCompare(b.nextReview)), [entries])
  const dueCount = entries.filter(entry => new Date(entry.nextReview).getTime() <= Date.now()).length
  const activeSegment = segments[currentSegment]
  const completedTasks = plan?.tasks.filter(task => task.done).length ?? 0
  const totalMinutes = plan?.tasks.reduce((sum, task) => sum + task.minutes, 0) ?? 0

  function resetSession() {
    setStep(1); setHideOriginal(false); setKeywords(''); setExplanation(''); setExample(''); setGaps(''); setConfidence(''); setChallenge(null); setChallengeError(''); setReviewingEntry(null); setShowPrevious(false)
  }
  function goToSegment(index: number) { setCurrentSegment(Math.max(0, Math.min(index, segments.length - 1))); setActiveTaskId(null); resetSession() }
  function startModule(index: number) { setSelectedModule(index); setActiveTaskId(null); resetSession(); setTab('session') }
  function startTask(task: LearningTask) {
    resetSession()
    setActiveTaskId(task.id)
    setCurrentSegment(task.segmentStart)
    setSelectedModule(task.moduleIndex)
    setTab('session')
  }
  function toggleTask(id: string) {
    setPlan(current => current ? { ...current, tasks: current.tasks.map(task => task.id === id ? { ...task, done: !task.done } : task) } : current)
  }
  function nextStep() {
    if (step === 1 && !keywords.trim()) { onNotify('先写下本段的关键词'); return }
    if (step === 2 && !explanation.trim()) { onNotify('先不看原文，用自己的话讲一次'); return }
    if (step === 3 && !example.trim()) { onNotify('请补充一个自己的生活案例'); return }
    if (step === 1) setHideOriginal(true)
    setStep(value => Math.min(4, value + 1))
  }
  async function askChallenge() {
    if (!explanation.trim()) { onNotify('先写下自己的讲解，再让AI追问'); return }
    setChallengeLoading(true); setChallengeError(''); setChallenge(null)
    if (STATIC_DEPLOY && !hasCustomModel(modelConfig)) {
      setChallenge(localChallenge(activeSegment.text, explanation))
      setChallengeLoading(false)
      return
    }
    try {
      const result = await requestLearningAI<Omit<Challenge, 'source'>>({ action: 'challenge', title: book.title, category: book.category, excerpt: activeSegment.text.slice(0, 14000), explanation }, modelConfig)
      setChallenge({ ...result, source: 'AI' as const })
    } catch (error) { setChallengeError(error instanceof Error ? error.message : 'AI追问暂时不可用') }
    finally { setChallengeLoading(false) }
  }
  function startReview(entry: FeynmanEntry) {
    setCurrentSegment(Math.min(entry.segmentIndex, Math.max(0, segments.length - 1)))
    const moduleIndex = framework?.modules.findIndex(item => item.title === entry.moduleTitle) ?? 0
    setSelectedModule(moduleIndex >= 0 ? moduleIndex : 0)
    resetSession(); setActiveTaskId(null); setReviewingEntry(entry); setKeywords(entry.keywords); setStep(2); setHideOriginal(true); setTab('session')
    onNotify('先不看上次答案，重新讲一遍，再对照检查')
  }
  function saveEntry() {
    if (!confidence) { onNotify('请选择“能讲清”或“需要回读”'); return }
    const now = new Date().toISOString()
    if (reviewingEntry) {
      const nextStep = confidence === 'mastered' ? Math.min(reviewingEntry.reviewStep + 1, REVIEW_DAYS.length - 1) : 0
      setEntries(items => items.map(item => item.id === reviewingEntry.id ? {
        ...item, keywords, explanation, example, gaps, confidence, createdAt: now,
        nextReview: later(REVIEW_DAYS[nextStep]), reviewStep: nextStep, reviewCount: item.reviewCount + 1,
      } : item))
      onNotify('复习完成，已安排下次回顾')
      resetSession()
      setTab('reviews')
      return
    } else {
      const entry: FeynmanEntry = {
        id: `${Date.now()}`, segmentIndex: currentSegment, segmentTitle: activeSegment.title,
        moduleTitle: framework?.modules[selectedModule]?.title ?? '自由学习', keywords, explanation, example, gaps,
        confidence, createdAt: now, nextReview: later(1), reviewStep: 0, reviewCount: 0,
      }
      setEntries(items => [entry, ...items])
    }
    onProgress(Math.round(((currentSegment + 1) / segments.length) * 100))
    if (activeTaskId) setPlan(current => current ? { ...current, tasks: current.tasks.map(task => task.id === activeTaskId ? { ...task, done: true } : task) } : current)
    onNotify('费曼讲解已保存，明天记得复习')
    if (currentSegment < segments.length - 1) goToSegment(currentSegment + 1)
    else { resetSession(); setTab('reviews') }
  }

  return <section className="book-study">
    <div className="study-top"><button className="text-button" onClick={onBack}><ArrowLeft size={17} /> {backLabel}</button><div><span>{book.format} · {book.level}</span><h1>《{book.title}》</h1><p>上传书籍学习 · 文本学习模式不保留原书排版</p></div><span className="study-local"><FileUp size={15} /> 原文件仅保留在本次会话</span></div>

    {!file ? <div className="reconnect-file"><FileUp size={34} /><h2>重新选择原书文件，继续学习</h2><p>学习框架和费曼记录仍在当前浏览器。原文件只在本地解析，不会上传服务器；仅学习所需的内容片段会用于AI框架与追问，刷新后需重新选择原书。</p><label className="primary-button file-button"><FileUp size={18} /> 选择 {book.format} 原文件<input hidden type="file" accept={ACCEPT} onChange={event => { const selected = event.target.files?.[0]; if (selected) onFileSelect(selected) }} /></label></div> : <>
      <div className="study-tabs"><button className={tab === 'tasks' ? 'active' : ''} onClick={() => setTab('tasks')}><Target size={17} /> 学习任务</button><button className={tab === 'framework' ? 'active' : ''} onClick={() => setTab('framework')}><BookOpen size={17} /> 学习框架</button><button className={tab === 'session' ? 'active' : ''} onClick={() => setTab('session')} disabled={!framework || parsing || !!parseError || !segments.length}><Brain size={17} /> 费曼训练</button><button className={tab === 'reviews' ? 'active' : ''} onClick={() => setTab('reviews')}><CalendarDays size={17} /> 间隔复习 {entries.length > 0 && <span>{entries.length}</span>}</button></div>

      {(parsing || frameworkLoading) && <div className="study-loading"><LoaderCircle size={30} className="is-spinning" /><h2>{parsing ? '正在解析上传的书籍…' : '正在根据书籍内容规划学习任务与框架…'}</h2><p>{parsing ? 'PDF按页拆分，其他格式按学习段拆分。' : STATIC_DEPLOY && !hasCustomModel(modelConfig) ? '正在准备无需密钥的本地学习框架。' : hasCustomModel(modelConfig) ? '将使用你在当前标签页配置的模型，只分析学习内容片段。' : '只分析内容片段，不虚构原书目录或页码。AI调用会消耗网站所有者的API额度。'}</p></div>}
      {parseError && <div className="parse-error"><CircleHelp size={24} /><h2>暂时无法读取这本书</h2><p>{parseError}</p><button className="secondary-button" onClick={() => setParseNonce(value => value + 1)}><RefreshCw size={16} /> 重新解析</button></div>}

      {!parsing && !frameworkLoading && !parseError && framework && plan && tab === 'tasks' && <div className="task-plan-view">
        <section className="plan-overview"><div><p className="eyebrow">YOUR BOOK ACTION PLAN</p><h2>把整本书，拆成今天能完成的任务。</h2><p>{plan.source === 'AI' ? 'AI根据实际上传内容规划，页码与学习段由本地文件确定。' : '根据学习框架和实际页数生成，无需等待模型也可以开始学习。'}</p></div><div className="plan-metrics"><span><strong>{plan.tasks.length}</strong>项任务</span><span><strong>{totalMinutes}</strong>分钟</span><span><strong>{completedTasks}</strong>已完成</span></div><button className="secondary-button model-config-link" onClick={onOpenModelSettings}><Settings2 size={16} /> {hasCustomModel(modelConfig) ? '管理我的大模型' : '配置大模型'}</button></section>
        <section className="feynman-guide"><div><p className="eyebrow">HOW FEYNMAN WORKS HERE</p><h2>费曼学习法，落实到每一次训练。</h2><p>点击任一任务开始学习后，右侧训练区会强制你完成以下闭环，而不是只读一遍。</p></div><div className="feynman-guide-steps">{[
          ['01 提炼', '读原文，只写能帮助回忆的关键词'],
          ['02 讲解', '自动隐藏原文，用自己的话讲并接受追问'],
          ['03 举例', '加入生活数字、类比和仍然不懂的卡点'],
          ['04 自评', '判断是否真懂，生成1、3、7、14、30天复习'],
        ].map(([title, text]) => <div key={title}><strong>{title}</strong><p>{text}</p></div>)}</div></section>
        <div className="learning-task-list">{plan.tasks.map((task, index) => <article key={task.id} className={task.done ? 'done' : ''}><button className="task-check" aria-label={`${task.done ? '标记未完成' : '标记完成'}：${task.title}`} onClick={() => toggleTask(task.id)}>{task.done && <Check size={16} />}</button><div className="task-content"><div className="task-meta"><span>任务 {String(index + 1).padStart(2, '0')} · {task.segmentStart === task.segmentEnd ? segments[task.segmentStart]?.title : `${segments[task.segmentStart]?.title}—${segments[task.segmentEnd]?.title}`}</span><span>{task.minutes} 分钟</span></div><h3>{task.title}</h3><p>{task.action}</p><div className="task-output"><Target size={15} /><span>产出：{task.output}</span></div></div><button className="secondary-button task-start" onClick={() => startTask(task)}>{task.done ? '再次训练' : '开始学习'} <ArrowRight size={15} /></button></article>)}</div>
      </div>}

      {!parsing && !frameworkLoading && !parseError && framework && tab === 'framework' && <div className="framework-view">
        <div className="framework-notice"><Sparkles size={17} /><p>{framework.source === 'AI' ? 'AI根据上传内容片段生成，不代替原书目录；可结合实际章节调整。' : `当前为通用学习框架${aiNotice ? `：${aiNotice}` : '。'}`}</p></div>
        <section className="core-question"><p className="eyebrow">THE BIG QUESTION</p><h2>{framework.coreQuestion}</h2><span>先带着问题读，再逐段讲给别人听。</span></section>
        <section className="framework-section"><div className="section-title"><div><p className="eyebrow">LEARNING OUTCOMES</p><h2>读完这本书，你要做到</h2></div></div><div className="outcome-grid">{framework.outcomes.map((item, index) => <div key={item}><span>0{index + 1}</span><strong>{item}</strong></div>)}</div></section>
        <section className="framework-section"><div className="section-title"><div><p className="eyebrow">KNOWLEDGE MAP</p><h2>四个学习模块</h2></div><span>{segments.length} {book.format === 'PDF' ? '页可学习' : '个学习段'}</span></div><div className="framework-modules">{framework.modules.map((module, index) => <button key={module.title} onClick={() => startModule(index)}><span>模块 {index + 1}</span><h3>{module.title}</h3><p>{module.focus}</p><div><Lightbulb size={16} />{module.question}</div><strong>开始费曼学习 <ArrowRight size={16} /></strong></button>)}</div></section>
        <section className="final-task"><Target size={23} /><div><p className="eyebrow">FINAL PROJECT</p><h2>全书通关产出</h2><p>{framework.finalTask}</p></div></section>
      </div>}

      {!parsing && !parseError && framework && tab === 'session' && activeSegment && <div className="session-view">
        <div className="session-head"><label className="field"><span>当前学习模块</span><select value={selectedModule} onChange={event => { setSelectedModule(Number(event.target.value)); resetSession() }}>{framework.modules.map((module, index) => <option key={module.title} value={index}>{module.title} · {module.question}</option>)}</select></label><div className="session-stats"><span>已完成讲解 <strong>{entries.length}</strong></span><span>待复习 <strong>{dueCount}</strong></span></div></div>
        <div className="session-grid">
          <section className="reader-panel"><div className="reader-toolbar"><div><span>{activeSegment.title} / 共 {segments.length} {book.format === 'PDF' ? '页' : '段'}</span><div className="progress-track"><span style={{ width: `${((currentSegment + 1) / segments.length) * 100}%` }} /></div></div><button className="icon-button" aria-label={hideOriginal ? '显示原文' : '隐藏原文'} title={hideOriginal ? '显示原文' : '隐藏原文'} onClick={() => setHideOriginal(value => !value)}>{hideOriginal ? <Eye size={18} /> : <EyeOff size={18} />}</button></div>{hideOriginal ? <div className="original-hidden"><EyeOff size={28} /><h3>原文已隐藏</h3><p>先脱稿讲解，卡住时再查看。</p><button className="secondary-button" onClick={() => setHideOriginal(false)}><Eye size={16} /> 查看原文</button></div> : <article className="reader-text">{activeSegment.text}</article>}<div className="reader-nav"><button className="secondary-button" disabled={currentSegment === 0} onClick={() => goToSegment(currentSegment - 1)}><ChevronLeft size={17} /> 上一{book.format === 'PDF' ? '页' : '段'}</button><button className="secondary-button" disabled={currentSegment >= segments.length - 1} onClick={() => goToSegment(currentSegment + 1)}>下一{book.format === 'PDF' ? '页' : '段'} <ChevronRight size={17} /></button></div></section>

          <section className="feynman-panel"><div className="feynman-steps">{['提炼', '讲解', '举例', '自评'].map((label, index) => <button key={label} className={step === index + 1 ? 'active' : step > index + 1 ? 'done' : ''} onClick={() => { if (index + 1 < step) setStep(index + 1) }} disabled={index + 1 > step}><span>{step > index + 1 ? <Check size={13} /> : index + 1}</span>{label}</button>)}</div>
            {step === 1 && <div className="feynman-step"><p className="eyebrow">STEP 1 · READ & EXTRACT</p><h2>读完这一段，提炼关键词</h2><p>不要抄整段话。只写能帮助你回忆核心逻辑的词语。</p><label className="field"><span>本段关键词</span><textarea value={keywords} onChange={event => setKeywords(event.target.value)} placeholder="例如：应急金、流动性、必要支出、风险缓冲" /></label></div>}
            {step === 2 && <div className="feynman-step"><p className="eyebrow">STEP 2 · TEACH IT SIMPLY</p><h2>假设你在教一个完全不懂的人</h2><p>不看原文，用自己的话讲。少用术语，必须说清“为什么”。</p><label className="field"><span>我的脱稿讲解</span><textarea className="explanation-input" value={explanation} onChange={event => setExplanation(event.target.value)} placeholder="我认为这一段主要在说……它之所以重要，是因为……" /></label>{reviewingEntry && <div className="previous-answer"><button className="text-button" onClick={() => setShowPrevious(value => !value)}>{showPrevious ? <EyeOff size={16} /> : <Eye size={16} />} {showPrevious ? '隐藏上次讲解' : '对照上次讲解'}</button>{showPrevious && <p>{reviewingEntry.explanation}</p>}</div>}<button className="ai-challenge-button" onClick={askChallenge} disabled={challengeLoading}><MessageCircleQuestion size={17} /> {challengeLoading ? '正在检查我的讲解…' : STATIC_DEPLOY && !hasCustomModel(modelConfig) ? '本地检查我的理解' : '让AI追问我的理解'}</button>{challengeError && <p className="inline-error">{challengeError}。可以继续自学，稍后再主动重试。</p>}{challenge && <div className="challenge-card"><small>{challenge.source === 'AI' ? 'AI互动检查' : '本地互动检查 · 静态部署可用'}</small><strong>追问：{challenge.followUp}</strong><p><span>可能讲不清：</span>{challenge.missingPoint}</p><p><span>改进建议：</span>{challenge.suggestion}</p></div>}</div>}
            {step === 3 && <div className="feynman-step"><p className="eyebrow">STEP 3 · APPLY & FIND GAPS</p><h2>把知识放进自己的生活</h2><label className="field"><span>我的例子或类比</span><textarea value={example} onChange={event => setExample(event.target.value)} placeholder="比如，我每个月的支出中……" /></label><label className="field"><span>仍然讲不清的地方（选填）</span><textarea value={gaps} onChange={event => setGaps(event.target.value)} placeholder="我还不太理解……需要回读……" /></label></div>}
            {step === 4 && <div className="feynman-step"><p className="eyebrow">STEP 4 · CHECK YOURSELF</p><h2>这次是真的懂了吗？</h2><p>诚实自评会决定后续复习节奏。模糊并不可怕，不检查才会前学后忘。</p><div className="confidence-options"><button className={confidence === 'mastered' ? 'active' : ''} onClick={() => setConfidence('mastered')}><CheckCircle2 size={20} /><strong>能讲清</strong><span>有逻辑、有例子，也知道边界</span></button><button className={confidence === 'review' ? 'active' : ''} onClick={() => setConfidence('review')}><RefreshCw size={20} /><strong>需要回读</strong><span>仍然依赖原文或存在卡点</span></button></div></div>}
            <div className="feynman-actions">{step > 1 && <button className="secondary-button" onClick={() => setStep(value => value - 1)}><ArrowLeft size={16} /> 上一步</button>}{step < 4 ? <button className="primary-button" onClick={nextStep}>下一步 <ArrowRight size={16} /></button> : <button className="primary-button" onClick={saveEntry}><Check size={17} /> 保存并完成</button>}</div>
          </section>
        </div>
      </div>}

      {!parsing && !parseError && tab === 'reviews' && <div className="reviews-view"><section className="review-overview"><div><p className="eyebrow">SPACED REVIEW</p><h2>在快要忘记时，再讲一次</h2><p>首次学习后按1、3、7、14、30天逐步拉开复习间隔；自评模糊时重新回到短间隔。</p></div><div><span>待复习<strong>{dueCount}</strong></span><span>讲解记录<strong>{entries.length}</strong></span></div></section><div className="review-days">{REVIEW_DAYS.map((day, index) => <div key={day}><span>{index === 0 ? '首次' : `第${index + 1}轮`}</span><strong>{day} 天</strong></div>)}</div>{sortedEntries.length ? <div className="review-list">{sortedEntries.map(entry => { const due = new Date(entry.nextReview).getTime() <= Date.now(); return <article key={entry.id}><div className="review-item-head"><div><span>{entry.moduleTitle} · {entry.segmentTitle}</span><h3>{entry.keywords}</h3></div><span className={due ? 'due-badge' : 'future-badge'}>{due ? '现在复习' : `${new Date(entry.nextReview).toLocaleDateString('zh-CN')} 复习`}</span></div><p>{entry.explanation}</p><div className="review-item-foot"><span>已复习 {entry.reviewCount} 次 · 上次自评{entry.confidence === 'mastered' ? '能讲清' : '需回读'}</span><button className="primary-button small" onClick={() => startReview(entry)}><Brain size={16} /> 开始复习</button></div></article>})}</div> : <div className="review-empty"><CalendarDays size={30} /><h2>还没有复习任务</h2><p>完成一次费曼讲解后，会自动生成复习计划。</p><button className="primary-button" onClick={() => setTab('tasks')}>先查看学习任务 <ArrowRight size={16} /></button></div>}</div>}
    </>}
  </section>
}
