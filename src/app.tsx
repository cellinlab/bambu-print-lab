import { useMemo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Box,
  Boxes,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  SlidersHorizontal,
  RotateCcw,
  Grid2X2,
  House,
  Maximize,
  Minimize,
  Minus,
  Pause,
  Play,
  Plus,
  Printer,
  SkipBack,
  SkipForward,
  Upload,
  X,
  Check,
  LoaderCircle,
} from 'lucide-react'
import { createStudio, views, type View, type Studio } from './studio'
import type { PrintModel } from './sim/models'
import { profile, supportSlot, isMachine, tpu } from './sim/profiles'
import { refillColors } from './sim/refill'
import { library } from './sim/library'
import { cycles } from './sim/cycles'
import { witnessColors as h3WitnessColors, p3WitnessColors } from './sim/witness'
import { MachinePicker, CycleBar, SupportInfo, roll, clockText as timecode } from './fleet'
import {
  colorSet,
  h3Colors,
  phases,
  N,
  phaseCode,
  sample,
  C,
  type Job,
  type Frame,
  type PrintSettings,
} from './sim/motion'
import type { Request } from './sim/worker'
import './style.css'
import { PartsCatalog } from './catalog'
import { MaterialPanel, SpoolDialog, Help } from './materials'
import { buildSteps, type Step, Process, StepList, frameHint, Layers } from './workflow'

const params = new URLSearchParams(location.search)
const id = params.get('machine')
const machine = isMachine(id) ? id : 'a1'
const cfg = profile(machine)
const { h3, ams: amsName, name: title } = cfg
const witnessColors = cfg.p3 ? p3WitnessColors : h3WitnessColors
const preset = (id: string) =>
  id === 'refill'
    ? refillColors
    : id === 'handoff'
    ? witnessColors
    : id === 'six-tray'
    ? defaults.map((c, i) => (i === 3 ? '#202124' : c))
    : undefined
const models = library(machine)
const first = models.find((m) => m.id === params.get('model')) ?? models[0]
const defaults = (cfg.channels > 4 ? h3Colors : colorSet).slice(0, cfg.channels)
document.title = title + ' Print Lab · 拓竹 ' + title + ' 打印仿真'
const viewName = (v: View) =>
  v === 'ams' ? amsName : v === 'rack' && cfg.p3 ? '七头挂架' : v === 'waste' && cfg.core ? '清料槽' : views[v]
