import { bankRatio } from './bank-motion'
import { rackContact } from './flush'
import { readDual, readHeat } from './heaters'
import { profile } from './profiles'
import { C, N, names, firstLoadMM, type Job, type TowerUse } from './timeline'

const clamp = (x: number) => Math.max(0, Math.min(1, x))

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
  let flush, towerUse: TowerUse | undefined
  if (phase === 'tower' || (!swap && (phase === 'load' || phase === 'purge'))) {
    let lo = 0,
      hi = job.marks.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (job.marks[mid].end <= time) lo = mid + 1
      else hi = mid
    }
    const mark = job.marks[lo + (phase === 'load' ? 1 : 0)]
    if (phase === 'tower') towerUse = mark?.towerUse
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
  const eased = r * r * (3 - 2 * r)
  const rack = spec.id === 'h2c' ? bankRatio(phase, data[i + C.hotend], ratio, eased) : eased
  return {
    time,
    x,
    y,
    z,
    phase,
    slot,
    tail: job.refill && {
      slot: job.refill.slot,
      remaining: Math.max(0, job.refill.endLength - lengths[job.refill.slot]),
    },
    flush,
    towerUse,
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
