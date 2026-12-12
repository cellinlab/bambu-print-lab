import type { Frame } from '../sim/motion'
import type { H2 } from './h2-cabinet'

// One distance, measured from the rear coupler through the moving guide
// to the cutter. During load the PTFE must be full before the filament
// reaches the gear. Unload applies the same relationship backwards.
export const throatLength = 112 - 45
export function stockPosition(f: Frame, id: H2, right: boolean) {
  const upper = id === 'h2s' || right
  const length = upper ? 853 : 900
  const live = id === 'h2s' || right === (id === 'h2c' ? f.slot < 4 : f.slot === 4)
  const transfer = live && (f.phase === 'load' || f.phase === 'unload')
  const slot = transfer ? f.slot : (f.loadedByHead[+right] ?? (live && !f.detached ? f.slot : -1))
  const progress = transfer ? (f.phase === 'load' ? f.ratio : 1 - f.ratio) : slot >= 0 ? 1 : 0
  const reach = (length + throatLength) * progress
  return { slot, live, fill: Math.min(1, reach / length), throat: Math.max(0, reach - length) }
}
