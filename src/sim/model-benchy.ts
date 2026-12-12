// An analytic tugboat study based on the dimensional chart at
// https://www.3dbenchy.com/dimensions/ . No mesh or artwork is loaded.
// Bow points towards -X. The hull loft and sections are an interpretation.
import { compose, intersect, mono, offset, oval, rect, shape, subtract, union } from './slice-geometry'
import type { Region, Section, XY } from './slice-geometry'

const slope = Math.tan((5.5 * Math.PI) / 180)
const chord = (r: number, dz: number) => Math.sqrt(Math.max(0, r * r - dz * dz))

function hull(z: number): Region {
  // A 40° entry at the keel transitions to a nearly vertical bow.
  const t = Math.min(z / 26.5, 1)
  const bow = -13 - 16.75 * (1 - (1 - t) ** 1.86)
  const stern = 26 + 3.75 * (1 - Math.max(1 - z / 10.5, 0) ** 1.32)
  const w = 9.7 + 5.69 * (1 - Math.max(1 - z / 17, 0) ** 2)
  const rear = 8.3 + 2.5 * Math.min(1, z / 10)
  const mid = -3.5 - 1.5 * t
  const port: XY[] = [[bow, 0]]
  function curve(xa: number, ya: number, xb: number, yb: number, xc: number, yc: number, n: number) {
    const [x0, y0] = port[port.length - 1]
    for (let i = 1; i <= n; i++) {
      const a = i / n,
        b = 1 - a
      port.push([
        b ** 3 * x0 + 3 * b * b * a * xa + 3 * b * a * a * xb + a ** 3 * xc,
        b ** 3 * y0 + 3 * b * b * a * ya + 3 * b * a * a * yb + a ** 3 * yc,
      ])
    }
  }
  curve(bow, 1.35, bow + (mid - bow) * 0.48, w, mid, w, 17)
  curve(4, w, 12, rear + 1.4, stern - 2, rear, 9)
  curve(stern - 0.65, rear - 0.12, stern, rear - 0.6, stern, rear - 2, 5)
  return shape(
    port.concat(
      port
        .slice(1)
        .reverse()
        .map(([x, y]): XY => [x, -y])
    )
  )
}

// Rightmost x of the gunwale at a horizontal slice. The sheer rises at the bow.
function edge(z: number) {
  if (z <= 10.7) return 40
  if (z <= 14.5) return 23 - 27.8 * Math.sqrt((z - 10.7) / 3.8)
  if (z <= 21.2) return -4.8 - (5.1 * (z - 14.5)) / 6.7
  return -9.9 - ((z - 21.2) * 20.1) / 6.25
}

const cargo = offset(rect(8.5, -5, 17.31, 5), 1, true)
const hold = rect(9.3, -4, 16.3, 4)
const roofOutline = offset(
  shape([
    [-12.5, -9.1],
    [8.9, -7.9],
    [8.9, 7.9],
    [-12.5, 9.1],
  ]),
  0.8,
  true
)

function vessel(z: number): [Region, Region] {
  if (z >= 27.5) return [[], []]
  const lines = hull(z)
  if (z <= 8.6) return [z > 6.5 ? subtract(lines, hold) : lines, []]
  const wall = subtract(lines, offset(lines, -1.85))
  const stop = edge(z)
  const lip = rect(edge(z + 1.6), -20, stop, 20)
  const rails = intersect(lip, subtract(offset(lines, 0.25), offset(lines, -2.2)))
  let side = intersect(wall, rect(-31, -20, stop, 20))
  if (z < 13.1) {
    const pipe = 27.2 + (z - 8.6) * 0.25
    side = union(side, subtract(oval(pipe, 0, 1.8), oval(pipe, 0, 0.87)))
  }
  // Port and starboard hawsepipes with a raised ring.
  const rim = chord(3.05, z - 20.5),
    hole = chord(2, z - 20.5)
  if (rim > 0) {
    side = union(side, intersect(offset(wall, 0.3), rect(-24.6 - rim, -18, -24.6 + rim, 18)))
    side = subtract(side, rect(-24.6 - hole, -18, -24.6 + hole, 18))
  }
  return [side, rails]
}

function cabin(z: number) {
  if (z <= 8.6 || z > 37.3) return []
  const front = -10.2 - (z - 8.6) * 0.07
  const back = 7.5 + (z - 8.6) * 0.027
  const shell = shape([
    [front, -9.2],
    [back, -8.1],
    [back, 8.1],
    [front, 9.2],
  ])
  const window = chord(4.5, z - 27.2),
    frame = chord(6, z - 27.2)
  const side = z <= 27.4 ? 4.5 : chord(4.5, z - 27.4)
  const arch = z <= 27.4 ? 6 : chord(6, z - 27.4)
  const bumper = intersect(offset(shell, 0.38), rect(-1.1 - arch, -12, -1.1 + arch, 12))
  const face = Math.abs(z - 27.1) < 6.3 ? rect(front - 0.35, -6.7, front + 1, 6.7) : []
  const bridge = union(shell, bumper, face, rect(back - 1, -frame, back + 0.3, frame))
  const openings = [
    offset(shell, -2.1),
    rect(-1.1 - side, -12, -1.1 + side, 12),
    rect(3, -window, 11, window),
    Math.abs(z - 27.1) < 4.75 ? rect(-14, -5.25, -6, 5.25) : [],
  ]
  return intersect(subtract(bridge, ...openings), rect(-20, -20, (36 - z) / slope, 20))
}

export function benchy(z: number, color: boolean): Section {
  const [body, rails] = vessel(z)
  const box = z > 8.6 && z <= 15.5 ? subtract(cargo, hold) : []
  const house = union(cabin(z), box)
  const roof = z > 35 && z < 40.5 ? intersect(roofOutline, rect((36 - z) / slope, -15, (39 - z) / slope, 15)) : []
  const funnel = z > 35.9 ? oval(4.8, 0, z > 45 ? 3.5 : 2.95) : []
  const stack = subtract(union(roof, funnel), z > 37 ? oval(4.8, 0, 1.5) : [])
  if (!color) return mono(union(body, rails, house, stack))
  return compose([2, rails], [z > 45 ? 0 : 3, stack], [1, house], [z >= 4.2 && z < 5.4 ? 1 : 0, body])
}
