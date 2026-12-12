// Distances mm, volumes mm³ and commanded volumetric rates mm³/s.
export const filamentArea = Math.PI * 0.875 ** 2
export const scraperX = (loaded: number) => -14.7 + 19 * loaded
// The moving blade is 0.6 mm thick. A typical 8 mm coil's centre
// reaches the left lip (-16.25) after 8.2 mm of carriage travel.
export const releaseX = 8.2
export const ejectionTime = 2 * Math.sqrt(10 / 8500) - Math.sqrt((2 * (10 - releaseX)) / 8500)
export const rackContact = (x: number, purgeX: number) => Math.min(1, Math.max(0, 1 - (x - purgeX) / 9.5))

// See Bambu Studio GCode.cpp and the 20251031 A1 0.4 mm change template.
// Do not count a middle wipe as an additional material change.
export function flushPlan(volume: number) {
  const n = Math.max(1, Math.min(4, Math.round(volume / 135)))
  const v = volume / n
  return Array.from({ length: n }, (_, i) => {
    const fixed = i === 0 ? Math.min(23.7 * filamentArea, v) : 0
    const pulse: { volume: number; rate: number }[] = []
    const fast = (v: number) => pulse.push({ volume: v, rate: 21 })
    const slow = (v: number) => pulse.push({ volume: v, rate: (50 / 60) * filamentArea })
    if (fixed) fast(fixed)
    if (i === 0 && v > fixed)
      for (let k = 0; k < 4; k++) {
        slow((v - fixed) * 0.02)
        fast((v - fixed) * 0.23)
      }
    if (i > 0)
      for (let k = 0; k < 5; k++) {
        fast(v * 0.18)
        slow(v * 0.02)
      }
    const last = i === n - 1

    return { pulse, last, pull: i < 3, cycles: last ? 4 : v > 45 * filamentArea ? 3 : 0 }
  })
}

// Illustrative displacement front shared by the cutaway and the strand.
// The old plug leaves first, followed by the transition to the new polymer.
export function mixFraction(volume: number, total: number) {
  const start = Math.min(11, total * 0.1),
    end = Math.min(70, total * 0.88)
  const t = total <= 0 ? 0 : Math.max(0, Math.min(1, (volume - start) / (end - start)))
  return t * t * (3 - 2 * t)
}
