// Coordinates in the planner are bed-relative. (0,0) is the centre of the PEI sheet.
// The renderer inverts Y for the part, then moves the bed by +Y in world Z.
import type { Path } from './models'
import { flushPlan, rackContact, filamentArea } from './flush'
import { scheduleHeat, readHeat, type HeatWindow } from './heaters'
export type Machine = 'a1' | 'h3c'
export type PrintSettings = { machine?: Machine; preload?: boolean; smooth?: boolean; tower?: boolean; flush?: number }
export const h3Colors = [
  '#ff7e12',
  '#fff1d1',
  '#00a99a',
  '#203358',
  '#e3343e',
  '#fcc733',
  '#237bd9',
  '#242732',
  '#ec7caa',
]
export const density = (slot: number) => (slot === 7 ? 0.0012 : 0.00124)
export const stockArea = (slot: number) => (slot === 7 ? Math.PI * 1.425 ** 2 : filamentArea)
export const dockX = (slot: number) => (slot - 4) * 38

export const phases = {
  heat: '预热',
  lower: '挂架下降',
  dock: '归还打印头',
  exchange: '空车换位',
  pickup: '锁定打印头',
  raise: '挂架回升',
  photo: '延时摄影停靠',
  home: '归零',
  load: '进料',
  purge: '冲刷排废',
  shake: '甩料',
  brush: '擦嘴',
  level: '热床调平',
  prime: '引料线',
  travel: '空移',
  retract: '回抽',
  recover: '复位进料',
  wall: '打印外壁',
  skin: '表面填充',
  infill: '内部填充',
  cut: '切料',
  unload: '退料',
  tower: '擦料塔',
  park: '停靠',
  cool: '冷却',
} as const
export type Phase = keyof typeof phases
const names = Object.keys(phases) as Phase[]
export const phaseCode = (p: Phase) => names.indexOf(p)
export const width = 0.42

export const wasteX = -176.2
export const h3TowerXY = [110, -110] as const
// Path lengths to the parked PrintTools. Loading rates are estimates, not firmware.
export const firstLoadMM = [1142.46, 1127.97, 1146.52, 1143.52, 1217.33, 1200.14, 1146.52, 556.5, 1142.46]
export const towerXY = [-84, 84] as const
export const colorSet = ['#ff7e12', '#fff1d1', '#00a99a', '#203358']
export const deposit = ['prime', 'wall', 'skin', 'infill', 'tower'] as const

// Packed rows make scrubbing O(log n), and allow the worker to transfer one buffer.
// Row i is the end of a move. Its start is the previous endpoint.
export const C = {
  time: 0,
  x: 1,
  y: 2,
  z: 3,
  phase: 4,
  layer: 5,
  slot: 6,
  length: 7,
  start: 8,
  peak: 9,
  end: 10,
  acc: 11,
  feed: 12,
  vol: 13,
  beads: 14,
  a: 15,
  b: 16,
  c: 17,
  d: 18,
  rack: 24,
  attached: 25,
} as const
export const N = 26
export type Mark = {
  phase: Phase
  time: number
  end: number
  layer: number
  slot: number
  from: number
  purge?: { offset: number; volume: number }
}
export type Job = {
  data: Float64Array
  marks: Mark[]
  layers: number[]
  duration: number
  count: number
  height: number
  first: number
  cleanAt: number
  unloadAt: number
  waste: number
  auxVolume: number
  used: number[]
  machine: Machine
  smooth: boolean
  primeVolume: number
  towerVolume: number
  towerMass: number
  primeMass: number
  changes: number
  loading?: Mark[]
  heating: HeatWindow[][]
  observations: Partial<Record<Phase, Mark[]>>
}
export type Position = { x: number; y: number; z: number }
type XY = [number, number]
const clamp = (x: number) => Math.max(0, Math.min(1, x))

