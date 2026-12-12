import { MathUtils, type Mesh } from 'three'
import type { Frame } from '../sim/motion'

// Transport is separate from E. A colour enters the common tube only after
// the previous colour has retreated to its own branch. Fractions are an
// estimate from the model lengths, not a claim about motor pulse counts.
export const pathStops = {
  main: [0, 0.336, 0.457, 0.583, 0.949, 1],
  remote: [0, 0.445, 0.496, 0.536, 0.952, 1],
}

export function feedFraction(f: Frame | undefined, slot: number) {
  if (slot < 0) return 0
  if (!f) return 1
  if (slot === f.slot) {
    if (f.phase === 'load') return MathUtils.smoothstep(f.ratio, 0, 1)
    if (f.phase === 'unload') return 1 - MathUtils.smoothstep(f.ratio, 0, 1)
  }
  // A parked nozzle on X2D can remain primed even after the other is unloaded.
  return f.detached && !f.loadedByHead?.length ? 0 : 1
}

// A complete cross section must be drawn, even at the moving tip.
// THREE.TubeGeometry is ring-major. The flexible guides use an index
// ordered by side and need transposing once before using a draw range.
export function movingStock(mesh: Mesh, remote: boolean, leg: number, flexible = false, reverse = false) {
  mesh.userData.dynamic = true
  const geometry = mesh.geometry
  const index = geometry.getIndex()!
  const sections = flexible ? geometry.getAttribute('position').count / 9 - 1 : index.count / (10 * 6)
  const perSection = index.count / sections
  if (flexible) {
    const source = index.array.slice()
    for (let i = 0; i < sections; i++)
      for (let side = 0; side < 9; side++) {
        const start = 6 * (side * sections + i)
        index.array.set(source.subarray(start, start + 6), i * perSection + 6 * side)
      }
  }
  const stops = remote ? pathStops.remote : pathStops.main
  return (progress: number) => {
    const t = MathUtils.clamp((progress - stops[leg]) / (stops[leg + 1] - stops[leg]), 0, 1)
    const count = Math.round(t * sections) * perSection
    mesh.visible = count > 0
    geometry.setDrawRange(reverse ? index.count - count : 0, count)
  }
}