const lenses = (Object.keys(views) as View[]).filter((v) => {
  if (v === 'witness') return cfg.swap
  if (v === 'loader') return h3
  if (v === 'rack' || v === 'swap') return cfg.swap
  if (['scraper', 'tray', 'section'].includes(v)) return cfg.a
  if (v === 'cut' || v === 'waste') return !cfg.swap
  if (v === 'cabinet') return !cfg.a && machine !== 'p1p'
  if (v === 'switcher') return cfg.two
  if (v === 'bank') return machine === 'h2c'
  return true
})
type Meta = Omit<PrintModel, 'slice'>
type Menu = 'fleet' | 'views' | 'models' | 'help' | 'layers' | 'steps' | 'process' | number | null
type Options = PrintSettings & { model: Meta; height: number; file?: File; mono?: number }
const initial: Options = {
  machine,
  model: first,
  height: 0.2,
  tower: params.get('tower') !== 'off',
  skipSparse: params.get('tower') === 'compact',
}
const speeds = [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60, 120, 300, 600]
const sizeText = (m: Meta) => m.size.map((n) => +n.toFixed(1)).join(' × ') + ' mm'
const fill = (v: number) => ({ '--fill': 100 * v + '%' } as CSSProperties)
function App() {
  const viewport = useRef<HTMLDivElement>(null),
    axes = useRef<HTMLCanvasElement>(null)
  const stage = useRef<Studio | null>(null),
    clock = useRef({ playing: false, t: 0, rate: 10 })
  const [opt, setOpt] = useState(initial),
    [pending, load] = useState<Options | null>(initial)
  const [job, setJob] = useState<Job>(),
    [frame, setFrame] = useState<Frame>()
  const [menu, setMenu] = useState<Menu>(null),
    [error, setError] = useState(''),
    [fatal, setFatal] = useState(false)
  const [view, setView] = useState<View>('all'),
    [grid, showGrid] = useState(true),
    [full, setFull] = useState(false)
  const [mode, setMode] = useState(false),
    [amount, setAmount] = useState(0.8),
    [solo, setSolo] = useState(false),
    [part, setPart] = useState('')
  const [speed, setSpeed] = useState(10),
    [playing, setPlaying] = useState(false)
  const [thumb, setThumb] = useState(''),
    [spools, setSpools] = useState<string[]>([]),
    [colors, setColors] = useState(preset(first.id) ?? defaults),
    [showSupport, setShowSupport] = useState(true)
  const savedColors = useRef(defaults)
  const file = useRef<HTMLInputElement>(null),
    picker = useRef<(id: string) => void>(() => {})
  const currentJob = useRef<Job | undefined>(undefined)
  function go(v: View, animate = true) {
    if (solo || part) {
      stage.current?.select('')
      setSolo(false)
      setPart('')
    }
    setView(v)
    stage.current?.setView(v, animate)
    if (menu !== 'layers') setMenu(null)
  }
  function choose(id: string, only = solo) {
    setPart(id)
    setSolo(only && !!id)
    stage.current?.select(id, only)
    if (id) document.getElementById('part-' + id)?.scrollIntoView({ block: 'nearest' })
  }
  picker.current = choose
  function play(value: boolean) {
    if (!value && clock.current.playing && currentJob.current) setFrame(sample(currentJob.current, clock.current.t))
    clock.current.playing = value
    setPlaying(value)
  }
  function seek(t: number) {
    if (!job) return
    play(false)
    clock.current.t = Math.max(0, Math.min(job.duration, t))
    setFrame(stage.current?.seek(clock.current.t))
  }
  function toggle() {
    if (!job || mode || pending) return
    if (clock.current.t >= job.duration) seek(0)
    if (menu !== null && menu !== 'layers') setMenu(null)
    play(!clock.current.playing)
  }
  function rate(n: number) {
    setSpeed(n)
    clock.current.rate = n
  }
  function jump(layer: number) {
    if (!job || !Number.isFinite(layer)) return
    if (layer <= 0) {
      seek(0)
      return
    }
    const from = job.layers[Math.min(job.layers.length, Math.floor(layer)) - 1]
    let i = sample(job, from).index
    const kind = phaseCode('wall')
    while (i < job.data.length && job.data[i + C.layer] === layer && job.data[i + C.phase] !== kind) i += N
    seek(i >= job.data.length || job.data[i + C.layer] !== layer ? from : (job.data[i] + job.data[i - N]) * 0.5)
  }
  function step(dir: number) {
    if (!job) return
    if (!frame) {
      if (dir > 0) seek(0.001)
      return
    }
    const i = frame.index + dir * N
    seek(i < N ? 0 : i >= job.data.length ? job.duration : (job.data[i] + job.data[i - N]) * 0.5)
  }
  const steps = useMemo(() => (job ? buildSteps(job) : undefined), [job])
  const nodes = useMemo(() => (job ? cycles(job) : []), [job])
  function toNode(index: number, list = nodes) {
    const c = list[index],
      app = stage.current
    if (!app || !c || mode) return
    const t = Math.max(0.001, c.time - roll)
    clock.current.t = t
    setFrame(app.seek(t))
    const lens = h3 || (cfg.p3 && (pending ?? opt).model.id === 'handoff') ? 'witness' : 'follow'
    setView(lens)
    app.setView(lens, false)
    setMenu(null)
    rate(1)
    play(true)
  }
  function event(step: Step) {
    const resume = clock.current.playing
    const m = step.list.find((m) => m.time > (frame?.time ?? 0) + 0.0001) ?? step.list[0]
    seek(m.time + (m.end - m.time) * step.fraction)
    go(step.view, !resume)
    rate(step.rate)
    if (resume) play(true)
  }
  function switchMode(next: boolean) {
    if (next === mode) return
    play(false)
    setMenu(null)
    setView('all')
    setMode(next)
    choose('', false)
    stage.current?.setExplosion(next ? amount : 0, next)
  }
  function refresh(next: Options) {
    setError('')
    setMenu(null)
    play(false)
    load({ ...next })
  }
  function recolor(i: number, color: string) {
    const pair = opt.model.id === 'refill' && (i === 1 || i === 3)
    const next = colors.map((s, j) => (i === j || (pair && (j === 1 || j === 3)) ? color : s))
    setColors(next)
    stage.current?.paint(next)
    if (stage.current) {
      setSpools(
        spools.map((src, k) => (colors[k] !== next[k] ? stage.current!.thumbnail(pair && k === 1 ? 3 : k) : src))
      )
      setThumb(stage.current.thumbnail())
    }
  }
  useLayoutEffect(() => {
    let app: Studio
    try {
      app = createStudio(viewport.current!, axes.current!, (id) => picker.current(id), machine)
    } catch (e) {
      console.error(e)
      setFatal(true)
      return
    }
    stage.current = app
    let req = 0,
      prev = performance.now(),
      painted = 0
    function loop(now: number) {
      req = requestAnimationFrame(loop)
      const dt = Math.min((now - prev) / 1000, 0.25)
      prev = now
      const ctrl = clock.current,
        j = currentJob.current
      if (j && ctrl.playing && !document.hidden) {
        ctrl.t = Math.min(ctrl.t + ctrl.rate * dt, j.duration)
        const f = app.seek(ctrl.t)
        if (now - painted > 55 || ctrl.t >= j.duration) {
          setFrame(f)
          painted = now
        }
        if (ctrl.t >= j.duration) play(false)
      }
      app.render(now)
    }
    req = requestAnimationFrame(loop)
    const fs = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', fs)
    return () => {
      cancelAnimationFrame(req)
      app.destroy()
      document.removeEventListener('fullscreenchange', fs)
    }
  }, [])
  useEffect(() => {
    if (!pending || !stage.current) return
    const app = stage.current
    const worker = new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' })
    const fail = (msg: string) => {
      setError(msg)
      load(null)
    }
    worker.onerror = () => fail('切片线程中断，请切换模型重试')
    worker.onmessage = ({ data }: { data: { error?: string; job: Job; meta: Meta } }) => {
      if (data.error) {
        fail(data.error)
        return
      }
      const firstLoad = !currentJob.current
      currentJob.current = data.job
      clock.current.t = 0
      const match = data.meta.id === 'handoff'
      const prior = preset(opt.model.id)
      const paint =
        data.meta.id === opt.model.id ? colors : preset(data.meta.id) ?? (prior ? savedColors.current : colors)
      if (!prior) savedColors.current = colors
      app.paint(paint)
      setColors(paint)
      setShowSupport(true)
      app.setJob(data.job, data.meta.size, data.meta.center)
      if (!spools.length || paint !== colors) setSpools(defaults.map((_, i) => app.thumbnail(i)))
      setThumb(app.thumbnail())
      setOpt({ ...pending, model: data.meta })
      setJob(data.job)
      setFrame(undefined)
      load(null)
      // Apply shared links once. Re-slicing should keep the user's current view.
      if (firstLoad) {
        const cycle = Number(params.get('cycle'))
        const start = params.get('view')
        const lens = lenses.find((v) => v === start)
        if (cycle > 0) toNode(cycle - 1, cycles(data.job))
        else if (start === 'exploded') {
          switchMode(true)
          const id = params.get('part')
          if (id && app.parts.some((p) => p.id === id)) choose(id, true)
        } else if (lens && (lens !== 'tower' || data.job.towerVolume)) go(lens, false)
      } else if (view === 'witness' && !match && opt.model.id === 'handoff') go('all')
      else if (view === 'tower' && !data.job.marks.some((m) => m.phase === 'tower')) go('all')
    }
    const { model, ...settings } = pending
    const request: Request = { ...settings, id: model.id }
    worker.postMessage(request)
    return () => worker.terminate()
  }, [pending])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(null)
        return
      }
      if ((menu !== null && menu !== 'layers') || /INPUT|SELECT|TEXTAREA/.test((e.target as Element).tagName)) return
      if ((e.target as Element).tagName === 'BUTTON' && e.code === 'Space' && !(e.target as Element).matches('.play'))
        return
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      }
      if (e.code === 'KeyH') go('all')
      if (e.code === 'KeyE') switchMode(!mode)
      if (mode) return
      if (e.code === 'KeyN' && !pending && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const next = nodes.findIndex((c) => c.time - roll > clock.current.t + 0.001)
        toNode(next < 0 ? 0 : next)
      }
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        const dir = e.code === 'ArrowRight' ? 1 : -1
        if (e.shiftKey) step(dir)
        else seek(clock.current.t + dir)
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  })
  const parts = stage.current?.parts ?? [],
    selected = parts.find((p) => p.id === part)
  const time = frame?.time ?? 0,
    layer = frame?.layer ?? 0,
    progress = job ? time / job.duration : 0
  const multi = opt.model.id !== 'refill' && opt.model.slots.length > 1 && opt.mono === undefined
  const filename = opt.model.id === 'benchy' ? '3D Benchy' : opt.model.name
  const status = pending
    ? '切片中'
    : !job
    ? '未载入'
    : progress === 1
    ? '已完成'
    : !frame
    ? '成品预览'
    : phases[frame.role === 'part' ? frame.phase : frame.role]
  const number = typeof menu === 'number' ? menu : 0
  const modal = menu !== null && menu !== 'views' && menu !== 'models'
  const support = opt.model.id.startsWith('support-')
  const hint =
    frameHint(frame, cfg.swap) ||
    (cfg.two && frame ? (frame.attached === 1 ? '右喷嘴' : '左喷嘴') + ' · ' + (frame.slot + 1) + ' 号料' : '')
  return (
    <>
      <header>
        <div className="brand">
          <img src={import.meta.env.BASE_URL + 'mark.svg'} alt="" />
          <span>{title} Print Lab</span>
        </div>
        <nav>
          <button aria-pressed={!mode} onClick={() => switchMode(false)}>
            <Printer />
            打印仿真
          </button>
          <button aria-pressed={mode} onClick={() => switchMode(true)}>
            <Boxes />
            部件拆解
          </button>
        </nav>
        <div className="actions">
          <div className="machine-pick" aria-label="切换打印机">
            <a href="?machine=a1" aria-current={machine === 'a1' ? 'page' : undefined}>
              A1
            </a>
            <a href="?machine=h3c" aria-current={h3 ? 'page' : undefined}>
              H3C
            </a>
            <button
              className="fleet-open"
              title="选择打印机"
              data-active={!h3 && machine !== 'a1'}
              onClick={() => setMenu('fleet')}
            >
              {h3 || machine === 'a1' ? (
                <>
                  <span className="fleet-label">全部机型</span>
                  <span className="fleet-mini">{title}</span>
                </>
              ) : (
                machine.toUpperCase()
              )}{' '}
              <ChevronDown />
            </button>
          </div>
          <button title="操作说明" onClick={() => setMenu('help')}>
            <CircleHelp />
          </button>
          <button
            title={full ? '退出全屏' : '全屏'}
            onClick={() => {
              ;(document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
              ).catch(() => setError('当前浏览器不支持全屏'))
            }}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </header>
      <main>
        <section className="scene" aria-label="三维工作区">
          <div ref={viewport} className="viewport" />
          <div className="view-switch">
            <button className="view-btn" onClick={() => setMenu(menu === 'views' ? null : 'views')}>
              <Box />
              {part ? '部件特写' : viewName(view)}
              <ChevronDown size={17} />
            </button>
            {menu === 'views' && (
              <div className="dropdown views">
                {lenses
                  .filter((v) =>
                    mode ? ['all', 'rear', 'printer', 'ams'].includes(v) : v !== 'tower' || !!job?.towerVolume
                  )
                  .map((v) => (
                    <button key={v} onClick={() => go(v)}>
                      {viewName(v)}
                      {view === v && <Check />}
                    </button>
                  ))}
              </div>
            )}
          </div>
          {view === 'section' && <div className="section-note">流道与熔融区示意</div>}
          {!mode && hint && <span className="hint">{hint}</span>}
          <div className="tools">
            <button title="恢复整机视角 (H)" onClick={() => go('all')}>
              <House />
            </button>
            <button title="放大" onClick={() => stage.current?.zoom(0.75)}>
              <Plus />
            </button>
            <button title="缩小" onClick={() => stage.current?.zoom(1 / 0.75)}>
              <Minus />
            </button>
            <button
              title="显示或隐藏网格"
              onClick={() => {
                stage.current?.grid(!grid)
                showGrid(!grid)
              }}
              className={grid ? '' : 'muted'}
            >
              <Grid2X2 />
            </button>
          </div>
          <canvas className="axes" width={160} height={160} ref={axes} />
          {fatal ? (
            <div className="error">三维场景未能启动，请使用支持 WebGL 2 且开启硬件加速的浏览器。</div>
          ) : pending ? (
            <div className="toast">
              <LoaderCircle className="spin" />
              正在切片…
              {job && (
                <button title="取消切片" onClick={() => load(null)}>
                  <X />
                </button>
              )}
            </div>
          ) : (
            error && (
              <div role="alert" className="toast">
                {error}
                <button onClick={() => setError('')}>
                  <X />
                </button>
              </div>
            )
          )}
          {!mode ? (
            <div className="playback">
              {!pending && <CycleBar list={nodes} time={time} jump={toNode} />}
              <div className="readout">
                <strong>{status}</strong>
                <span>
                  {timecode(time)} <b>/</b> {timecode(job?.duration ?? 0)}
                </span>
              </div>
              <div className="transport">
                <button title="从头开始" onClick={() => seek(0)} disabled={!job}>
                  <RotateCcw />
                </button>
                <button title="上一层" onClick={() => jump(layer - 1)} disabled={!job}>
                  <SkipBack />
                </button>
                <button
                  title={playing ? '暂停' : '播放'}
                  className="play"
                  disabled={!job || !!pending}
                  onClick={toggle}
                >
                  {playing ? <Pause /> : <Play />}
                </button>
                <button title="下一层" onClick={() => jump(layer + 1)} disabled={!job}>
                  <SkipForward />
                </button>
              </div>
              <input
                className="timeline"
                type="range"
                aria-label="打印进度"
                min="0"
                max={job?.duration || 1}
                step="any"
                value={time}
                onChange={(e) => seek(+e.target.value)}
                style={fill(progress)}
              />
              <div className="select speed">
                <select aria-label="播放速度" value={speed} onChange={(e) => rate(+e.target.value)}>
                  {speeds.map((s) => (
                    <option key={s} value={s}>
                      {s}×
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </div>
              <button
                title="跳转层或逐段查看"
                className="layer"
                onClick={() => {
                  setMenu(menu === 'layers' ? null : 'layers')
                }}
              >
                {layer} <b>/</b> {job?.layers.length ?? 0}
              </button>
            </div>
          ) : (
            <div className="playback explosion">
              <button
                onClick={() => {
                  setAmount(0)
                  stage.current?.setExplosion(0, true)
                }}
              >
                合拢
              </button>
              <input
                type="range"
                aria-label="拆解程度"
                min="0"
                max="1"
                step=".01"
                value={amount}
                style={fill(amount)}
                onChange={(e) => {
                  const a = +e.target.value
                  setAmount(a)
                  stage.current?.setExplosion(a, true)
                }}
              />
              <button
                onClick={() => {
                  setAmount(1)
                  stage.current?.setExplosion(1, true)
                }}
              >
                展开
              </button>
              <strong>{Math.round(amount * 100)}%</strong>
            </div>
          )}
        </section>
        <aside className={mode ? 'inspect' : ''}>
          {!mode ? (
            <>
              <section className="model-section">
                <div className="row">
                  <h2>打印模型</h2>
                  <button className="outline upload" onClick={() => file.current?.click()}>
                    <Upload />
                    导入 STL
                  </button>
                </div>
                <input
                  hidden
                  ref={file}
                  type="file"
                  accept=".stl"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    e.target.value = ''
                    if (!f) return
                    if (f.size > 16 * 1024 * 1024) {
                      setError('文件超过 16 MB，请先简化网格')
                      return
                    }
                    refresh({ ...opt, mono: undefined, file: f })
                  }}
                />
                <div className="models">
                  <button
                    className="model-btn"
                    aria-label="选择打印模型"
                    onClick={() => setMenu(menu === 'models' ? null : 'models')}
                  >
                    {thumb ? <img src={thumb} alt="" /> : <Box />}
                    <div>
                      <strong>{filename}</strong>
                      <span>{sizeText(opt.model)}</span>
                    </div>
                    <ChevronDown />
                  </button>
                  {menu === 'models' && (
                    <div className="dropdown list">
                      {models.map((m) => (
                        <button
                          key={m.id}
                          onClick={() => refresh({ ...opt, model: m, mono: undefined, file: undefined })}
                        >
                          <div>
                            <strong>{m.name}</strong>
                            <small>{m.description}</small>
                          </div>
                          {m.id === opt.model.id ? (
                            <Check />
                          ) : (
                            <span>{m.id === 'refill' ? '续料' : m.slots.length === 1 ? '单色' : '多色'}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="row settings">
                  <label>
                    层高
                    <div className="select">
                      <select
                        aria-label="层高"
                        value={opt.height}
                        onChange={(e) => refresh({ ...opt, height: +e.target.value })}
                      >
                        {[0.12, 0.16, 0.2, 0.24, 0.28].map((h) => (
                          <option key={h} value={h}>
                            {h.toFixed(2)} mm
                          </option>
                        ))}
                      </select>
                      <ChevronDown />
                    </div>
                  </label>
                  <button
                    className="outline tune"
                    onClick={() => {
                      play(false)
                      setMenu('process')
                    }}
                  >
                    <SlidersHorizontal />
                    {opt.smooth ? '平滑摄影' : opt.preload ? '首次装料' : opt.tower === false ? '已禁用塔' : '工艺设置'}
                  </button>
                </div>
                {support && job && (
                  <SupportInfo
                    model={opt.model.id}
                    job={job}
                    multi={multi}
                    show={showSupport}
                    toggle={() => {
                      stage.current?.setSupports(!showSupport)
                      setShowSupport(!showSupport)
                      if (view !== 'model' && view !== 'paths') go('model')
                    }}
                  />
                )}
                {job?.refill && (
                  <small className="stl-note">2 号与 4 号同色联动。尾料排尽后自动续打，时长为估算。</small>
                )}
                {opt.model.id === 'stl' && <small className="stl-note">{opt.model.description}</small>}
              </section>
              <MaterialPanel
                {...{ cfg, frame, multi, support, colors, spools }}
                onLayers={() => setMenu('layers')}
                onSpool={setMenu}
              />
              <section className="steps">
                <div className="row">
                  <h2>关键步骤</h2>
                  <button
                    className="link"
                    onClick={() => {
                      setMenu('steps')
                    }}
                  >
                    全部
                    <ChevronRight />
                  </button>
                </div>
                {steps?.shortcuts.map((step) => (
                  <button key={step.key} disabled={!job} className="jump" onClick={() => event(step)}>
                    <step.icon />
                    {step.label}
                    <ChevronRight />
                  </button>
                ))}
              </section>
            </>
          ) : (
            <PartsCatalog parts={parts} selected={selected} solo={solo} choose={choose} />
          )}
        </aside>
      </main>
      {menu !== null && menu !== 'layers' && (
        <div className={'shade ' + (modal ? 'modal' : '')} onClick={() => setMenu(null)} />
      )}
      {modal && (
        <div
          role="dialog"
          aria-modal={menu !== 'layers'}
          className={
            'dialog ' +
            (menu === 'layers'
              ? 'layer-dialog'
              : menu === 'steps'
              ? 'steps-dialog'
              : menu === 'fleet'
              ? 'fleet-dialog'
              : '')
          }
        >
          <div className="row">
            <h2>
              {menu === 'fleet'
                ? '选择打印机'
                : menu === 'help'
                ? '操作说明'
                : menu === 'layers'
                ? '逐层查看'
                : menu === 'steps'
                ? '打印步骤'
                : menu === 'process'
                ? '工艺设置'
                : '料盘 ' +
                  (number + 1) +
                  (tpu(machine, number)
                    ? ' · TPU 2.85 mm'
                    : support && multi && number === supportSlot(machine)
                    ? ' · 易剥离支撑料'
                    : ' · PLA 1.75 mm')}
            </h2>
            <button title="关闭" onClick={() => setMenu(null)}>
              <X />
            </button>
          </div>
          {menu === 'fleet' ? (
            <MachinePicker machine={machine} model={opt.model.id} />
          ) : menu === 'process' ? (
            <Process settings={opt} multi={multi} refill={!!job?.refill} save={(s) => refresh({ ...opt, ...s })} />
          ) : menu === 'help' ? (
            <Help cfg={cfg} />
          ) : menu === 'layers' ? (
            job && <Layers job={job} frame={frame} status={status} jump={jump} step={step} seek={seek} go={go} />
          ) : menu === 'steps' ? (
            job && steps && <StepList job={job} steps={steps} event={event} />
          ) : (
            <SpoolDialog
              {...{ cfg, job, frame, number, colors, recolor }}
              defaults={preset(opt.model.id) ?? defaults}
              onMono={(mono) => refresh({ ...opt, mono })}
              preload={opt.preload}
            />
          )}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('app')!).render(<App />)
