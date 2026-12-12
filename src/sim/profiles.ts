export const machines = [
  'a1',
  'a1mini',
  'a2l',
  'p1p',
  'p1s',
  'p2s',
  'p3c',
  'x1c',
  'x1e',
  'x2d',
  'h2s',
  'h2d',
  'h2c',
  'h3c',
] as const
export type Machine = (typeof machines)[number]
export type BoxPrinter = Exclude<Machine, 'a1' | 'a1mini' | 'a2l' | 'h3c' | 'p3c'>
type XY = [number, number]
export const isMachine = (id: string | null): id is Machine => machines.some((k) => k === id)
export function profile(id: Machine) {
  const small = id === 'a1mini',
    large = id === 'a2l',
    a = id.startsWith('a'),
    h2 = id.startsWith('h2'),
    h3 = id === 'h3c',
    p3 = id === 'p3c',
    swap = h3 || p3
  const two = id === 'h2d' || id === 'x2d' || id === 'h2c',
    modern = id === 'p2s' || id === 'x2d'
  const name = small ? 'A1 mini' : id === 'x1c' ? 'X1 Carbon' : id.toUpperCase()
  const bedY = p3 ? 340 : h3 ? 385 : large ? 95 : small ? 80 : a ? 76 : h2 ? 405 : modern ? 342 : 326
  const x = small ? 180 : large || h3 || id === 'h2c' ? 330 : id === 'h2s' ? 340 : h2 ? 350 : 256
  const y = x >= 330 ? 320 : x,
    z = p3 ? 260 : x >= 330 ? (id === 'h2s' ? 340 : 325) : x
  const tower: XY = small ? [-67, 67] : h3 ? [110, -110] : p3 ? [83, -84] : a ? [-84, 84] : h2 ? [105, 105] : [84, 84]
  const waste: XY = small ? [-103.5, 0] : large ? [-213, 0] : a ? [-176.2, 0] : h2 ? [20, 185] : [-58, 137]
  const cut: XY = small
    ? [90, 0]
    : large
    ? [182, 0]
    : a
    ? [139, 0]
    : id === 'x2d'
    ? [-20, 137]
    : h2
    ? [-157, -143]
    : [-128, -131]
  const toggler: XY = id === 'x2d' ? [55, 137] : [75, 180]
  const pitch = id === 'x2d' ? 20.5 : 25
  const phase = swap ? '换头' : id === 'h2c' ? '换热端' : two ? '切换喷嘴' : '换料'
  const channels = p3 ? 7 : h3 ? 9 : id === 'h2c' ? 8 : two ? 5 : 4
  const ams = a
    ? 'AMS lite'
    : p3
    ? 'AMS 3P'
    : h3
    ? 'AMS 3H'
    : id === 'h2c'
    ? 'AMS 2 Pro × 2'
    : two
    ? 'AMS 2 Pro + 外挂'
    : modern || h2
    ? 'AMS 2 Pro'
    : 'AMS'
  const cabinet = p3 ? 540 : h3 ? 587 : h2 ? 626 : modern ? 478 : id === 'x1c' || id === 'x1e' ? 457 : 458
  const offset = (nozzle: number) => (two ? (nozzle - 0.5) * pitch : 0)
  const head = (slot: number) => (swap ? slot : id === 'h2c' ? Number(slot < 4) : two ? Number(slot === 4) : 0)
  return {
    id,
    name,
    a,
    h2,
    h3,
    p3,
    swap,
    two,
    x,
    y,
    z,
    bedY,
    tower,
    waste,
    cut,
    toggler,
    pitch,
    phase,
    channels,
    ams,
    cabinet,
    head,
    offset,
    core: !a && !swap,
  }
}
export type Profile = ReturnType<typeof profile>
export const stations = [95, 70, 12.5, -12.5, -70, -95] as const
export const tpu = (machine: Machine, k: number) => machine === 'h3c' && k === 7
export const supportSlot = (id: Machine) => (profile(id).two ? 4 : 1)
