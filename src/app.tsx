import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Box,
  Boxes,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CircleDot,
  Droplet,
  Gauge,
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
  Search,
  Check,
  BrushCleaning,
  RotateCcw,
  Focus,
  Eye,
  EyeOff,
  LoaderCircle,
  Thermometer,
  Cone,
  StepForward,
  ScanLine,
  ArrowDownToLine,
  ChevronsRight,
  Crosshair,
} from 'lucide-react'
import { createStudio, views, type View, type Studio } from './studio'
import { models, type PrintModel } from './sim/models'
import { colorSet, phases, N, phaseCode, sample, C, type Job, type Frame, type Phase } from './sim/motion'
import type { Request } from './sim/worker'
import './style.css'

type Meta = Omit<PrintModel, 'slice'>
type Menu = 'views' | 'models' | 'help' | 'layers' | 'steps' | number | null
type Options = { model: Meta; height: number; file?: File; mono?: number }
const initial: Options = { model: models[0], height: 0.2 }
const speeds = [0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60, 120, 300, 600]
const timecode = (t: number) =>
  [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t % 60)].map((n) => String(n).padStart(2, '0')).join(':')
const sizeText = (m: Meta) => m.size.map((n) => +n.toFixed(1)).join(' × ') + ' mm'
const palette = [...colorSet, '#e3343e', '#dc6099', '#803dbc', '#265ff0', '#91d741', '#ffc419', '#8e5534', '#202124']
const tasks: Partial<Record<Phase, { label: string; view: View; icon: ReactNode; fraction: number }>> = {
  cut: { label: '换料', view: 'follow', icon: <CircleDot />, fraction: 0.45 },
  purge: { label: '冲刷排废', view: 'follow', icon: <BrushCleaning />, fraction: 0.66 },
  tower: { label: '擦料塔', view: 'tower', icon: <Cone />, fraction: 0.6 },
  brush: { label: '清洁喷嘴', view: 'tip', icon: <BrushCleaning />, fraction: 0.68 },
  level: { label: '热床调平', view: 'printer', icon: <ScanLine />, fraction: 0.3 },
  prime: { label: '引料线', view: 'tip', icon: <ArrowDownToLine />, fraction: 0.92 },
  shake: { label: '甩料', view: 'tray', icon: <ChevronsRight />, fraction: 0.14 },
  load: { label: '进料', view: 'ams', icon: <CircleDot />, fraction: 0.5 },
  unload: { label: '退料', view: 'ams', icon: <RotateCcw />, fraction: 0.5 },
  park: { label: '打印完成', view: 'model', icon: <Check />, fraction: 0.92 },
}
const groupName = (id: string) =>
  id.startsWith('bolt-')
    ? '紧固件'
    : id.startsWith('ams-')
    ? 'AMS lite'
    : id.startsWith('head-')
    ? '工具头'
    : /^(gantry|tower-|lead-|cap-|bridge|x-|camera|wiper|cut-stop)/.test(id)
    ? '龙门与传动'
    : /^(bed|plate|heater)/.test(id)
    ? '热床'
    : '底座与控制'