function slotOrder(paths: Path[], slot: number) {
  return [...new Set(paths.map((p) => p.slot))].sort((a, b) => Number(b === slot) - Number(a === slot))
}
export function plan(layers: Path[][], height: number, mono?: number, settings: PrintSettings = {}): Job {
  const machine = settings.machine ?? 'a1',
    h3 = machine === 'h3c',
    smooth = !!settings.smooth
  if (!h3 && settings.flush !== undefined && (!Number.isFinite(settings.flush) || settings.flush <= 0))
    throw Error('换料冲刷量必须为正数')
  const channels = h3 ? 9 : 4
  const observations: Job['observations'] = {}
  let rack = 0,
    attached = -1,
    primeVolume = 0,
    towerVolume = 0,
    primeMass = 0,
    towerMass = 0,
    swaps = 0
  if (!layers.length || !layers.some((row) => row.length)) throw Error('模型没有可打印的路径')
  let data = new Float64Array(N * 65536),
    n = 0
  let x = 0,
    y = 0,
    z = 112,
    layer = 0,
    slot = mono ?? layers.find((row) => row.length)![0].slot
  if (
    mono !== undefined
      ? mono < 0 || mono >= channels
      : layers.some((row) => row.some((p) => p.slot < 0 || p.slot >= channels))
  )
    throw Error('当前机型没有对应料盘')
  const multi = mono === undefined && layers.some((row) => row.some((p) => p.slot !== slot))
  const marks: Mark[] = [],
    changes = new Map<number, number>()
  const levels: number[] = [],
    used = new Array<number>(channels).fill(0)
  const area = height * (width - height * (1 - Math.PI / 4))
  let count = 0,
    waste = 0,
    auxVolume = 0
  function add(
    p: Phase,
    X: number,
    Y: number,
    Z: number,
    rate: number,
    seconds = 0,
    volume = 0,
    feed = volume / stockArea(slot)
  ) {
    const distance = Math.hypot(X - x, Y - y, Z - z)
    if (n && distance < 1e-6 && !seconds) return
    if (n === data.length) {
      if (n / N > 800000) throw Error('路径过于复杂，请提高层高或简化模型')
      const old = data
      data = new Float64Array(old.length * 2)
      data.set(old)
    }
    const print = volume > 0 && p !== 'purge'
    if (print) count++
    if (p === 'tower' || p === 'prime') auxVolume += volume
    if (p === 'prime') {
      primeVolume += volume
      primeMass += density(slot) * volume
    }
    if (p === 'tower') {
      towerVolume += volume
      towerMass += density(slot) * volume
    }
    used[slot] += feed
    data[n + C.time] = seconds
    data[n + C.x] = x = X
    data[n + C.y] = y = Y
    data[n + C.z] = z = Z
    data[n + C.phase] = phaseCode(p)
    data[n + C.layer] = layer
    data[n + C.slot] = slot
    data[n + C.length] = distance
    data[n + C.acc] = Z !== data[n - N + C.z] ? (h3 ? 1000 : 1100) : print ? (h3 ? 12500 : 4400) : h3 ? 9000 : 8500
    data[n + C.rack] = rack
    data[n + C.attached] = h3 ? attached : slot
    data[n + C.peak] = rate
    data[n + C.feed] = feed
    data[n + C.vol] = volume
    data[n + C.beads] = count
    for (let i = 0; i < channels; i++) data[n + C.a + i] = used[i]
    n += N
  }
  const dwell = (p: Phase, s: number, feed = 0) => add(p, x, y, z, 0, s, 0, feed)
  const move = (p: Phase, X: number, Y: number, Z = z, v = h3 ? 550 : 300) =>
    add(p, X, Y, Z, Math.min(v, Z === z ? v : h3 ? 35 : 25))
  const extrude = (p: Phase, X: number, Y: number, v: number) =>
    add(p, X, Y, z, Math.min(v, (slot === 7 ? 5 : h3 ? 24 : 18) / area), 0, area * Math.hypot(X - x, Y - y))
  function travel(X: number, Y: number, Z: number) {
    const long = Math.hypot(X - x, Y - y) > 4
    const pull = slot === 7 ? 0.34 : 0.8
    if (long) dwell('retract', pull / 30, -pull)
    const lift = long ? Math.max(z, Z + 0.4) : Z
    if (lift > z) move('travel', x, y, lift)
    move('travel', X, Y)
    move('travel', x, y, Z)
    if (long) dwell('recover', pull / 30, pull)
  }
  function shake(cycles: number, dx = 10) {
    for (let k = 0; k < cycles; k++) {
      move('shake', wasteX + dx, y, z, layer ? 300 : 500)
      move('shake', wasteX, y, z, 50)
    }
  }
  function purge(from: number) {
    const emit = (volume: number, rate: number) => {
      waste += volume
      add('purge', x, y, z, 0, volume / rate, volume)
    }
    changes.set(n, from)
    if (!layer) {
      // PLA startup, two 50 mm strokes and the finishing 5 mm at F200.
      for (const e of [50, 50, 5]) emit(e * filamentArea, (200 / 60) * filamentArea)
      dwell('purge', 0.1, -0.5)
      shake(3, 19.7)
      dwell('recover', 0.1, 0.5)
      return
    }
    // The matrix is an estimate. User-entered volumes bypass it.
    const volumes = [
      [0, 270, 190, 135],
      [135, 0, 180, 135],
      [190, 300, 0, 145],
      [255, 405, 240, 0],
    ]
    const volume = settings.flush ?? volumes[from][slot]
    for (const { pulse, last, pull, cycles } of flushPlan(volume)) {
      for (const part of pulse) emit(part.volume, part.rate)
      if (pull) {
        dwell('purge', 2 / 30, -2)
        dwell('purge', 2 / 5, 2)
      }
      if (last) {
        emit(6 * filamentArea, 21)
        dwell('purge', 2 / 30, -2)
      }
      if (cycles) {
        dwell('purge', 3)
        shake(cycles)
      }
    }
    dwell('recover', 2 / 30, 2)
  }
  // Loads are held by the independent PrintTools. The carriage must be
  // stationary, at precisely the seat, when the attachment changes.
  function swapTool(next: number, initial = false) {
    const old = slot
    move('travel', x, y, initial ? z : z + 3)
    move('travel', dockX(old), -145)
    rack = 1
    dwell('lower', 0.52)
    if (!initial) {
      move('dock', dockX(old), -193, z, 148)
      dwell('dock', 0.39)
      attached = -1
      move('exchange', dockX(old), -155, z, 235)
      move('exchange', dockX(next), -155, z, 550)
    }
    slot = next
    changes.set(n, old)
    move('pickup', dockX(next), -193, z, 145)
    dwell('pickup', 0.41)
    attached = slot
    move('pickup', x, -135, z, 235)
    rack = 0
    dwell('raise', 0.48)
  }
  function change(next: number) {
    swaps++
    if (h3) {
      swapTool(next)
      return
    }
    const previous = slot
    move('travel', x, y, z + 3, 20)
    move('travel', 136, y)
    move('cut', 139, y, z, 10)
    dwell('cut', 0.1)
    move('cut', 136, y, z, 10)
    dwell('unload', 2.25, -36)
    move('travel', wasteX, 0)
    slot = next
    dwell('load', 3.2, 36)
    purge(previous)
  }
  // Each color gets a separate band on the same layer. A sparse scaffold below
  // the final color change keeps later priming lines supported.
  function tower(band: number, bands: number, prime: boolean) {
    const station = h3 ? h3TowerXY : towerXY
    const X = station[0] - 13,
      Y = station[1] - 10
    const a = Y + (band * 20) / bands,
      b = Y + ((band + 1) * 20) / bands - 0.42
    travel(X, a, layer * height)
    const line = (u: number, v: number) => extrude('tower', u, v, layer === 1 ? 35 : 85)
    line(X + 26, a)
    line(X + 26, b)
    line(X, b)
    line(X, a)
    const pitch = layer === 1 ? 0.42 : prime ? (h3 ? 1.95 : 0.84) : 3.8
    const vertical = layer % 2 === 0
    let toggle = false
    for (let u = pitch; u < (vertical ? 26 : b - a) - 0.22; u += pitch) {
      if (vertical) {
        line(X + u, toggle ? b : a)
        line(X + u, toggle ? a : b)
      } else {
        line(toggle ? X + 26 : X, a + u)
        line(toggle ? X : X + 26, a + u)
      }
      toggle = !toggle
    }
  }
  dwell('heat', 0)
  dwell('heat', 36)
  if (h3) {
    move('home', -165, 160)
    move('home', 0, 0)
    if (settings.preload) {
      const firstSlot = slot
      const channels = new Set<number>()
      for (const row of layers) for (const path of row) channels.add(mono ?? path.slot)
      for (const k of channels) {
        slot = k
        dwell('load', k === 7 ? firstLoadMM[k] / 64 : 2.1 + (firstLoadMM[k] - 70) / 165)
      }
      slot = firstSlot
    }
    swapTool(slot, true)
    move('home', 0, 0)
    move('home', 0, 0, 0.15)
    move('home', 0, 0, 6)
    move('brush', 84, 179)
    move('brush', 84, 186)
    move('brush', 84, 173)
    for (let k = 0; k < 5; k++) move('brush', k % 2 ? 74 : 62, 173, z, 100)
    move('brush', 16, 165)
    move('brush', 16, 165, 0.3)
    for (let k = 0; k < 5; k++) move('brush', k % 2 ? 23 : 9, 165, z, 88)
  } else {
    move('home', -128, -128)
    move('home', 0, 0)
    move('home', 0, 0, 0.15)
    move('home', 0, 0, 10)
    move('home', wasteX, 0)
    dwell('load', 4.5, 36)
    purge(slot)
    move('brush', 0, 131)
    move('brush', 0, 131, 0.1)
    for (let i = 0; i <= 36; i++)
      move('brush', 1.4 * Math.sin((i * Math.PI) / 6), 131 + 1.4 * Math.cos((i * Math.PI) / 6), 0.1, 12)
    move('brush', x, y, 5)
    for (const start of [-73, -98]) {
      move('brush', start, 122)
      move('brush', x, y, 1.3)
      move('brush', x, 134.5, z, 100)
      const dir = start === -73 ? -1 : 1
      for (let i = 0; i < 6; i++) {
        if (i) move('brush', x, y - 0.5)
        move('brush', x + dir * (i % 2 ? -1 : 1) * (i ? 45 : 35), y, z, 500)
      }
      move('brush', x, y, 6.3)
    }
  }
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 5; i++) {
      move('level', x, y, 3)
      move('level', (j % 2 ? 2 - i : i - 2) * (h3 ? 70 : 54), (j - 2) * (h3 ? 70 : 54))
      move('level', x, y, 0.01, 6)
      dwell('level', 0.12)
    }
  move('level', x, y, 4)
  move('prime', h3 ? 85 : -20, h3 ? -159.5 : -127.5)
  move('prime', x, y, height)
  // Short front purge stripe and alternating feed-rate calibration bars.
  if (h3) {
    extrude('prime', 125, y, 48)
    extrude('prime', 125, y + 0.46, 32)
    extrude('prime', 85, y, 55)
  } else {
    extrude('prime', 0, y, 35)
    for (let i = 1; i <= 5; i++) extrude('prime', i * 5, y, i % 2 ? 30 : 120)
  }
  // Simulate the color order once to find the last required tower layer.
  // Continuing a tall unused tower would add both time and material.
  let lastTower = 0,
    lastSlot = slot
  if (multi)
    layers.forEach((paths, i) => {
      const order = slotOrder(paths, lastSlot)
      if (order.some((s) => s !== lastSlot)) lastTower = i + 1
      lastSlot = order.at(-1) ?? lastSlot
    })
  if (smooth) lastTower = layers.length
  else if (settings.tower === false) lastTower = 0
  const first = n
  for (const paths of layers) {
    layer++
    levels.push(n)
    if (smooth && layer > 1) {
      dwell('photo', 0.04, -0.8)
      move('photo', x, y, z + 0.4)
      move('photo', h3 ? 0 : -128, h3 ? 145 : 0)
      if (!h3) move('photo', wasteX, 0, z, 50)
      dwell('photo', 0.3)
      if (!h3) move('photo', -128, 0)
      dwell('photo', 0.04, 0.8)
    }
    const slots = mono !== undefined ? [mono] : slotOrder(paths, slot)
    for (const [band, s] of slots.entries()) {
      const swapped = slot !== s
      if (swapped) change(s)
      if (layer <= lastTower) tower(band, slots.length, swapped)
      for (const path of paths) {
        if (mono === undefined && path.slot !== s) continue
        const [start, ...others] = path.points
        if (!start || !others.length) continue
        travel(...start, height * layer)
        const speed = layer === 1 ? 35 : path.kind === 'wall' ? 85 : path.kind === 'skin' ? 100 : 145
        for (const [u, v] of others as XY[]) extrude(path.kind, u, v, speed)
      }
    }
  }
  move('park', x, y, z + 4)
  if (h3) {
    move('park', 0, 135)
    move('park', 0, 135, Math.min(z + 85, 315))
  } else {
    move('park', 136, 0)
    move('cut', 139, 0, z, 10)
    dwell('cut', 0.1)
    move('cut', 136, 0, z, 10)
    dwell('unload', 2.4, -36)
    move('park', wasteX, 0)
    move('park', x, y, Math.min(255, z + 50))
    move('park', x, 104)
  }
  dwell('cool', 40)

  // Junction velocity from the vector change, then reverse braking and forward
  // acceleration passes. Triangular profiles arise naturally on short segments.
  for (let i = N; i < n - N; i += N) {
    const d = data[i + C.length],
      d2 = data[i + N + C.length]
    if (!d || !d2) continue
    let diff = 0
    for (let k = C.x; k <= C.z; k++) {
      diff += ((data[i + k] - data[i - N + k]) / d - (data[i + N + k] - data[i + k]) / d2) ** 2
    }
    const deltaZ = Math.abs((data[i + C.z] - data[i - N + C.z]) / d - (data[i + N + C.z] - data[i + C.z]) / d2)
    data[i + C.end] = Math.min(
      data[i + C.peak],
      data[i + N + C.peak],
      (h3 ? 9 : 10) / Math.sqrt(diff),
      h3 && deltaZ ? 1 / deltaZ : Infinity
    )
  }
  for (let i = n - N; i > N; i -= N) {
    data[i - N + C.end] = Math.min(
      data[i - N + C.end],
      Math.sqrt(data[i + C.end] ** 2 + 2 * data[i + C.acc] * data[i + C.length])
    )
  }
  let t = 0
  for (let i = N; i < n; i += N) {
    const phase = names[data[i + C.phase]],
      l = data[i + C.layer]
    const prev = marks.at(-1)
    const observe = ['wall', 'skin', 'infill', 'retract', 'recover', 'travel'].includes(phase)
    if (!observe) {
      if (!prev || prev.end !== t || prev.phase !== phase || prev.layer !== l || prev.slot !== data[i + C.slot])
        marks.push({
          phase,
          time: t,
          end: t,
          layer: l,
          slot: data[i + C.slot],
          from: changes.get(i) ?? data[i + C.slot],
        })
    }
    const before = t
    const d = data[i + C.length],
      a = data[i + C.acc]
    if (!d) t += data[i + C.time]
    else {
      const u = (data[i + C.start] = data[i - N + C.end])
      const v = (data[i + C.end] = Math.min(data[i + C.end], Math.sqrt(u * u + 2 * a * d)))
      const m = (data[i + C.peak] = Math.min(data[i + C.peak], Math.sqrt(a * d + (u * u + v * v) / 2)))
      t += (2 * m - u - v) / a + Math.max(0, d - (2 * m * m - u * u - v * v) / (2 * a)) / m
    }
    data[i + C.time] = t
    if (!observe) {
      const m = marks.at(-1)!
      m.end = t
      if (phase === 'purge') {
        const p = (m.purge ??= { offset: i, volume: 0 })
        p.volume += data[i + C.vol]
      }
    } else if (
      l &&
      (data[i + C.vol] > 0 || phase === 'retract' || phase === 'recover' || (phase === 'travel' && d >= 6))
    ) {
      // Only keep a representative long move per phase and layer. A jump to
      // the next layer is usable even when it contains 800 very short beads.
      const list = (observations[phase] ??= [])
      const last = list.at(-1)
      if (!last || last.layer !== l || last.end - last.time < t - before) {
        if (last?.layer === l) list.pop()
        list.push({ phase, layer: l, time: before, end: t, slot: data[i + C.slot], from: data[i + C.slot] })
      }
    }
  }
  const cleanAt = marks.find((m) => m.phase === 'brush')!.time
  const unloadAt = marks.filter((m) => m.phase === 'unload').at(-1)?.end ?? t
  return {
    data: data.slice(0, n),
    machine,
    smooth,
    observations,
    changes: swaps,
    primeVolume,
    towerVolume,
    primeMass,
    towerMass,
    loading: h3 && settings.preload ? marks.filter((m) => m.phase === 'load') : undefined,
    heating: h3 ? scheduleHeat(marks, t) : [],
    marks,
    cleanAt,
    unloadAt,
    layers: levels.map((i) => data[i - N]),
    first: data[first - N],
    duration: t,
    count,
    height,
    waste,
    auxVolume,
    used,
  }
}
export function sample(job: Job, time: number) {
  const data = job.data
  time = Math.max(0, Math.min(job.duration, time))
  let lo = 1,
    hi = data.length / N - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (data[mid * N] <= time) lo = mid + 1
    else hi = mid
  }
  const i = lo * N,
    j = i - N,
    dt = time - data[j],
    duration = data[i] - data[j]
  const phase = names[data[i + C.phase]],
    layer = data[i + C.layer],
    slot = data[i + C.slot]
  const d = data[i + C.length],
    a = data[i + C.acc],
    u = data[i + C.start],
    v = data[i + C.end],
    m = data[i + C.peak]
  let speed = 0,
    ratio = clamp(dt / duration)
  if (d) {
    const tail = duration - dt
    speed = Math.min(m, u + a * dt, v + a * tail)
    if (dt < (m - u) / a) ratio = (u * dt + 0.5 * a * dt * dt) / d
    else if (tail < (m - v) / a) ratio = 1 - (v * tail + 0.5 * a * tail * tail) / d
    else ratio = (m * dt - (m - u) ** 2 / (2 * a)) / d
    ratio = clamp(ratio)
  }
  const at = (k: number) => data[j + k] + (data[i + k] - data[j + k]) * ratio
  const flow = data[i + C.vol] * (d ? speed / d : 1 / duration)
  const x = at(C.x),
    y = at(C.y),
    z = at(C.z)
  const remaining = job.duration - time
  // Warm-up and decay approximate the commanded thermal setpoints. During the
  // cleaning and probing cycle a lower target helps limit material ooze.
  const coolStart = job.cleanAt
  const dip = 50 * clamp((time - coolStart) / 10) * clamp((job.first - time) / 10)
  let nozzle = 22 + 198 * Math.min(1, time / 36) ** 0.85 * Math.exp(-Math.max(0, 40 - remaining) / 52) - dip
  const bed = 22 + 38 * Math.min(1, time / 45) * Math.exp(-Math.max(0, 40 - remaining) / 136)
  const detached =
    ((phase === 'travel' || phase === 'park') && names[data[j + C.phase]] === 'unload') ||
    (phase === 'park' && time >= job.unloadAt) ||
    phase === 'cool' ||
    phase === 'heat' ||
    phase === 'home'
  const h3 = job.machine === 'h3c'
  const lengths = job.used.map((_, k) => at(C.a + k))
  const preload: number[] = job.used.map(() => (job.loading ? 0 : 1))
  for (const m of job.loading ?? []) {
    const elapsed = time - m.time
    const mm = m.slot === 7 ? elapsed * 64 : elapsed < 2.1 ? (70 * elapsed) / 2.1 : 70 + (elapsed - 2.1) * 165
    preload[m.slot] = time >= m.end ? 1 : clamp(mm / firstLoadMM[m.slot])
  }
  let flush
  if (!h3 && (phase === 'load' || phase === 'purge')) {
    let lo = 0,
      hi = job.marks.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (job.marks[mid].end <= time) lo = mid + 1
      else hi = mid
    }
    const mark = job.marks[lo + (phase === 'load' ? 1 : 0)]
    if (mark?.purge) {
      const { offset, volume } = mark.purge
      let amount = 0
      for (let n = offset; n < i; n += N) amount += data[n + C.vol]
      if (phase === 'purge') amount += data[i + C.vol] * ratio
      flush = { from: mark.from, amount, volume }
    }
  }
  const { temps, targets } = h3 ? readHeat(job.heating, time) : { temps: [nozzle], targets: [220] }
  const attached = data[i + C.attached]
  if (h3) nozzle = temps[attached < 0 ? slot : attached]
  const r = clamp(at(C.rack))
  const rack = r * r * (3 - 2 * r)
  return {
    time,
    x,
    y,
    z,
    phase,
    slot,
    flush,
    preload,
    detached: h3 ? attached < 0 : detached,
    attached,
    rack,
    temps,
    targets,
    layer,
    speed,
    flow,
    ratio,
    feed: data[i + C.feed] * (d ? speed / d : 1 / duration),
    nozzle,
    bed,
    lengths,
    index: i,
    beads: data[j + C.beads],
    active: data[i + C.beads] > data[j + C.beads],
    cut: phase === 'cut' ? clamp((x - 136) / 3) : 0,
    wipe: h3 ? 0 : rackContact(x, wasteX),
    fan:
      phase === 'shake'
        ? 178 / 255
        : phase === 'purge'
        ? layer === 0
          ? data[i + C.feed] > 5.01
            ? 0
            : 178 / 255
          : duration > 2.98 && !flow
          ? 178 / 255
          : 60 / 255
        : layer > 1 && remaining > 40
        ? 0.8
        : 0,
  }
}
export type Frame = ReturnType<typeof sample>
