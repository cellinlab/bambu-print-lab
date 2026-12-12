import { mat, type V } from './kit'
import type { Frame } from '../sim/motion'

export type CoreId = 'x1c' | 'x1e' | 'p1s' | 'p1p' | 'p2s' | 'x2d'
export const models: Record<CoreId, { size: V; logo: string; finish: string }> = {
  x1c: { size: [389, 389, 457], logo: 'X1·Carbon', finish: '#c6c7c9' },
  x1e: { size: [389, 389, 457], logo: 'X1E', finish: '#63666a' },
  p1s: { size: [389, 389, 458], logo: 'P1S', finish: '#383a3e' },
  p1p: { size: [386, 389, 458], logo: 'P1P', finish: '#323438' },
  p2s: { size: [392, 406, 478], logo: 'P2S', finish: '#b0b1b1' },
  x2d: { size: [392, 406, 478], logo: 'X2D', finish: '#55585c' },
}

export function dimensions(id: CoreId) {
  const second = id === 'p2s' || id === 'x2d',
    open = id === 'p1p',
    dual = id === 'x2d'
  const [width, depth, h] = models[id].size
  const widthRadius = width / 2,
    front = depth / 2
  const bedY = second ? 342 : 326
  return {
    id,
    second,
    open,
    dual,
    displayKeys: id === 'p1s' || open,
    lidar: id === 'x1c' || id === 'x1e',
    heated: id === 'x1e' || dual,
    finish: mat(models[id].finish, id === 'x1c' ? 0.45 : 0.19, 0.39),
    logo: models[id].logo,
    w: widthRadius,
    front,
    h,
    bedY,
    entry: [-80, second ? 452 : 431, second ? -192 : -186] as V,
    entryAux: [-132, 443, -192] as V,
  }
}
export type Layout = ReturnType<typeof dimensions>
export const sides = [-1, 1] as const
export const coat = mat(0x34373d, 0.18, 0.45),
  black = mat(0x1d2024, 0.1, 0.47),
  ink = mat(0x12151a, 0.04, 0.49),
  carbon = mat(0x373a3e, 0.21, 0.38),
  gray = mat(0x676c72, 0.18, 0.39),
  pearl = mat(0xe2e2df, 0.13, 0.38),
  steel = mat(0xbac2c9, 0.73, 0.27),
  alloy = mat(0x999fa6, 0.54, 0.33),
  brass = mat(0xc19a58, 0.6, 0.36),
  wire = mat(0x282b32),
  copper = mat(0xbd7537, 0.6, 0.4),
  yellow = mat(0xfac13f)

export const inspection = new Set(['bed', 'model', 'tip', 'tower', 'waste', 'cut', 'switcher'])
export const nozzleGap = 20.5
export function activeSide(dual: boolean, f: Pick<Frame, 'attached' | 'phase' | 'switchRatio'>) {
  if (!dual) return 0
  const target = f.attached === 1 ? 1 : 0
  const t = f.phase === 'switch' ? f.switchRatio : 1
  return target ? t : 1 - t
}

// On a seek, read both paths from the frame rather than retaining a previous
// colour in the renderer. The empty value (-1) must hide the filament.
export function coreSlot(f: Frame, l: Layout, head: number) {
  if (!l.dual) return f.slot
  return f.loadedByHead?.[head] ?? (f.attached === head ? f.slot : head ? 4 : 0)
}