const fill = (v: number) => ({ '--fill': 100 * v + '%' } as CSSProperties)
function Metric({
  icon,
  label,
  value,
  unit,
}: {
  icon: ReactNode
  label: string
  value: string | number
  unit: string
}) {
  return (
    <div className="metric">
      {icon}
      <div>
        <small>{label}</small>
        <strong>
          {value} <span>{unit}</span>
        </strong>
      </div>
    </div>
  )
}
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
  const [search, setSearch] = useState(''),
    [speed, setSpeed] = useState(10),
    [playing, setPlaying] = useState(false)
  const [thumb, setThumb] = useState(''),
    [spools, setSpools] = useState<string[]>([]),
    [colors, setColors] = useState(colorSet)
  const [layerField, setLayerField] = useState('1')
  const file = useRef<HTMLInputElement>(null),
    picker = useRef<(id: string) => void>(() => {})
  const currentJob = useRef<Job | undefined>(undefined)
  function go(v: View) {
    if (solo || part) {
      stage.current?.select('')
      setSolo(false)
      setPart('')
    }
    setView(v)
    stage.current?.setView(v)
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
    setLayerField(String(layer))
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
  function events(phase: Phase) {
    return (
      job?.marks.filter(
        (m, k) =>
          m.phase === phase &&
          (phase !== 'tower' || job.marks[k - 1]?.phase === 'shake') &&
          (phase !== 'park' || job.marks[k + 1]?.phase === 'cool')
      ) ?? []
    )
  }
  function event(phase: Phase) {
    const task = tasks[phase]
    if (!task || !job) return
    const available = events(phase)
    const changes = available.filter((m, k) => m.layer > 0 && (phase !== 'cut' || k < available.length - 1))
    const list = changes.length ? changes : available
    const m = list.find((m) => m.time > (frame?.time ?? 0) + 0.001) ?? list[0]
    if (!m) return
    seek(m.time + (m.end - m.time) * task.fraction)
    go(task.view)
    rate(phase === 'shake' ? 0.1 : phase === 'tower' ? 0.5 : 1)
  }
  function switchMode(next: boolean) {
    if (next === mode) return
    play(false)
    setMenu(null)
    setView('all')
    setSearch('')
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
    const next = colors.map((s, j) => (i === j ? color : s))
    setColors(next)
    stage.current?.paint(next)
    if (stage.current) {
      setSpools(spools.map((src, k) => (i === k ? stage.current!.thumbnail(i) : src)))
      setThumb(stage.current.thumbnail())
    }
  }
  useLayoutEffect(() => {
    let app: Studio
    try {
      app = createStudio(viewport.current!, axes.current!, (id) => picker.current(id))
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
      currentJob.current = data.job
      clock.current.t = 0
      app.setJob(data.job, data.meta.size)
      if (!spools.length) setSpools(colorSet.map((_, i) => app.thumbnail(i)))
      setThumb(app.thumbnail())
      setOpt({ ...pending, model: data.meta })
      setJob(data.job)
      setFrame(undefined)
      load(null)
      if (view === 'tower' && !data.job.marks.some((m) => m.phase === 'tower')) go('all')
    }
    const request: Request = { id: pending.model.id, height: pending.height, mono: pending.mono, file: pending.file }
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
  const multi = opt.model.slots.length > 1 && opt.mono === undefined
  const filename = opt.model.id === 'benchy' ? '3D Benchy' : opt.model.name
  const status = pending
    ? '切片中'
    : !job
    ? '未载入'
    : progress === 1
    ? '已完成'
    : !frame
    ? '成品预览'
    : phases[frame.phase]
  const number = typeof menu === 'number' ? menu : 0
  const modal = menu !== null && menu !== 'views' && menu !== 'models'
  const phaseKeys: Phase[] = multi ? ['cut', 'purge', 'tower'] : ['level', 'purge', 'prime']
  return (
    <>
      <header>
        <div className="brand">
          <img src="/mark.svg" alt="" />
          A1 Print Lab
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
              {part ? '部件特写' : views[view]}
              <ChevronDown size={17} />
            </button>
            {menu === 'views' && (
              <div className="dropdown views">
                {(Object.keys(views) as View[])
                  .filter((v) => (mode ? ['all', 'rear', 'printer', 'ams'].includes(v) : v !== 'tower' || multi))
                  .map((v) => (
                    <button key={v} onClick={() => go(v)}>
                      {views[v]}
                      {view === v && <Check />}
                    </button>
                  ))}
              </div>
            )}
          </div>
          {view === 'section' && <div className="section-note">流道与熔融区示意</div>}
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
                  setLayerField(String(Math.max(1, layer)))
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
                    refresh({ height: opt.height, model: opt.model, file: f })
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
                        <button key={m.id} onClick={() => refresh({ model: m, height: opt.height })}>
                          <div>
                            <strong>{m.name}</strong>
                            <small>{m.description}</small>
                          </div>
                          {m.id === opt.model.id ? <Check /> : <span>{m.slots.length === 1 ? '单色' : '多色'}</span>}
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
                  <span>
                    喷嘴 <span className="nozzle">0.4 mm</span>
                  </span>
                </div>
                {opt.model.id === 'stl' && <small className="stl-note">{opt.model.description}</small>}
              </section>
              <section className="filament">
                <div className="row">
                  <h2>AMS lite</h2>
                  <span className="state">
                    <i />
                    {multi ? '多色' : '单色'}
                  </span>
                </div>
                <div className="spools">
                  {colors.map((s, i) => (
                    <button
                      key={i}
                      title={'设置料盘 ' + (i + 1)}
                      onClick={() => setMenu(i)}
                      className={frame?.slot === i ? 'active' : ''}
                    >
                      {spools[i] && <img src={spools[i]} alt={s} />}
                      <span>{i + 1}</span>
                    </button>
                  ))}
                </div>
              </section>
              <section className="metrics">
                <div className="row">
                  <h2>实时参数</h2>
                  {frame && (
                    <button className="link" onClick={() => setMenu('layers')}>
                      <Crosshair />
                      坐标
                    </button>
                  )}
                </div>
                <div className="values">
                  <Metric label="热端" icon={<Thermometer />} value={Math.round(frame?.nozzle ?? 22)} unit="°C" />
                  <Metric
                    label="热床"
                    icon={
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      >
                        <path d="M2 17h20l-2 4H4zM6 3c-4 5 4 6 0 11M12 3c-4 5 4 6 0 11M18 3c-4 5 4 6 0 11" />
                      </svg>
                    }
                    value={Math.round(frame?.bed ?? 22)}
                    unit="°C"
                  />
                  <Metric label="速度" icon={<Gauge />} value={Math.round(frame?.speed ?? 0)} unit="mm/s" />
                  <Metric label="流量" icon={<Droplet />} value={(frame?.flow ?? 0).toFixed(1)} unit="mm³/s" />
                </div>
              </section>
              <section className="steps">
                <div className="row">
                  <h2>关键步骤</h2>
                  <button className="link" onClick={() => setMenu('steps')}>
                    全部
                    <ChevronRight />
                  </button>
                </div>
                {phaseKeys.map((k) => (
                  <button key={k} disabled={!job} className="jump" onClick={() => event(k)}>
                    {tasks[k]!.icon}
                    {tasks[k]!.label}
                    <ChevronRight />
                  </button>
                ))}
              </section>
            </>
          ) : (
            <>
              <div className="row">
                <h2>部件目录</h2>
                <small>{parts.length} 个部件</small>
              </div>
              <div className="search">
                <Search />
                <input placeholder="搜索部件" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              {selected ? (
                <div className="details">
                  <div className="row">
                    <strong>{selected.title}</strong>
                    <button title="取消选择" onClick={() => choose('')}>
                      <X />
                    </button>
                  </div>
                  <p>{selected.desc}</p>
                  <div className="row">
                    <button className="outline" onClick={() => choose(selected.id)}>
                      <Focus />
                      聚焦
                    </button>
                    <button className="outline" aria-pressed={solo} onClick={() => choose(selected.id, !solo)}>
                      {solo ? <Eye /> : <EyeOff />}
                      {solo ? '显示全部' : '单独查看'}
                    </button>
                  </div>
                </div>
              ) : (
                <p>点击机器或目录中的部件查看细节。拖动下方滑块调整展开程度。</p>
              )}
              <div className="parts">
                {['工具头', '热床', '龙门与传动', '底座与控制', 'AMS lite', '紧固件'].map((g) => {
                  const matched = parts.filter(
                    (p) =>
                      groupName(p.id) === g &&
                      (p.title + p.id + p.desc).toLowerCase().includes(search.trim().toLowerCase())
                  )
                  return matched.length ? (
                    <div key={g}>
                      <h3>
                        {g} <span>{matched.length}</span>
                      </h3>
                      {matched.map((p) => (
                        <button
                          id={'part-' + p.id}
                          aria-pressed={part === p.id}
                          key={p.id}
                          onClick={() => choose(p.id)}
                        >
                          {p.title}
                          <ChevronRight />
                        </button>
                      ))}
                    </div>
                  ) : null
                })}
              </div>
            </>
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
          className={'dialog ' + (menu === 'layers' ? 'layer-dialog' : '')}
        >
          <div className="row">
            <h2>
              {menu === 'help'
                ? '操作说明'
                : menu === 'layers'
                ? '逐层查看'
                : menu === 'steps'
                ? '打印步骤'
                : '料盘 ' + (number + 1) + ' · PLA'}
            </h2>
            <button title="关闭" onClick={() => setMenu(null)}>
              <X />
            </button>
          </div>
          {menu === 'help' ? (
            <>
              <p>
                拖动旋转，滚轮或双指缩放，右键拖动平移。左上角切换机位。「挤出剖面」可以看送料、切断和残料变色的示意。点击模型下方的播放键，从预热开始打印。
              </p>
              <p>
                点击换料或冲刷排废进入自动跟拍，按播放可连续看完切料、进退料、冲刷、甩料和擦料塔。再次点击可看下一次。进度条支持往返拖动，点击层数可以跳层和逐段前进。切换模型或层高会重新切片。
              </p>
              <p>使用空格播放或暂停，方向键前后移动一秒，按住 Shift 逐段移动。H 回到整机，E 切换拆解。</p>
              <p>
                本地仿真使用近似结构和运动参数。耗时、温度、流量和换色用量为估算。仅供观察，不连接打印机。STL
                按毫米读取，最长边大于 100 mm 时等比缩小至 100 mm，暂不生成支撑。
              </p>
            </>
          ) : menu === 'layers' ? (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  jump(Number(layerField))
                }}
              >
                <label>
                  跳转到第{' '}
                  <input
                    type="number"
                    min={1}
                    max={job?.layers.length}
                    required
                    value={layerField}
                    onChange={(e) => setLayerField(e.target.value)}
                  />{' '}
                  层
                </label>
                <button className="outline">跳转</button>
              </form>
              <p className="coords">
                X {((frame?.x ?? 0) + 128).toFixed(2)}　Y {((frame?.y ?? 0) + 128).toFixed(2)}　Z{' '}
                {(frame?.z ?? 112).toFixed(2)} mm
              </p>
              <p>
                {status} · 第 {layer} 层 · {frame?.beads ?? 0} / {job?.count} 段挤出
              </p>
              <div className="row">
                <button className="outline" onClick={() => step(-1)}>
                  <StepForward style={{ transform: 'rotate(180deg)' }} />
                  上一段
                </button>
                <button className="outline" onClick={() => go('tip')}>
                  跟随喷嘴
                </button>
                <button className="outline" onClick={() => step(1)}>
                  下一段
                  <StepForward />
                </button>
              </div>
              <div className="row step-row">
                <button className="link" onClick={() => seek(time - 0.05)}>
                  − 0.05 s
                </button>
                <button className="link" onClick={() => go('paths')}>
                  仅看打印件
                </button>
                <button className="link" onClick={() => seek(time + 0.05)}>
                  + 0.05 s
                </button>
              </div>
            </>
          ) : menu === 'steps' ? (
            <>
              <p>
                {job?.layers.length} 层 · {job?.marks.filter((m) => m.phase === 'purge' && m.layer > 0).length} 次换色 ·
                预计用料 {((job?.used.reduce((a, b) => a + b, 0) ?? 0) * 0.002982).toFixed(1)} g
              </p>
              <p className="usage">
                其中冲刷排废约 {((job?.waste ?? 0) * 0.00124).toFixed(1)} g，擦料塔与引料线约{' '}
                {((job?.auxVolume ?? 0) * 0.00124).toFixed(1)} g。
              </p>
              <div className="events">
                {(
                  ['load', 'purge', 'shake', 'brush', 'level', 'prime', 'cut', 'unload', 'tower', 'park'] as Phase[]
                ).map((k) => {
                  const marks = events(k)
                  return marks.length ? (
                    <button key={k} className="jump" onClick={() => event(k)}>
                      {tasks[k]!.icon}
                      <span>{k === 'cut' ? '切料' : tasks[k]!.label}</span>
                      <small>{marks.length} 次</small>
                      <ChevronRight />
                    </button>
                  ) : null
                })}
              </div>
            </>
          ) : (
            <>
              <div className="swatches">
                {palette.map((c) => (
                  <button key={c} title={c} style={{ background: c }} onClick={() => recolor(number, c)}>
                    {colors[number] === c && <Check />}
                  </button>
                ))}
              </div>
              <div className="row">
                <label>
                  自定义颜色{' '}
                  <input type="color" value={colors[number]} onChange={(e) => recolor(number, e.target.value)} />
                </label>
                <button className="link" onClick={() => recolor(number, colorSet[number])}>
                  还原颜色
                </button>
              </div>
              <p>
                该料盘预计用料 {((job?.used[number] ?? 0) / 1000).toFixed(2)} m，约{' '}
                {((job?.used[number] ?? 0) * 0.002982).toFixed(1)} g。
              </p>
              <p>调整颜色会同步更新线盘、导管和模型。选择单色打印会重新切片。</p>
              <div className="row">
                <button className="outline" onClick={() => refresh({ ...opt, mono: number })}>
                  用此料盘单色打印
                </button>
                <button className="outline" onClick={() => refresh({ ...opt, mono: undefined })}>
                  恢复模型配色
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('app')!).render(<App />)
