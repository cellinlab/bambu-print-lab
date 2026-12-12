import { useState, type ReactNode } from 'react'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BrushCleaning,
  Droplet,
  Camera,
  ChevronsRight,
  CircleDot,
  Cone,
  Crosshair,
  Fan,
  Gauge,
  Grid2X2,
  House,
  MoveHorizontal,
  Printer,
  RotateCcw,
  ScanLine,
  Scissors,
  Thermometer,
  Unplug,
  Waypoints,
  StepForward,
  type LucideIcon,
} from 'lucide-react'
import {
  type Job,
  type Frame,
  firstLoadMM,
  type Mark,
  type Phase,
  type PrintSettings,
  stockArea,
  phases,
  density,
} from './sim/motion'
import { profile } from './sim/profiles'
import type { View } from './studio'
import './workflow.css'

export const grams = (slot: number, length: number, h3 = true) =>
  length * stockArea(h3 ? slot : 0) * density(h3 ? slot : 0)
export type Step = {
  key: string
  label: string
  icon: LucideIcon
  view: View
  rate: number
  fraction: number
  list: Mark[]
  byLayer: boolean
}
export function buildSteps(job: Job) {
  const groups: { name: string; steps: Step[] }[] = []
  const h3 = profile(job.machine).swap
  const cfg = profile(job.machine)
  const marks = (p: Phase) => job.marks.filter((m) => m.phase === p)
  const start = (p: Phase) => marks(p).filter((m) => !m.layer)
  const print = (p: Phase) => marks(p).filter((m) => m.layer)
  const group = (name: string) => groups.push({ name, steps: [] })
  const add = (
    key: string,
    label: string,
    icon: LucideIcon,
    view: View,
    list: Mark[],
    fraction = 0.25,
    rate = 1,
    byLayer = false
  ) => {
    if (list.length) groups.at(-1)!.steps.push({ key, label, icon, view, list, fraction, rate, byLayer })
  }
  group('准备')
  add('heat', '预热', Thermometer, 'all', start('heat'), 0.5, 5)
  add('home', '归零', House, 'printer', start('home').slice(0, 1), 0.1)
  add('startupLoad', h3 ? '首次装料' : '开机进料', CircleDot, 'ams', start('load'), 0.23)
  add('selector', '选料拨杆', Waypoints, 'loader', h3 ? start('load').filter((m) => m.slot !== 7) : [], 0.31, 0.25)
  add('firstTool', '首次取头', ArrowDownToLine, 'rack', start('pickup'), 0.32, 0.25)
  add('startupPurge', '开机排废', BrushCleaning, 'follow', start('purge'), 0.75)
  add('startupShake', '开机甩料', ChevronsRight, 'waste', start('shake'), 0.005, 0.05)
  add('brush', '清洁喷嘴', BrushCleaning, 'tip', start('brush'), 0.68, 0.5)
  add('level', '热床调平', ScanLine, h3 ? 'cabinet' : 'printer', start('level'), 0.3)
  add('prime', '引料线', ArrowDownToLine, 'tip', start('prime'), 0.66, 0.25)
  group('成型')
  add('first', '首层', Printer, 'bed', job.observations.wall?.slice(0, 1) ?? [])
  for (const phase of ['wall', 'skin', 'infill', 'travel', 'retract', 'recover'] as const) {
    const pull = phase === 'retract' || phase === 'recover'
    add(
      phase,
      phases[phase],
      pull ? RotateCcw : phase === 'travel' ? MoveHorizontal : Grid2X2,
      pull && cfg.a ? 'section' : phase === 'travel' ? 'model' : 'tip',
      job.observations[phase] ?? [],
      0.18,
      pull ? 0.025 : 0.25,
      true
    )
  }
  add('support', '支撑主体', Grid2X2, 'model', job.observations.support ?? [], 0.3, 1, true)
  add('interface', '支撑接触面', Waypoints, 'tip', job.observations.interface ?? [], 0.3, 0.25, true)
  add('brushPrint', '机械擦嘴', BrushCleaning, 'switcher', print('brush'), 0.25, 1)
  add('photo', '摄影停靠', Camera, 'printer', print('photo'), 0.55)
  const tower = marks('tower')
  const afterSwap = tower.filter((m) => m.towerUse === 'prime')
  add(
    'scaffold',
    '垫高塔身',
    Cone,
    'tower',
    tower.filter((m) => m.towerUse === 'sparse' || m.towerUse === 'foundation'),
    0.5
  )
  add('steady', cfg.swap ? '换头后稳压' : '切换后稳压', Cone, 'tower', afterSwap, 0.5, 0.5)
  const swaps = job.changes > 0
  if (swaps) group(job.refill ? '同料续打' : h3 ? '整头切换' : cfg.two ? '喷嘴与材料切换' : '换料与清理')
  else if (!h3) group('开机清料特写')
  if (h3) {
    const windows = new Map(job.heating.flat().map((w) => [w.start, w]))
    const warm = print('pickup').flatMap((m) => {
      const w = windows.get(m.time)
      if (!w || m.time - w.warming < 0.1) return []
      return [{ ...m, time: w.warming, end: m.time }]
    })
    add('warm', '待用头预热', Thermometer, 'rack', warm, 0.6)
    add('lower', '整头切换', Unplug, 'follow', print('lower'), 0.03, 0.5)
    add('dock', '归还打印头', ArrowDownToLine, 'swap', print('dock'), 0.34, 0.25)
    add('exchange', '空车换位', MoveHorizontal, 'rack', print('exchange'), 0.52, 0.1)
    add('pickup', '锁定打印头', Crosshair, 'swap', print('pickup'), 0.4, 0.25)
    add('raise', '挂架回升', ArrowUpFromLine, 'rack', print('raise'), 0.13, 0.25)
  } else {
    add('switch', '左右喷嘴切换', MoveHorizontal, 'switcher', print('switch'), 0.12, 0.25)
    add('liftBank', '热端架升起', ArrowUpFromLine, 'bank', print('liftBank'), 0.22, 0.5)
    add('storeTip', '归还热端', ArrowDownToLine, 'bank', print('storeTip'), 0.42, 0.25)
    add('slideTip', '空座换位', MoveHorizontal, 'bank', print('slideTip'), 0.38, 0.25)
    add('fetchTip', '装入热端', Unplug, 'bank', print('fetchTip'), 0.4, 0.25)
    add('lowerBank', '热端架落下', ArrowDownToLine, 'bank', print('lowerBank'), 0.15, 0.25)
    add('jog', '拨动清料挡板', MoveHorizontal, 'waste', marks('jog'), 0.12, 0.25)
    add('eject', '清料落槽', Droplet, 'waste', print('eject').length ? print('eject') : start('eject'), 0.12, 0.25)
    add('cut', '换料', Scissors, 'follow', cfg.a ? marks('cut').slice(0, -1) : print('cut'), 0.45)
    add('unload', '退料', RotateCcw, 'ams', cfg.a ? marks('unload').slice(0, -1) : print('unload'), 0.22, 0.5)
    if (job.refill) {
      add('tail', '排尽尾料', Droplet, 'section', print('purge').slice(0, 1), 0.46)
      add('refill', '备料送入', CircleDot, 'ams', print('load'), 0.31, 0.5)
      add('resume', '甩料续打', ChevronsRight, 'waste', print('shake').slice(-1), 0.005, 0.1)
    } else add('load', '进料', CircleDot, 'ams', print('load'), 0.31, 0.5)
    add('purge', '冲刷排废', BrushCleaning, 'follow', print('purge'), 0.54)
    if (cfg.a)
      add(
        'melt',
        '熔融换色',
        Droplet,
        'section',
        print('purge').filter((m) => m.from !== m.slot),
        0.14,
        0.25
      )
    add('shake', '甩料', ChevronsRight, 'waste', print('shake'), 0.005, 0.05)
    add('scraper', '甩料传动', Gauge, 'scraper', swaps ? print('shake') : start('shake'), 0.007, 0.05)
    add('drop', '废料落点', ArrowDownToLine, 'tray', swaps ? print('shake') : start('shake'), 0.04, 0.1)
  }
  if (!swaps && tower.length) group('平滑延时摄影')
  add('tower', '擦料塔', Cone, 'tower', afterSwap.length ? afterSwap : tower, 0.6, 0.5)
  group('收尾')
  if (cfg.a) add('lastCut', '收尾切料', Scissors, 'cut', marks('cut').slice(-1), 0.44, 0.25)
  if (cfg.a) add('lastPull', '收尾退料', RotateCcw, 'ams', marks('unload').slice(-1), 0.21, 0.5)
  add('park', '停靠', House, 'printer', marks('park').slice(-1), 0.38)
  add('cool', '冷却', Fan, 'model', marks('cool'), 0.28, 5)
  const ids = job.refill
    ? ['tail', 'refill', 'resume']
    : cfg.two && swaps
    ? ['switch', 'storeTip', 'interface', 'cut', 'tower', 'fetchTip']
    : h3
    ? swaps
      ? ['lower', 'exchange', tower.length ? 'tower' : 'pickup']
      : ['level', 'prime', tower.length ? 'tower' : 'first']
    : swaps
    ? ['cut', 'purge', tower.length ? 'tower' : 'shake']
    : ['level', 'startupPurge', tower.length ? 'tower' : 'prime']
  const all = groups.flatMap((g) => g.steps)
  const shortcuts = ids.flatMap((key) => all.filter((s) => s.key === key)).slice(0, 3)
  return { groups, shortcuts }
}

