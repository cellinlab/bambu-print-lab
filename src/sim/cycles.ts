import { C, N, phaseCode, type Job } from './motion'
import { profile } from './profiles'
export type Cycle = {
  time: number
  end: number
  layer: number
  from: number
  to: number
  kind: string
  seat: number
  prime?: number
}
export function cycles(job: Job): Cycle[] {
  const m = profile(job.machine),
    d = job.data
  const main = [phaseCode('wall'), phaseCode('skin'), phaseCode('infill')]
  const start = [phaseCode('lower'), phaseCode('cut'), phaseCode('switch'), phaseCode('liftBank')]
  const list: Cycle[] = []
  let last = -1,
    seat = 0,
    prime: number | undefined
  for (let i = N; i < d.length; i += N) {
    const p = d[i + C.phase]
    if (main.includes(p)) {
      const next = d[i + C.slot],
        old = last < 0 ? -1 : d[last + C.slot]
      if (old !== -1 && next !== old) {
        const kind = job.refill
          ? '续料'
          : m.swap
          ? '换头'
          : m.head(old) !== m.head(next)
          ? '切换喷嘴'
          : m.id === 'h2c' && next < 4
          ? '换热端'
          : '换料'
        list.push({
          time: d[last],
          end: d[i - N],
          layer: d[i + C.layer],
          from: old,
          to: next,
          kind,
          prime,
          seat: seat || d[last],
        })
      }
      last = i
      seat = 0
      prime = undefined
    } else if (last !== -1) {
      if (!seat && start.includes(p)) seat = d[i - N]
      if (prime === undefined && p === phaseCode('tower')) prime = d[i - N]
    }
  }
  return list
}
