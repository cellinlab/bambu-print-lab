import * as T from 'three'
import { box, cyl, group, mat, tube } from './kit'
import { C, type Frame, type Job } from '../sim/motion'

// Sectional teaching view in toolhead coordinates. The channel and melt front
// are an illustration. They are not a reconstruction of a manufacturer's die.
export function createSection(scene: T.Scene) {
  const cut = group(scene)
  cut.visible = false
  const dark = mat(0x30363d, 0.36, 0.37)
  const steel = mat(0xb6bfcb, 0.76, 0.27)
  const brass = mat(0xbc8745, 0.65, 0.29)
  const body = mat(0xe1e6eb, 0.19, 0.41)
  const heat = new T.MeshStandardMaterial({ color: 0xc39b68, metalness: 0.68, roughness: 0.41, emissive: 0xea4011 })
  const section = (profile: number[][], paint: T.Material) => {
    const points = profile.map(([radius, y]) => new T.Vector2(radius, y))
    const wall = new T.Mesh(new T.LatheGeometry([...points, points[0]], 44, Math.PI / 2, Math.PI), paint)
    cut.add(wall)
    const shape = new T.Shape(profile.map(([r, y]) => new T.Vector2(r, y)))
    const geo = new T.ShapeGeometry(shape)
    for (const dir of [-1, 1]) {
      const face = new T.Mesh(geo, paint)
      face.scale.x = dir
      cut.add(face)
    }
  }
  section(
    [
      [0.2, 0],
      [0.36, 0],
      [3.75, 3.1],
      [3.75, 5],
      [1, 5],
      [1, 2.2],
      [0.2, 0.8],
    ],
    steel
  )
  section(
    [
      [1, 5],
      [5, 5],
      [5, 18.5],
      [1, 18.5],
    ],
    heat
  )
  section(
    [
      [1, 18.5],
      [2.2, 18.5],
      [2.2, 21],
      [3, 22],
      [3, 39],
      [1, 39],
    ],
    steel
  )
  for (let i = 0; i < 9; i++) {
    const y = 22 + i * 1.93
    section(
      [
        [3, y],
        [8.8, y],
        [9, y + 0.18],
        [9, y + 0.63],
        [8.8, y + 0.78],
        [3, y + 0.78],
      ],
      steel
    )
  }
  section(
    [
      [1, 39],
      [3, 39],
      [3, 47.8],
      [1, 47.8],
    ],
    brass
  )
  section(
    [
      [1, 50],
      [3, 50],
      [3, 56],
      [1, 56],
    ],
    dark
  )
  section(
    [
      [1, 72],
      [3, 72],
      [3, 82],
      [1, 82],
    ],
    dark
  )
  for (const sign of [-1, 1]) {
    box(cut, [4, 12, 5], [sign * 7, 12, -1], dark, 1)
    tube(
      cut,
      [
        [sign * 7, 17, -2],
        [sign * 10, 20, -4],
        [sign * 11, 36, -9],
        [sign * 7, 53, -8],
      ],
      0.71,
      sign === 1 ? '#e3e5e6' : '#282c31'
    )
    box(cut, [3, 31, 7], [sign * 17, 64, -5], body, 0.8)
    box(cut, [13.6, 4, 9], [sign * 10, 76, -4], body, 0.9)
    box(cut, [13.6, 4, 9], [sign * 10, 52, -4], body, 0.9)
    for (const y of [52, 76]) {
      cyl(cut, 1.5, 0.5, [sign * 15, y, 0.6], steel, 'z', 24)
      cyl(cut, 0.66, 0.1, [sign * 15, y, 0.9], dark, 'z', 6)
    }
  }
  box(cut, [35, 28, 2], [0, 64, -6], dark, 2)
  const wheels = [-1, 1].map((sign) => {
    const r = sign === 1 ? 5.1 : 6.3
    const wheel = group(cut, [sign * (r + 1.2), 64, 0])
    cyl(wheel, r, 5, [0, 0, 0], steel, 'z', 48)
    cyl(wheel, r * 0.72, 5.5, [0, 0, 0], dark, 'z', 48)
    cyl(wheel, 1.8, 6, [0, 0, 0], steel, 'z')
    cyl(wheel, 0.82, 6.1, [0, 0, 0], dark, 'z', 6)
    for (let k = 0; k < 22; k++) {
      const angle = (k * Math.PI) / 11
      box(wheel, [0.89, 0.86, 4.5], [r * Math.sin(angle), r * Math.cos(angle), 0], steel, 0.15).rotation.z = -angle
      if (k % 11 === 0) cyl(wheel, 0.57, 6, [0, r * 0.51 * Math.cos(angle), 0], 0xffbd23, 'z', 12)
    }
    return wheel
  })
  const blade = group(cut, [11, 48.8, 0])
  box(blade, [16, 1.1, 4], [0, 0, 0], steel, 0.21)
  box(blade, [4, 3, 5], [7, 0, 0], dark, 0.6)
  const incoming = new T.MeshStandardMaterial({ roughness: 0.45 })
  const solid = cyl(cut, 0.875, 1, [0, 0, 0], incoming)
  const markers = Array.from({ length: 7 }, () => cyl(cut, 0.89, 0.26, [0, 0, 0], dark))
  const core = new T.MeshStandardMaterial({ roughness: 0.46 })
  cyl(cut, 0.875, 29, [0, 33.5, 0], core)
  const liquid = new T.MeshStandardMaterial({ roughness: 0.24 })
  const melt = new T.Mesh(
    new T.LatheGeometry(
      [
        [0.19, 0],
        [0.19, 0.85],
        [0.94, 2.24],
        [0.94, 18],
        [0.875, 19],
      ].map((p) => new T.Vector2(...p)),
      32
    ),
    liquid
  )
  cut.add(melt)
  const last = new T.Color()
  function update(frame: Frame | undefined, job: Job | undefined, colors: string[]) {
    cut.position.set(frame?.x ?? 0, 76 + (frame?.z ?? 112), 0)
    const slot = frame?.slot ?? 0
    const length = frame?.lengths.reduce((a, b) => a + b, 0) ?? 0
    wheels[0].rotation.z = -length / 6.3
    wheels[1].rotation.z = length / 5.1
    blade.position.x = 11 - 4.8 * (frame?.cut ?? 0)
    const gap =
      frame?.phase === 'unload' ? frame.ratio : frame?.phase === 'load' ? 1 - frame.ratio : frame?.detached ? 1 : 0
    const bottom = 48 + gap * 36
    solid.scale.y = 84 - bottom
    solid.position.y = (bottom + 84) / 2
    incoming.color.set(colors[slot])
    liquid.roughness = 0.35
    markers.forEach((marker, k) => {
      marker.position.y = 84 - 6 * k - (length % 6)
      marker.visible = marker.position.y > bottom + 0.3
    })
    heat.emissiveIntensity = T.MathUtils.smoothstep(frame?.nozzle ?? 22, 110, 245) * 0.35
    core.color.copy(incoming.color)
    liquid.color.copy(incoming.color)
    if (job && frame && (frame.phase === 'load' || frame.phase === 'purge')) {
      const mark = job.marks.find((m) => m.phase === 'purge' && m.end >= frame.time)
      if (mark) {
        last.set(colors[mark.from])
        const index = frame.index
        const data = job.data
        // The first 57 mm³ of flushing pushes the plug from the previous color.
        const disp = frame.phase === 'load' ? 0 : Math.max(0, frame.time - mark.time)
        const flowing = frame.phase === 'purge' && data[index + C.vol] > 0
        const fraction = T.MathUtils.clamp(disp / (mark.end - mark.time), 0, 1)
        core.color.copy(last).lerp(incoming.color, T.MathUtils.smoothstep(fraction, 0, 0.32))
        liquid.color.copy(last).lerp(incoming.color, T.MathUtils.smoothstep(fraction, 0.1, 0.65))
        liquid.roughness = flowing ? 0.2 : 0.35
      }
    }
  }
  return { cut, update }
}
