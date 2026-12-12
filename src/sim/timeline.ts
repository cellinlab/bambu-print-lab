import type { Machine } from './profiles'
import type { HeatWindow, dualInventory } from './heaters'
import { filamentArea } from './flush'

export type { Machine } from './profiles'
export type PrintSettings = {
  machine?: Machine
  id?: string
  preload?: boolean
  smooth?: boolean
  tower?: boolean
  skipSparse?: boolean
  flush?: number
}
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
export const dockX = (slot: number, count = 9) => (slot - (count - 1) / 2) * 38

export const phases = {
  switch: '左右喷嘴切换',
  settle: '堵嘴片复位',
  liftBank: '热端架升起',
  storeTip: '归还热端',
  slideTip: '空座换位',
  fetchTip: '装入热端',
  lowerBank: '热端架落下',
  jog: '拨动清料挡板',
  eject: '清料落槽',
  support: '支撑主体',
  interface: '支撑接触面',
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
  brush: '机械擦嘴',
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
export const names = Object.keys(phases) as Phase[]
export const phaseCode = (p: Phase) => names.indexOf(p)
export const width = 0.42

export const wasteX = -176.2
export const h3TowerXY = [110, -110] as const
// Path lengths to the parked PrintTools. Loading rates are estimates, not firmware.
export const firstLoadMM = [1203.86, 1190.12, 1209.74, 1207.64, 1281.8, 1264.26, 1209.74, 706.38, 1203.86]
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
  hotend: 26,
  role: 27,
} as const
export const N = 28
export type TowerUse = 'foundation' | 'sparse' | 'prime' | 'photo'
export type Mark = {
  towerUse?: TowerUse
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
  station: XY
  supportMass: number
  interfaceMass: number
  refill?: { slot: number; endLength: number }
  loading?: Mark[]
  heating: HeatWindow[][]
  inventory?: ReturnType<typeof dualInventory>
  observations: Partial<Record<Phase, Mark[]>>
}
export type Position = { x: number; y: number; z: number }
export type XY = [number, number]