export function Process({
  settings,
  multi,
  refill,
  save,
}: {
  settings: PrintSettings
  multi: boolean
  refill?: boolean
  save: (s: PrintSettings) => void
}) {
  const [smooth, setSmooth] = useState(!!settings.smooth)
  const [tower, setTower] = useState(settings.tower !== false)
  const [skipSparse, setSkipSparse] = useState(!!settings.skipSparse)
  const [load, setLoad] = useState(!!settings.preload)
  const [flush, setFlush] = useState(settings.flush ?? 0)
  const cfg = profile(settings.machine ?? 'a1'),
    h3 = cfg.swap
  return (
    <div className="process">
      <p>
        0.4 mm 喷嘴 ·{' '}
        {cfg.p3
          ? '七个独立打印头（选配）'
          : h3
          ? '九个独立打印头'
          : cfg.id === 'h2c'
          ? '双喷嘴，右侧可更换热端'
          : cfg.two
          ? '双喷嘴，四路 AMS 与一路外挂'
          : '单喷嘴，四路进料'}
      </p>
      <label>
        <input type="checkbox" checked={smooth} onChange={(e) => setSmooth(e.target.checked)} />
        平滑延时摄影
      </label>
      <p>逐层停靠模拟取景。为恢复喷嘴压力，单色任务也会生成擦料塔。</p>
      <label>
        <input
          type="checkbox"
          disabled={smooth}
          checked={smooth || tower}
          onChange={(e) => setTower(e.target.checked)}
        />
        按需生成擦料塔
      </label>
      <p>
        {smooth
          ? '本次逐层建塔。'
          : refill
          ? '两卷使用相同材料。默认续打时不建塔。'
          : !multi
          ? '当前只有一路耗材，常规打印只画引料线。'
          : tower
          ? skipSparse
            ? '仅切换时在较低的塔顶稳压。'
            : '切换后在塔上稳压。中间没切换的层只垫高塔身，最后一次切换后停止。'
          : '已关闭。模拟中可能少用料，未计算欠挤出缺陷。'}
      </p>
      {multi && tower && !smooth && (
        <>
          <label>
            <input type="checkbox" checked={skipSparse} onChange={(e) => setSkipSparse(e.target.checked)} />
            跳过稀疏塔层
          </label>
          <p>实验选项。只在切换层建塔，喷嘴需回到较低高度。本仿真未检测与高件碰撞的风险。</p>
        </>
      )}
      {refill ? (
        <p>旧料排尽后从 4 号送入同色备料。两段排废分别按 34 和 56 mm 线材估算，沿用实拍中的两轮甩料。</p>
      ) : cfg.p3 ? (
        <p>标配五头，此处选装两枚 0.4 mm 打印头。七路均从已手动穿丝的状态开始，打印时由 AMS 3P 送料。</p>
      ) : h3 ? (
        <>
          <label>
            <input type="checkbox" checked={load} onChange={(e) => setLoad(e.target.checked)} />
            模拟首次装料
          </label>
          <p>依次给本任务用到的打印头装料，8 号位走手动 TPU 旁路。关闭时从已装料状态开始。</p>
        </>
      ) : (
        <>
          <label>
            换料冲刷量
            <select aria-label="换料冲刷量" value={flush} onChange={(e) => setFlush(+e.target.value)}>
              <option value="0">按料位组合估算</option>
              {[135, 270, 405, 540].map((v) => (
                <option key={v} value={v}>
                  {v} mm³
                </option>
              ))}
            </select>
          </label>
          <p>仅在同一个喷嘴更换耗材时生效。开机排废、引料线和擦料塔单独计算。自定义颜色只改外观。</p>
        </>
      )}
      <button
        className="outline"
        onClick={() =>
          save({ smooth, tower, skipSparse: tower && !smooth && skipSparse, preload: load, flush: flush || undefined })
        }
      >
        应用并重新切片
      </button>
    </div>
  )
}

