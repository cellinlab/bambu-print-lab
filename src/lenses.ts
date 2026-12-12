import type { V } from './machine/kit'
import { wasteX, type Frame, type Job } from './sim/motion'
import type { Profile } from './sim/profiles'
export const views = {
  all: '整机视角',
  printer: '打印机',
  follow: '自动跟拍',
  bed: '热床俯视',
  model: '模型特写',
  paths: '仅看打印件',
  tip: '喷嘴跟随',
  section: '挤出剖面',
  cut: '切料机构',
  tray: '废料落点',
  waste: '甩料器',
  scraper: '甩料传动',
  witness: '实拍机位',
  switcher: '双喷嘴切换',
  bank: '热端交换架',
  rack: '九头挂架',
  swap: '换头特写',
  cabinet: '开门观察',
  loader: '选料机构',
  tower: '擦料塔',
  ams: 'AMS lite',
  rear: '背面视角',
}
export type View = keyof typeof views
export type Fixed = Exclude<View, 'follow'>
export function distancesFor(
  lens: Fixed,
  cfg: Profile,
  modelSize: V,
  station: [number, number],
  exploded: number,
  f?: Frame,
  job?: Job
) {
  const { id: machine, h3 } = cfg
  const open = cfg.a && machine !== 'a1'
  const bedHeight = cfg.bedY - (cfg.a ? 0 : f?.z ?? 112)
  const Z = cfg.bedY + (cfg.a ? f?.z ?? (machine === 'a1mini' ? 89 : machine === 'a2l' ? 158 : 112) : 0),
    Y = cfg.a ? f?.y ?? 0 : 0
  const d = Math.max(...modelSize)
  const presets: Record<Fixed, [V, V, number, number]> = {
    all: [
      [178 + 76 * exploded, 234 + exploded * 77, 0],
      [-0.125, 0.296, 1],
      752 + 204 * exploded,
      991 + 370 * exploded,
    ],
    rear: [[145, 228, 0], [0.22, 0.35, -1], 710, 1050],
    printer: [[0, 217, 0], [-0.36, 0.39, 1], 720, 690],
    model: [[0, bedHeight + modelSize[2] * 0.42, Y], [-0.48, 0.45, 1], d * 1.52, d * 1.7],
    paths: [[0, bedHeight + modelSize[2] * 0.45, Y], [-0.5, 0.72, 1], d * 1.46, d * 1.66],
    tip: [[f?.x ?? 0, Z - 1, cfg.a ? 0 : -(f?.y ?? 0)], [-0.12, 0.135, 1], 19, 31],
    section: [[f?.x ?? 0, Z + 39, 0], [0.04, 0.09, 1], 100, 68],
    cut: [[164, Z + 81, 0], [0.32, 0.17, 1], 85, 100],
    tray: [[-227, Z * 0.48, 0], [-0.26, 0.245, 1], Z * 1.45 + 30, 160],
    waste: [[wasteX - 6, Z - 3, 0], [-1, 0.13, 0.36], 23, 43],
    scraper: [[wasteX - 9, Z - 3, -14], [-0.17, 1, 0.25], 66, 64],
    witness: [[46, 422.9, 110], [-284, 202.7, -242], 334.75, (334.75 * 852) / 480],
    switcher: [[machine === 'x2d' ? 33 : cfg.toggler[0], Z + 22, -cfg.toggler[1]], [-0.21, -0.13, 1], 107, 134],
    bank: [[177, Z - 3, 0], [-1, 0.18, 0.36], 176, 267],
    rack: [[0, 439, 137], [-0.79, 0.48, -1], 238, 449],
    swap: [[f?.x ?? 0, 433, 183], [(f?.x ?? 0) < 0 ? 0.62 : -0.62, -0.16, 1], 146, 168],
    cabinet: [[0, 309, 0], [-0.05, 0.08, 1], 600, 664],
    loader: [[0, 908, 0], [0.015, 1, 0.22], 212, 460],
    tower: [
      [
        station[0],
        bedHeight + Math.min(f?.z ?? Infinity, (f?.layer ?? 0) * (job?.height ?? 0.2)) * 0.74,
        Y - station[1],
      ],
      [-0.14, 0.15, 1],
      Math.max(40, (Z - bedHeight) * 1.4),
      60,
    ],
    bed: [[0, 76, Y], [0, 1, 0.002], 362, 362],
    ams: [[425, 168, -22], [0.04, 0.32, 1], 480, 482],
  }
  if (h3) {
    presets.all = [[0, 489 + 121 * exploded, 0], [-0.36, 0.18, 1], 1220 + 641 * exploded, 910 + 610 * exploded]
    presets.model = [[0, bedHeight + modelSize[2] * 0.47, 0], [-0.27, 0.34, 1], d * 1.42, d * 1.6]
    presets.rear = [[0, 497, 0], [-0.28, 0.26, -1], 1150, 895]
    presets.printer = [[0, 344, 0], [-0.34, 0.18, 1], 685, 790]
    presets.bed = [[0, bedHeight, 0], [0, 1, 0.003], 418, 418]
    presets.ams =
      f?.phase === 'load' ? [[0, 735, 23], [0.49, 0.34, 1], 692, 724] : [[0, 922, 0], [0.18, 0.86, 1], 645, 739]
  }
  if (cfg.p3) {
    presets.all = [[0, 451 + exploded * 93, 0], [-0.4, 0.19, 1], 1115 + exploded * 960, 845 + exploded * 624]
    presets.rear = [[0, 442, 0], [-0.28, 0.26, -1], 1124, 825]
    presets.printer = [[0, 312, 0], [-0.34, 0.18, 1], 641, 679]
    presets.bed = [[0, bedHeight, 0], [0, 1, 0.003], 340, 340]
    presets.rack = [[0, 394, 137], [-0.79, 0.48, -1], 205, 380]
    presets.witness = [[-37, 432, 43], [-304, 213, -20], 224, 398]
    presets.swap[0][1] -= 45
    presets.cabinet = [[0, 280, 0], [-0.05, 0.08, 1], 562, 614]
    presets.ams = [[0, 781, -5], [0.25, 1.55, 1], 630, 620]
  }
  if (open) {
    const small = machine === 'a1mini',
      x = small ? 355 : 451,
      w = cfg.waste[0]
    presets.all = [
      [x * 0.46, small ? 194 : 271, 0],
      [-0.12, 0.34, 1],
      (small ? 592 : 849) + exploded * 287,
      (small ? 849 : 1075) + exploded * 432,
    ]
    presets.rear = [[x * 0.42, small ? 186 : 258, 0], [0.28, 0.32, -1], small ? 614 : 823, small ? 940 : 1155]
    presets.ams = [[x, 180, -25], [0.04, 0.32, 1], 480, 482]
    presets.bed = [[0, bedHeight, Y], [0, 1, 0.002], cfg.y * 1.36, cfg.x * 1.36]
    presets.printer = [[0, small ? 172 : 275, 0], [-0.38, 0.35, 1], small ? 532 : 847, small ? 484 : 744]
    presets.waste[0][0] = w - 6
    presets.scraper[0][0] = w - 9
    presets.cut[0][0] = cfg.cut[0] + 25
    presets.tray[0][0] = w - 51
  }
  if (cfg.core) {
    const top = cfg.cabinet,
      full = top + 226,
      second = machine === 'h2c'
    presets.all = [
      [second ? -187 : 0, full * 0.49 + exploded * 62, 0],
      [second ? -0.62 : -0.41, 0.32, 1],
      full * 1.3 + exploded * 569,
      (second ? 1280 : cfg.h2 ? 924 : 716) + exploded * 598,
    ]
    presets.printer = [[0, top * 0.49, 0], [-0.32, 0.24, 1], top * 1.38, top * 1.41]
    presets.rear = [[second ? -164 : 0, full * 0.48, 0], [-0.18, 0.27, -1], full * 1.35, second ? 1324 : 975]
    presets.cabinet = [[0, top * 0.5, 0], [-0.04, 0.12, 1], top * 1.12, top * 1.23]
    presets.ams = [[0, top + 163, -49], [217, 382, 601], 552, 668]
    if (second && (f?.slot ?? 0) >= 4) presets.ams[0] = [-465, 163, -35]
    presets.bed = [[0, bedHeight, 0], [0, 1, 0.003], cfg.y * 1.29, cfg.x * 1.29]
    presets.waste = [[cfg.waste[0], Z - 5, -cfg.waste[1]], [-0.32, 0.24, 1], 74, 100]
    presets.cut = [[cfg.h2 && f?.attached === 1 ? 157 : cfg.cut[0], Z + 29, -cfg.cut[1]], [0.33, 0.18, 1], 108, 144]
  }
  return presets[lens]
}
