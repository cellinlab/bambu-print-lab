import type { PrintModel, Path } from './models'
// A small striped tile with a parallel test stripe. Approximate reconstruction
// of the 6 → 2 footprint. The visible shell does not reveal the source STL.
export const witness: PrintModel = {
  id: 'handoff',
  name: '6 → 2 换头对照片',
  description: '机内固定视角 · 从最后一笔到恢复出丝',
  size: [29, 21, 4],
  slots: [5, 1],
  slice(h) {
    const n = Math.ceil(4 / h)
    return Array.from({ length: n }, (_, i) => {
      const row: Path[] = []
      const slot = i < Math.round(2.6 / h) ? 5 : 1
      row.push({
        slot,
        kind: 'wall',
        points: [
          [-14, -10],
          [14, -10],
          [14, 10],
          [-14, 10],
          [-14, -10],
        ],
      })
      for (let b = 0; b < 2; b++) {
        const path: Path = { slot, kind: 'skin', points: [] }
        for (let k = 0; k < 23; k++) {
          const y = -9.5 + b * 9.6 + k * 0.42
          path.points.push([k % 2 ? 13.56 : -13.56, y], [k % 2 ? -13.56 : 13.56, y])
        }
        row.push(path)
      }
      return row
    })
  },
}

export const witnessColors = [
  '#566d7a',
  '#37b6e8',
  '#f4ca23',
  '#e6e9e9',
  '#202632',
  '#da1c35',
  '#313848',
  '#222831',
  '#26a9da',
]
