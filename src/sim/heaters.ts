import type { Mark } from './motion'
export type HeatWindow = { start: number; end: number; temperature: number; final: boolean; warming: number }
// At a scheduled hand-off the next nozzle must be ready. Project a heating
// ramp backwards, intersect it with the cooling line from the previous use.
export function scheduleHeat(marks: Mark[], duration: number) {
  const channels = Array.from({ length: 9 }, () => [] as HeatWindow[])
  let current: HeatWindow | undefined
  const loading = marks.some((n) => n.phase === 'load')
  for (const m of marks) {
    if (m.phase === 'dock' && current) {
      current.end = m.end
      current.final = false
    }
    if (m.phase !== 'pickup') continue
    const temperature = m.slot === 7 ? 235 : 220
    // Avoid soaking a cold nozzle while the other channels are still loading.
    const start = current || loading ? m.time : (temperature - 22) / 7.5
    const last = channels[m.slot].at(-1)
    const warming =
      start - Math.min((temperature - 22) / 7.5, last ? ((start - last.end) * 0.8) / (7.5 + 0.8) : Infinity)
    current = { start, end: duration - 40, temperature, final: true, warming }
    channels[m.slot].push(current)
  }
  return channels
}
export function readHeat(segments: HeatWindow[][], time: number) {
  const targets: number[] = []
  const temps = segments.map((list, k) => {
    let left = 0,
      right = list.length
    while (left < right) {
      const mid = (left + right) >> 1
      if (list[mid].start <= time) left = mid + 1
      else right = mid
    }
    const previous = list[left - 1],
      next = list[left]
    const rest = previous
      ? Math.max(22, previous.temperature - Math.max(0, time - previous.end) * (previous.final ? 2 : 0.8))
      : 22
    const heat = next ? next.temperature - (next.start - time) * 7.5 : 22
    targets[k] = previous && time <= previous.end ? previous.temperature : next && heat >= rest ? next.temperature : 0
    return Math.max(rest, heat, 22)
  })
  return { temps, targets }
}
