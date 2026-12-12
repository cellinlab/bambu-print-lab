// Coordinates in the planner are bed-relative. (0,0) is the centre of the PEI sheet.
// The renderer inverts Y for the part, then moves the bed by +Y in world Z.
import type { Path } from './models'
import { flushPlan, rackContact, filamentArea } from './flush'
import { dualInventory, readDual, scheduleHeat, readHeat } from './heaters'
import { profile, tpu } from './profiles'
import { enclosedDrive } from './enclosed'
import {
  C,
  N,
  type Mark,
  type PrintSettings,
  type Job,
  type XY,
  type Phase,
  density,
  stockArea,
  width,
  phaseCode,
  names,
  dockX,
  firstLoadMM,
} from './timeline'
export * from './timeline'
const clamp = (x: number) => Math.max(0, Math.min(1, x))

function slotOrder(paths: Path[], slot: number) {
  return [...new Set(paths.map((p) => p.slot))].sort((a, b) => Number(b === slot) - Number(a === slot))
}
export function plan(layers: Path[][], height: number, mono?: number, settings: PrintSettings = {}): Job {
  if (!Number.isFinite(height) || height <= 0) throw Error('层高必须为正数')
  const machine = settings.machine ?? 'a1',
    m = profile(machine),
    swap = m.swap,
    smooth = !!settings.smooth
  if (!swap && settings.flush !== undefined && (!Number.isFinite(settings.flush) || settings.flush <= 0))
    throw Error('换料冲刷量必须为正数')
  const channels = m.channels,
    wasteX = m.waste[0],
    cutX = m.cut[0]
  const match = m.h3 && settings.id === 'handoff',
    station: XY = match ? [64, -62] : m.tower
  const mini = machine === 'a1mini',
    a2 = machine === 'a2l'
  let role = 0,
    supportMass = 0,
    interfaceMass = 0,
    hotend = -1
  const filament = (k: number) => (tpu(machine, k) ? stockArea(k) : filamentArea)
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
      ? !Number.isInteger(mono) || mono < 0 || mono >= channels
      : layers.some((row) => row.some((p) => !Number.isInteger(p.slot) || p.slot < 0 || p.slot >= channels))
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
    feed = volume / filament(slot)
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
    if (role && print) {
      const g = volume * (tpu(machine, slot) ? 0.0012 : 0.00124)
      if (role === 1) supportMass += g
      else interfaceMass += g
    }
    if (p === 'tower' || p === 'prime') auxVolume += volume
    if (p === 'prime') {
      primeVolume += volume
      primeMass += (swap ? density(slot) : 0.00124) * volume
    }
    if (p === 'tower') {
      towerVolume += volume
      towerMass += (swap ? density(slot) : 0.00124) * volume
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
    data[n + C.acc] =
      Z !== data[n - N + C.z] ? (swap ? 1000 : m.h2 ? 500 : 1100) : print ? (swap ? 12500 : 4400) : swap ? 9000 : 8500
    data[n + C.rack] = rack
    data[n + C.attached] = m.a ? slot : attached
    data[n + C.hotend] = hotend
    data[n + C.role] = role
    data[n + C.peak] = rate
    data[n + C.feed] = feed
    data[n + C.vol] = volume
    data[n + C.beads] = count
    for (let i = 0; i < channels; i++) data[n + C.a + i] = used[i]
    n += N
  }
  const dwell = (p: Phase, s: number, feed = 0) => add(p, x, y, z, 0, s, 0, feed)
  const move = (p: Phase, X: number, Y: number, Z = z, v = swap ? 550 : m.core ? (m.h2 ? 650 : 460) : 300) =>
    add(p, X, Y, Z, Math.min(v, Z === z ? v : swap ? 35 : m.h2 ? 30 : 25))
  const extrude = (p: Phase, X: number, Y: number, v: number) =>
    add(
      p,
      X,
      Y,
      z,
      Math.min(v, (tpu(machine, slot) ? 5 : role === 2 ? 11 : swap || m.core ? 24 : 18) / area),
      0,
      area * Math.hypot(X - x, Y - y)
    )
  function travel(X: number, Y: number, Z: number) {
    const long = Math.hypot(X - x, Y - y) > 4
    const pull = tpu(machine, slot) ? 0.34 : 0.8
    if (long) dwell('retract', pull / 30, -pull)
    // After priming, the H3 follows an inclined hop instead of coming
    // to rest four times. Bound the Z component of both speed and acceleration.
    if (
      swap &&
      long &&
      Z === z &&
      data[n - N + C.phase] === phaseCode('retract') &&
      data[n - 2 * N + C.phase] === phaseCode('tower')
    ) {
      const midX = (x + X) / 2,
        midY = (y + Y) / 2,
        apex = z + 0.4
      for (const [u, v, w] of [
        [midX, midY, apex],
        [X, Y, Z],
      ]) {
        const d = Math.hypot(u - x, v - y, w - z)
        add('travel', u, v, w, Math.min(550, (35 * d) / 0.4))
        data[n - N + C.acc] = Math.min(9000, (1000 * d) / 0.4)
      }
      dwell('recover', pull / 30, pull)
      return
    }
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
  const other =
    m.two && mono === undefined ? layers.flat().find((p) => m.head(p.slot) !== m.head(slot))?.slot : undefined
  const enclosed = m.core
    ? enclosedDrive(m, slot, other, {
        move,
        dwell,
        flush: settings.flush,
        emit(volume, from) {
          waste += volume
          changes.set(n, from)
          add('purge', x, y, z, 0, volume / 16, volume)
        },
        orient(next) {
          slot = next
        },
        attach(k) {
          attached = k
        },
        latch(h, k) {
          rack = h
          hotend = k
        },
      })
    : undefined
  // The rack and the XY gantry are independent. Approach during descent,
  // withdraw along Y before traversing X, leave during the ascent.
  function swapTool(next: number, initial = false) {
    const old = slot
    // Bambu Studio H3C tool-change template: M204 S9000, Z = max_layer_z + 3.
    if (!initial) move('travel', x, y, z + 3)
    rack = 1
    move(
      'lower',
      dockX(old, channels),
      -155,
      z,
      Math.min(950, Math.max(1, Math.hypot(x - dockX(old, channels), y + 155) / 0.2))
    )
    if (!initial) {
      move('dock', dockX(old, channels), -193, z, 203)
      dwell('dock', 0.52)
      attached = -1
      move('exchange', dockX(old, channels), -155, z, 368)
      dwell('exchange', 0.108)
      move('exchange', dockX(next, channels), -155, z, 860)
    }
    slot = next
    changes.set(n, old)
    move('pickup', dockX(next, channels), -193, z, 195)
    dwell('pickup', 0.749)
    attached = slot
    move('pickup', x, -155, z, 370)
    rack = 0
    if (initial) dwell('raise', 0.36)
    else {
      const tx = lastTower >= layer ? station[0] - (match ? 11 : 13) : 0
      const ty = lastTower >= layer ? station[1] - (match ? 6 : 10) : 0
      // The carriage waits clear of the latch as the rail starts rising.
      // It then travels towards the next station as the rail clears.
      rack = 0.84
      dwell('raise', 0.078)
      rack = 0.55
      move('raise', x, y, layer * height + 0.4)
      rack = 0
      move('raise', tx, ty, z, 950)
    }
  }
  function change(next: number) {
    swaps++
    if (enclosed) {
      enclosed.change(next, x, y, z)
      return
    }
    if (swap) {
      swapTool(next)
      return
    }
    const previous = slot
    move('travel', x, y, z + 3, 20)
    move('travel', cutX - 3, y)
    move('cut', cutX, y, z, 10)
    dwell('cut', 0.1)
    move('cut', cutX - 3, y, z, 10)
    dwell('unload', 2.25, -36)
    move('travel', wasteX, 0)
    slot = next
    dwell('load', 3.2, 36)
    purge(previous)
  }
  // Each color gets a separate band on the same layer. A sparse scaffold below
  // the final color change keeps later priming lines supported.
  function tower(band: number, bands: number, prime: boolean) {
    const half = match ? 11 : 13,
      depth = match ? 12 : 20
    const X = station[0] - half,
      Y = station[1] - depth / 2
    const a = Y + (band * depth) / bands,
      b = Y + ((band + 1) * depth) / bands - 0.42
    travel(X, a, layer * height)
    const line = (u: number, v: number) => extrude('tower', u, v, layer === 1 ? 35 : match ? 138 : 85)
    line(X + half * 2, a)
    line(X + half * 2, b)
    line(X, b)
    line(X, a)
    const pitch = layer === 1 ? 0.42 : prime ? (match ? 3.7 : swap || m.two ? 1.95 : 0.84) : 3.8
    const vertical = layer % 2 === 0
    let toggle = false
    for (let u = pitch; u < (vertical ? half * 2 : b - a) - 0.22; u += pitch) {
      if (vertical) {
        line(X + u, toggle ? b : a)
        line(X + u, toggle ? a : b)
      } else {
        line(toggle ? X + half * 2 : X, a + u)
        line(toggle ? X : X + half * 2, a + u)
      }
      toggle = !toggle
    }
  }
  dwell('heat', 0)
  dwell('heat', 36)
  if (enclosed) enclosed.begin()
  else if (swap) {
    move('home', -m.x / 2, m.y / 2)
    move('home', 0, 0)
    if (m.h3 && settings.preload) {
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
    move('home', -m.x / 2, -m.y / 2)
    move('home', 0, 0)
    move('home', 0, 0, 0.15)
    move('home', 0, 0, 10)
    move('home', wasteX, 0)
    dwell('load', 4.5, 36)
    purge(slot)
    if (machine !== 'a1') {
      const pad = mini ? -65 : -78,
        yPad = mini ? 95 : 166
      move('brush', 0, yPad)
      move('brush', 0, yPad, 0.1)
      for (let i = 0; i < 8; i++) move('brush', i % 2 ? 4 : -4, yPad, 0.1, 25)
      move('brush', 0, yPad, 4)
      move('brush', pad, yPad)
      move('brush', pad, yPad, 1.3)
      for (let i = 0; i < 6; i++) move('brush', pad + (i % 2 ? 12 : -12), yPad, z, 260)
      move('brush', pad, yPad, 6)
    } else {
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
  }
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 5; i++) {
      move('level', x, y, 3)
      move(
        'level',
        (j % 2 ? 2 - i : i - 2) * (mini ? 38 : m.y >= 320 ? 70 : 54),
        (j - 2) * (mini ? 38 : m.y >= 320 ? 70 : 54)
      )
      move('level', x, y, 0.01, 6)
      dwell('level', 0.12)
    }
  move('level', x, y, 4)
  move('prime', swap ? 85 : -20, -m.y / 2 + 0.5)
  move('prime', x, y, height)
  // Short front purge stripe and alternating feed-rate calibration bars.
  if (swap) {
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
      move('photo', m.a ? -m.x / 2 : 0, m.a ? 0 : m.y / 2 - 13)
      if (m.a) move('photo', wasteX, 0, z, 50)
      dwell('photo', 0.3)
      if (m.a) move('photo', -m.x / 2, 0)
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
        role = path.role === 'interface' ? 2 : path.role === 'support' ? 1 : 0
        const speed = layer === 1 ? 35 : path.kind === 'wall' ? 85 : path.kind === 'skin' ? 100 : 145
        for (const [u, v] of others as XY[]) extrude(path.kind, u, v, role === 2 ? Math.min(speed, 54) : speed)
        role = 0
      }
    }
  }
  move('park', x, y, z + 4)
  if (!m.a) {
    move('park', 0, m.y / 2 - 25)
    move('park', 0, m.y / 2 - 25, Math.min(z + 85, m.z - 10))
  } else {
    move('park', cutX - 3, 0)
    move('cut', cutX, 0, z, 10)
    dwell('cut', 0.1)
    move('cut', cutX - 3, 0, z, 10)
    dwell('unload', 2.4, -36)
    move('park', wasteX, 0)
    move('park', x, y, Math.min(255, z + 50))
    move('park', x, mini ? 75 : 104)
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
      (swap ? 9 : 10) / Math.sqrt(diff),
      swap && deltaZ ? 1 / deltaZ : Infinity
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
    if (data[i + C.role]) {
      const p: Phase = data[i + C.role] === 2 ? 'interface' : 'support'
      const list = (observations[p] ??= [])
      if (list.at(-1)?.layer !== l)
        list.push({ phase: p, time: before, end: t, layer: l, slot: data[i + C.slot], from: data[i + C.slot] })
    }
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
      const role = data[i + C.role]
      if (role) {
        const label = role === 2 ? 'interface' : 'support'
        const steps = (observations[label] ??= [])
        if (steps.at(-1)?.layer !== l)
          steps.push({ phase: label, layer: l, time: before, end: t, slot: data[i + C.slot], from: data[i + C.slot] })
      }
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
    station,
    supportMass,
    interfaceMass,
    primeVolume,
    towerVolume,
    primeMass,
    towerMass,
    loading: m.h3 && settings.preload ? marks.filter((m) => m.phase === 'load') : undefined,
    inventory: m.two ? dualInventory(marks, m.head) : undefined,
    heating: swap ? scheduleHeat(marks, t, channels) : [],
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
  const spec = profile(job.machine)
  const swap = spec.swap
  const lengths = job.used.map((_, k) => at(C.a + k))
  const preload: number[] = job.used.map(() => (job.loading ? 0 : 1))
  for (const m of job.loading ?? []) {
    const elapsed = time - m.time
    const mm = m.slot === 7 ? elapsed * 64 : elapsed < 2.1 ? (70 * elapsed) / 2.1 : 70 + (elapsed - 2.1) * 165
    preload[m.slot] = time >= m.end ? 1 : clamp(mm / firstLoadMM[m.slot])
  }
  let flush
  if (!swap && (phase === 'load' || phase === 'purge')) {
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
  const { temps, targets } = swap ? readHeat(job.heating, time) : { temps: [nozzle], targets: [220] }
  const attached = data[i + C.attached]
  if (swap) nozzle = temps[attached < 0 ? slot : attached]
  const r = clamp(at(C.rack))
  const cutX = spec.a
    ? spec.cut[0]
    : spec.h2 && attached === 1
    ? 157
    : spec.cut[0] + (spec.id === 'x2d' ? spec.offset(attached) : 0)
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
    detached: swap ? attached < 0 : detached,
    hotend: data[i + C.hotend],
    switchRatio: phase === 'switch' ? ratio : 1,
    ...readDual(job.inventory, time, nozzle),
    role:
      data[i + C.role] === 2
        ? ('interface' as const)
        : data[i + C.role] === 1
        ? ('support' as const)
        : ('part' as const),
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
    cut: phase === 'cut' ? clamp(1 - Math.abs(x - cutX) / 3) : 0,
    wipe: spec.a ? rackContact(x, spec.waste[0]) : 0,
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
