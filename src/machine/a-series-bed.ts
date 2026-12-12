import * as T from 'three'
import { box, cyl, fastener, group, label, mat, part, tube } from './kit'
import { edge, plateMaterial, rail, rubber, shell, slab, steel, trim } from './chassis-detail'
import type { ALayout } from './a-series-layout'

function carriage(platform: T.Group, q: ALayout) {
  const span = q.mini ? 111 : 217
  const z = q.slide
  slab(platform, span, 55, 3, 4, 0.6, [0, -17, z], steel)
  for (const s of [-1, 1]) {
    const shoe = part(
      platform,
      'y-shoe-' + (s > 0 ? 'r' : 'l'),
      (s > 0 ? '右' : '左') + '侧滑块',
      '对应底座上的导向台，约束热床横向位移。',
      [s * q.rail, -21, z],
      [s * 36, -16, 2]
    )
    box(shoe, [q.mini ? 13 : 19, 8, 52], [0, 0, 0], rail, 1.35)
    for (const d of [-1, 1]) {
      box(shoe, [q.mini ? 14 : 20, 9, 5], [0, 0, d * 24], edge, 1.15)
      fastener(shoe, [0, -4, d * 17], 'y', 2.15, true)
    }
  }
  const framePart = part(
    platform,
    'bed-frame',
    '热床背架',
    '横向连接件、支撑梁和热床背面的供电线。',
    [0, -14, 0],
    [0, -12, 79]
  )
  for (const s of [-1, 1]) {
    const r = q.depth * 0.39
    box(framePart, [14, 3.1, r * 2], [s * span * 0.44, 0, 0], rail, 0.58)
    for (const d of [-1, 1]) {
      fastener(framePart, [s * span * 0.44, -1.6, r * d * 0.91], 'y', 2.25, true)
      box(framePart, [12, 2.4, 8], [s * span * 0.44, -1.3, r * d * 0.71], trim, 0.64)
    }
    box(framePart, [span * 0.88, 3, 8], [0, 0, s * 28], rail, 0.7)
  }
  const px = q.mini ? 29 : 46
  tube(
    framePart,
    [
      [px, 0, -q.depth / 2],
      [px, 0, -q.depth / 3],
      [0, 0, -30],
      [0, 0, 27],
      [-10, 0, 41],
    ],
    2.85,
    rubber
  )
  box(framePart, [21, 4, 14], [-14, -1, 42], 0x315d45, 1)
  box(framePart, [12, 4, 6], [-18, -1.5, 47], shell, 0.69)
}

function baseplate(heat: T.Group, q: ALayout) {
  const w = q.width + 4,
    d = q.depth + 4
  slab(heat, w, d, 10, 6, 1.3, [0, -7, 0], shell)
  slab(heat, w - 1, d - 1, 1.1, 5, 0.14, [0, -1.63, 0], rail)
  for (const s of [-1, 1]) {
    for (const n of [-1, 1]) {
      const x = s * (q.mini ? 48 : 94)
      const z = n * (q.mini ? 24 : 41)
      slab(heat, 9, 13, 0.3, 3, 0.1, [x, -1.1, z], edge)
      fastener(heat, [x, -1, z], 'y', 2.55, false, 12, true)
      fastener(heat, [s * (w / 2 - 11), -12, n * (d / 2 - 11)], 'y', 2.46, true)
      cyl(heat, 3.5, 0.26, [x, -1, n * 0.36 * d], steel)
      cyl(heat, 1.35, 0.28, [x, -1, n * 0.36 * d], edge, 'y', 6)
    }
    for (const k of [-2, -1, 0, 1, 2]) {
      box(heat, [17, 0.3, 3], [k * 0.18 * w, -1, s * (d / 2 - 6)], steel, 0.11)
      box(heat, [3, 0.3, 17], [s * (w / 2 - 6), -1, k * 0.18 * d], steel, 0.11)
    }
    box(heat, [31, 5, 6], [s * (w / 2 - 20), -2, -d / 2 - 2], q.mini ? trim : 0xdf9a28, 1)
    box(heat, [4, 5, 12], [s * (w / 2), -2, -d / 2 + 3], q.mini ? trim : 0xdf9a28, 1)
  }
  label(heat, '⚠  CAUTION   HOT SURFACE', [0, -0.88, -11], 56, 6, '#535558').rotation.x = -Math.PI / 2
  label(
    heat,
    q.mini ? '⚠  HOT SURFACE' : '⚠  HOT SURFACE   |   Build Volume  330 × 320 × 325 mm³',
    [-w * 0.28, -7, d / 2 + 0.14],
    w * 0.39,
    4.3,
    '#47484b'
  )
  const inlet = group(heat, [q.mini ? 29 : 46, -8, -d / 2 - 3])
  box(inlet, [16, 9, 12], [0, 0, 0], rubber, 1.1)
  for (const z of [-5, -8, -11]) cyl(inlet, 4.75, 2.4, [0, 0, z], edge, 'z')
  return inlet
}

