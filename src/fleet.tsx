import { ChevronDown, ChevronLeft, Check, ArrowRightLeft, Eye, EyeOff } from 'lucide-react'
import { useMemo } from 'react'
import { machines, profile, supportSlot, type Machine } from './sim/profiles'
import { type Cycle } from './sim/cycles'
import { type Job } from './sim/motion'
import { library } from './sim/library'
import './fleet.css'

export function MachinePicker({ machine, model }: { machine: Machine; model: string }) {
  return (
    <div className="fleet">
      {['a', 'p', 'x', 'h'].map((series) => (
        <section key={series}>
          <h3>{series.toUpperCase()} 系列</h3>
          {machines
            .filter((key) => key[0] === series)
            .map((key) => {
              const m = profile(key)
              const same = library(key).some((d) => d.id === model)
              const href = '?machine=' + key + (same ? '&model=' + model : '')
              return (
                <a key={key} href={href} aria-current={key === machine ? 'page' : undefined}>
                  <b>{m.name}</b>
                  <span>
                    {m.x} × {m.y} × {m.z} mm
                  </span>
                  <small>
                    {m.p3
                      ? '选配七头'
                      : m.h3
                      ? '九头快换'
                      : key === 'h2c'
                      ? '双喷嘴 · Vortek'
                      : m.two
                      ? '双喷嘴'
                      : m.a
                      ? '动床'
                      : 'CoreXY'}{' '}
                    · {m.ams}
                  </small>
                  {machine === key && <Check />}
                </a>
              )
            })}
        </section>
      ))}
      <p>选择机型会重启仿真，可用时沿用当前内置模型。尺寸为标称范围，双喷嘴共同工作区域更小。</p>
    </div>
  )
}

export const roll = 0.22
export function clockText(t: number) {
  return [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t % 60)]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

export function CycleBar({ list, time, jump }: { list: Cycle[]; time: number; jump: (index: number) => void }) {
  const options = useMemo(
    () =>
      list.map((c, i) => (
        <option key={i} value={i}>
          {i + 1} · {clockText(c.time)} · 第 {c.layer} 层 · {c.kind} {c.from + 1} → {c.to + 1}
        </option>
      )),
    [list]
  )
  if (!list.length) return null
  const next = list.findIndex((c) => c.time - roll > time + 0.001)
  const before = next < 0 ? list.length - 1 : next - 1
  const during = before >= 0 && time <= list[before].end
  const target = next < 0 ? 0 : next
  const previous = (before - (during ? 1 : 0) + list.length) % list.length
  const cycle = list[target]
  return (
    <div className="cycle-bar">
      <button title="上一个切换节点" onClick={() => jump(previous)}>
        <ChevronLeft />
      </button>
      <button
        className="cycle-jump"
        title={'播放第 ' + (target + 1) + ' 次' + cycle.kind + ' (N)'}
        onClick={() => jump(target)}
      >
        <ArrowRightLeft />
        {list.length === 1 ? (next < 0 ? '重播' : '播放') : '下一次'}
        {cycle.kind}
      </button>
      <label>
        <span>
          {during ? before + 1 : target + 1} / {list.length}
        </span>
        <ChevronDown />
        <select
          aria-label="选择切换节点"
          value=""
          onChange={(e) => {
            jump(+e.target.value)
            e.target.blur()
          }}
        >
          <option disabled value="">
            按停印时间选择 · 1× 播放
          </option>
          {options}
        </select>
      </label>
    </div>
  )
}

export function SupportInfo({
  job,
  show,
  toggle,
  multi,
  model,
}: {
  job: Job
  show: boolean
  toggle: () => void
  multi: boolean
  model: string
}) {
  const m = profile(job.machine),
    other = supportSlot(job.machine) + 1
  return (
    <div className="supports">
      <div className="row">
        <b>{multi ? 'PLA + 易剥离支撑料' : '同料支撑'}</b>
        <button className="link" aria-pressed={!show} onClick={toggle}>
          {show ? <EyeOff /> : <Eye />}
          {show ? '隐藏支撑' : '显示支撑'}
        </button>
      </div>
      <p>
        {multi
          ? (m.two ? (m.id === 'h2c' ? '右嘴打印工件，左嘴' : '左嘴打印工件，右嘴') : '') +
            other +
            ' 号' +
            (m.swap ? '头' : '料') +
            (model === 'support-full' ? '打印整段支撑' : '只打接触面') +
            '，接触间隙 0 mm。'
          : '顶面留一层间隙 ' + job.height.toFixed(2) + ' mm。'}
      </p>
      <small>
        支撑主体 {job.supportMass.toFixed(2)} g　接触面 {job.interfaceMass.toFixed(2)} g
      </small>
      {multi && (
        <p>
          共切换 {job.changes} 次 · 支撑料约{' '}
          {((model === 'support-full' ? job.supportMass : 0) + job.interfaceMass).toFixed(2)} g（不含塔与排废）
        </p>
      )}
    </div>
  )
}
