import * as T from 'three'
import type { Frame } from '../sim/motion'
import { group } from './kit'
import { joinPlastics } from './h3-ams-parts'
import { dimensions, coat, black, ink, carbon, gray, pearl, wire, yellow, type CoreId } from './core-series-layout'
import { cabinet } from './core-series-cabinet'
import { platform } from './core-series-drive'
import { printTool } from './core-series-tool'

export function createCoreSeries(root: T.Group, id: CoreId) {
  const spec = dimensions(id)
  const machine = group(root)
  const frame = cabinet(machine, spec),
    bed = platform(machine, spec),
    tool = printTool(machine, spec)
  joinPlastics(machine, new Set([coat, black, ink, carbon, gray, pearl, wire, yellow]))
  return {
    bedY: spec.bedY,
    update(f: Frame, colors: string[], exploded: number, lens: string) {
      frame(f, exploded, lens)
      bed(f, lens)
      tool(f, colors, lens)
    },
  }
}