function springPlate(heat: T.Group, q: ALayout) {
  const w = q.width + 3,
    d = q.depth + 3
  const plate = part(
    heat,
    'plate',
    '纹理 PEI 打印板',
    '可拆卸的弹簧钢板，有效成型区 ' + q.width + ' × ' + q.depth + ' mm。',
    [0, 0, 0],
    [0, 43, 0]
  )
  const paint = plateMaterial()
  const sheet = slab(plate, w, d, 0.88, 4, 0.12, [0, -0.44, 0], paint)
  const uv = sheet.geometry.attributes.uv,
    pos = sheet.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / w, 0.5 - pos.getZ(i) / d)
  if (!q.mini) {
    const context = (paint.map!.image as HTMLCanvasElement).getContext('2d')!
    context.fillStyle = 'rgba(236,233,215,0.17)'
    for (const [x, y, dx, dy] of [
      [691, 655, 72, 80],
      [772, 655, 73, 161],
      [691, 746, 72, 135],
      [772, 827, 73, 54],
    ])
      context.fillRect(x, y, dx, dy)
    paint.map!.needsUpdate = true
  }
  const tab = (width: number, x: number, back: boolean) => {
    const s = new T.Shape(),
      r = width / 2
    s.moveTo(-r, 0)
    s.lineTo(-r + 7, 8)
    s.lineTo(r - 7, 8)
    s.lineTo(r, 0)
    s.closePath()
    if (back) {
      const opening = new T.Path()
      opening.absarc(14, 2.1, 0.72, -Math.PI / 2, Math.PI / 2, false)
      opening.absarc(-14, 2.1, 0.72, Math.PI / 2, Math.PI * 1.5, false)
      opening.closePath()
      s.holes.push(opening)
    }
    const geometry = new T.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: false })
    geometry.rotateX(-Math.PI / 2)
    if (!back) geometry.rotateY(Math.PI)
    const uv = geometry.attributes.uv,
      p = geometry.attributes.position
    for (let j = 0; j < p.count; j++) uv.setXY(j, 0.5 + p.getX(j) / w, 0.48 - p.getZ(j) / d)
    const grip = new T.Mesh(geometry, paint)
    grip.position.set(x, -0.82, (d / 2 - 0.1) * (back ? -1 : 1))
    grip.castShadow = grip.receiveShadow = true
    plate.add(grip)
  }
  tab(45, 0, true)
  box(heat, [38, 2, 7], [0, -1.92, -d / 2 - 3], steel, 0.48)
  if (q.mini) tab(86, 0, false)
  else
    for (const s of [-1, 1]) {
      tab(113, 90 * s, false)
      label(plate, '▰ ▰', [s * 136, 0.06, d / 2 + 3], 18, 4.8, '#f5ecd9').rotation.x = -Math.PI / 2
    }
}

function brush(heat: T.Group, q: ALayout) {
  const back = q.depth / 2 + (q.mini ? 5 : 6)
  const mount = part(
    heat,
    'bed-wiper',
    '喷嘴擦拭胶条',
    '喷嘴在后缘左右往复时压下弹性胶条。',
    [q.brushX, 0, -back],
    [-39, 13, -28]
  )
  slab(mount, 36, 10, 7, 2, 0.68, [0, -4, 0], shell)
  box(mount, [33, 2, 7], [0, -1, 0], edge, 0.44)
  const ridges = Array.from({ length: 15 }, (_, i) => {
    const tip = group(mount, [(i - 7) * 2.1, 0, 0])
    for (const d of [-1, 0, 1]) box(tip, [1.84, 1.35, 1.91], [0, 0.64, d * 2.07], rubber, 0.47)
    return tip
  })
  return (x: number, y: number, z: number) => {
    const pressure = T.MathUtils.clamp(4.1 - Math.abs(y - back), 0, 1) * T.MathUtils.clamp(1 - z / 1.31, 0, 1)
    for (const tip of ridges)
      tip.scale.y = Math.max(
        0.22,
        1 - pressure * T.MathUtils.clamp(2.4 - Math.abs(x - q.brushX - tip.position.x), 0, 1)
      )
  }
}

export function createBed(root: T.Group, q: ALayout) {
  const bed = group(root, [0, q.bedY, 0])
  const platform = part(
    bed,
    'bed',
    '热床滑架',
    '沿 Y 轴往复运动，打印板、加热体和模型随滑架一起移动。',
    [0, 0, 0],
    [0, 38, 129]
  )
  carriage(platform, q)
  const heat = part(
    platform,
    'heater',
    '磁性加热体',
    '加热体、装配紧固件和磁性吸附面。后缘有定位件和擦嘴区。',
    [0, 0, 0],
    [0, 31, 0]
  )
  const inlet = baseplate(heat, q)
  springPlate(heat, q)
  const moveBrush = brush(heat, q)
  return { bed, inlet, moveBrush }
}