export function frameHint(frame: Frame | undefined, h3: boolean) {
  const warming = frame?.targets.findIndex((t, k) => t > 0 && k !== frame.attached && frame.temps[k] < t - 0.1) ?? -1
  return !frame
    ? ''
    : frame.towerUse === 'prime'
    ? (h3 ? '换头后稳压' : '切换后稳压') + ' · ' + frame.z.toFixed(2) + ' mm'
    : frame.towerUse === 'photo'
    ? '摄影后恢复压力'
    : frame.towerUse
    ? frame.towerUse === 'foundation'
      ? '铺塔底 · 未换料'
      : '垫高塔身 · 未换料'
    : h3
    ? frame.phase === 'load'
      ? (frame.slot === 7 ? '手动旁路' : '自动进料') +
        ' · ' +
        (frame.slot + 1) +
        ' 号位 · ' +
        Math.round(firstLoadMM[frame.slot] * frame.preload[frame.slot]) +
        ' mm'
      : (frame.attached < 0 ? '空车' : '打印头 ' + (frame.attached + 1)) +
        (warming >= 0 ? ' · ' + (warming + 1) + ' 号预热中' : '')
    : frame.phase === 'purge' && frame.flush
    ? Math.round(frame.flush.amount) +
      ' / ' +
      Math.round(frame.flush.volume) +
      ' mm³ · ' +
      (frame.flow > 0
        ? '挤出 ' + frame.flow.toFixed(1) + ' mm³/s'
        : frame.feed === 0
        ? '风扇冷却定形'
        : frame.feed < 0
        ? '回抽'
        : '复位进料')
    : ['unload', 'load', 'retract', 'recover'].includes(frame.phase)
    ? '料盘 ' +
      (frame.slot + 1) +
      ' · ' +
      (frame.feed > 0 ? '送丝 ' : '回抽 ') +
      Math.abs(frame.feed).toFixed(1) +
      ' mm/s'
    : ''
}

