// Coordinates in the planner are bed-relative. (0,0) is the centre of the PEI sheet.
// The renderer inverts Y for the part, then moves the bed by +Y in world Z.
import type { Path } from './models'

export const phases = {
  heat: '预热',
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
const filament = Math.PI * (1.75 / 2) ** 2
export const wasteX = -176.2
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
} as const
export const N = 19
export type Mark = { phase: Phase; time: number; end: number; layer: number; slot: number; from: number }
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
}
export type Position = { x: number; y: number; z: number }
type XY = [number, number]
const clamp = (x: number) => Math.max(0, Math.min(1, x))

function slotOrder(paths: Path[], slot: number) {
  return [...new Set(paths.map((p) => p.slot))].sort((a, b) => Number(b === slot) - Number(a === slot))
}
export function plan(layers: Path[][], height: number, mono?: number): Job {
  if (!layers.length || !layers.some((row) => row.length)) throw Error('模型没有可打印的路径')
  let data = new Float64Array(N * 65536),
    n = 0
  let x = 0,
    y = 0,
    z = 112,
    layer = 0,
    slot = mono ?? layers.find((row) => row.length)![0].slot
  const multi = mono === undefined && layers.some((row) => row.some((p) => p.slot !== slot))
  const marks: Mark[] = [],
    changes = new Map<number, number>()
  const levels: number[] = [],
    used = [0, 0, 0, 0]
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
    feed = volume / filament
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
    used[slot] += feed
    data[n + C.time] = seconds
    data[n + C.x] = x = X
    data[n + C.y] = y = Y
    data[n + C.z] = z = Z
    data[n + C.phase] = phaseCode(p)
    data[n + C.layer] = layer
    data[n + C.slot] = slot
    data[n + C.length] = distance
    data[n + C.acc] = Z !== data[n - N + C.z] ? 1100 : print ? 4400 : 8500
    data[n + C.peak] = rate
    data[n + C.feed] = feed
    data[n + C.vol] = volume
    data[n + C.beads] = count
    for (let i = 0; i < 4; i++) data[n + C.a + i] = used[i]
    n += N
  }
  const dwell = (p: Phase, s: number, feed = 0) => add(p, x, y, z, 0, s, 0, feed)
  const move = (p: Phase, X: number, Y: number, Z = z, v = 300) => add(p, X, Y, Z, Math.min(v, Z === z ? v : 25))
  const extrude = (p: Phase, X: number, Y: number, v: number) =>
    add(p, X, Y, z, Math.min(v, 18 / area), 0, area * Math.hypot(X - x, Y - y))
  function travel(X: number, Y: number, Z: number) {
    const long = Math.hypot(X - x, Y - y) > 4
    if (long) dwell('retract', 0.024, -0.72)
    const lift = long ? Math.max(z, Z + 0.4) : Z
    if (lift > z) move('travel', x, y, lift)
    move('travel', X, Y)
    move('travel', x, y, Z)
    if (long) dwell('recover', 0.024, 0.72)
  }
  function purge(from: number) {
    // A short old-material plug followed by alternating full/low flow pulses.
    const volume = layer === 0 ? 100 : slot === 1 ? 270 : slot === 3 ? 135 : 190
    waste += volume
    changes.set(n, from)
    const initial = Math.min(57, volume)
    add('purge', x, y, z, 0, initial / 15, initial)
    for (let i = 0; i < 4; i++) {
      const vol = (volume - initial) / 4
      add('purge', x, y, z, 0, (vol * 0.08) / 2, vol * 0.08)
      add('purge', x, y, z, 0, (vol * 0.92) / 15, vol * 0.92)
    }
    dwell('purge', 0.55)
    for (let i = 0; i < 4; i++) {
      move('shake', wasteX + 10, y, z, 300)
      move('shake', wasteX, y, z, 50)
    }
  }
  function change(next: number) {
    const previous = slot
    move('travel', x, y, z + 3)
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
    const X = towerXY[0] - 13,
      Y = towerXY[1] - 10
    const a = Y + (band * 20) / bands,
      b = Y + ((band + 1) * 20) / bands - 0.42
    travel(X, a, layer * height)
    const line = (u: number, v: number) => extrude('tower', u, v, layer === 1 ? 35 : 85)
    line(X + 26, a)
    line(X + 26, b)
    line(X, b)
    line(X, a)
    const pitch = layer === 1 ? 0.42 : prime ? 0.84 : 3.8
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
  move('brush', -96, 134)
  move('brush', x, y, 0.6)
  for (let i = 0; i < 6; i++) move('brush', i % 2 ? -96 : -74, 134 - i * 0.3, 0.6, 92)
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 5; i++) {
      move('level', x, y, 3)
      move('level', (j % 2 ? 2 - i : i - 2) * 54, (j - 2) * 54)
      move('level', x, y, 0.01, 6)
      dwell('level', 0.12)
    }
  move('level', x, y, 4)
  move('prime', -108, -124)
  move('prime', x, y, height)
  extrude('prime', -7, -124, 48)
  extrude('prime', -7, -123.55, 38)
  extrude('prime', -108, -123.55, 48)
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
  const first = n
  for (const paths of layers) {
    layer++
    levels.push(n)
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
  move('park', 136, 0)
  move('cut', 139, 0, z, 10)
  dwell('cut', 0.1)
  move('cut', 136, 0, z, 10)
  dwell('unload', 2.4, -36)
  move('park', wasteX, 0)
  move('park', x, y, Math.min(255, z + 50))
  move('park', x, 104)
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
    data[i + C.end] = Math.min(data[i + C.peak], data[i + N + C.peak], 10 / Math.sqrt(diff))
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
    if (
      phase === 'cut' ||
      phase === 'load' ||
      phase === 'unload' ||
      phase === 'cool' ||
      phase === 'park' ||
      phase === 'level' ||
      phase === 'brush' ||
      phase === 'shake' ||
      phase === 'purge' ||
      phase === 'tower' ||
      phase === 'prime'
    ) {
      if (!prev || prev.phase !== phase || prev.layer !== l || prev.slot !== data[i + C.slot])
        marks.push({
          phase,
          time: t,
          end: t,
          layer: l,
          slot: data[i + C.slot],
          from: changes.get(i) ?? data[i + C.slot],
        })
    }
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
    if (marks.at(-1)?.phase === phase) marks.at(-1)!.end = t
  }
  const cleanAt = marks.find((m) => m.phase === 'brush')!.time
  const unloadAt = marks.filter((m) => m.phase === 'unload').at(-1)!.end
  return {
    data: data.slice(0, n),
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
  const nozzle = 22 + 198 * Math.min(1, time / 36) ** 0.85 * Math.exp(-Math.max(0, 40 - remaining) / 52) - dip
  const bed = 22 + 38 * Math.min(1, time / 45) * Math.exp(-Math.max(0, 40 - remaining) / 136)
  const detached =
    ((phase === 'travel' || phase === 'park') && names[data[j + C.phase]] === 'unload') ||
    (phase === 'park' && time >= job.unloadAt) ||
    phase === 'cool' ||
    phase === 'heat' ||
    phase === 'home'
  const lengths = [at(C.a), at(C.b), at(C.c), at(C.d)]
  return {
    time,
    x,
    y,
    z,
    phase,
    slot,
    detached,
    layer,
    speed,
    flow,
    ratio,
    nozzle,
    bed,
    lengths,
    index: i,
    beads: data[j + C.beads],
    active: data[i + C.beads] > data[j + C.beads],
    cut: phase === 'cut' ? clamp((x - 136) / 3) : 0,
    wipe: phase === 'shake' ? clamp((x - wasteX) / 10) : 0,
    fan: phase === 'purge' || phase === 'shake' ? 1 : layer > 1 && remaining > 40 ? 0.8 : 0,
  }
}
export type Frame = ReturnType<typeof sample>