export function StepList({
  job,
  steps,
  event,
}: {
  job: Job
  steps: ReturnType<typeof buildSteps>
  event: (step: Step) => void
}) {
  const h3 = profile(job.machine).swap
  return (
    <>
      <p>
        {job.layers.length} 层 · {job.changes} 次{job.refill ? '续料' : h3 ? '换头' : '材料切换'} · 预计用料{' '}
        {job.used.reduce((sum, l, i) => sum + grams(i, l, h3), 0).toFixed(2)} g
      </p>
      <p className="usage">
        引料线约 {job.primeMass.toFixed(3)} g{job.waste > 0 && ' · 排废约 ' + (job.waste * 0.00124).toFixed(2) + ' g'}
        {job.supportMass > 0 &&
          ' · 支撑主体 ' + job.supportMass.toFixed(2) + ' g · 接触面 ' + job.interfaceMass.toFixed(2) + ' g'}
        {job.towerVolume > 0 && ' · 擦料塔约 ' + job.towerMass.toFixed(2) + ' g'}
      </p>
      <p className="usage">再点同一步骤可跳到下一次。成型路径每层选一段观察。</p>
      {steps?.groups.map((g) => (
        <div key={g.name}>
          <h3 className="group-title">{g.name}</h3>
          <div className="events">
            {g.steps.map((step) => (
              <button key={step.key} className="jump" onClick={() => event(step)}>
                <step.icon />
                <span>{step.label}</span>
                <small>
                  {step.list.length} {step.byLayer ? '层' : '次'}
                </small>
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  )
}
export function Layers({
  job,
  frame,
  status,
  jump,
  step,
  seek,
  go,
}: {
  job: Job
  frame?: Frame
  status: string
  jump: (layer: number) => void
  step: (dir: number) => void
  seek: (time: number) => void
  go: (v: View) => void
}) {
  const cfg = profile(job.machine),
    h3 = cfg.swap,
    time = frame?.time ?? 0,
    layer = frame?.layer ?? 0
  const [layerField, setLayerField] = useState(String(Math.max(1, layer)))
  return (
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
        X {((frame?.x ?? 0) + cfg.x / 2).toFixed(2)}　Y {((frame?.y ?? 0) + cfg.y / 2).toFixed(2)}　Z{' '}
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
          −50 ms
        </button>
        <button className="link" onClick={() => seek(time - 0.005)}>
          −5 ms
        </button>
        <output title="模拟秒数">{time.toFixed(3)} s</output>
        <button className="link" onClick={() => seek(time + 0.005)}>
          +5 ms
        </button>
        <button className="link" onClick={() => seek(time + 0.05)}>
          +50 ms
        </button>
      </div>
      <div className="row step-row">
        <button className="link" onClick={() => go('paths')}>
          仅看打印件
        </button>
        <button className="link" onClick={() => go(h3 ? 'rack' : cfg.a ? 'scraper' : cfg.two ? 'switcher' : 'waste')}>
          {cfg.p3 ? '七头挂架' : h3 ? '九头挂架' : cfg.a ? '甩料传动' : cfg.two ? '双喷嘴切换' : '清料槽'}
        </button>
      </div>
    </>
  )
}

export function Metric({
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
