import { benchy } from './model-benchy'
import { bridge, koi, penguin, spectrum, vase, xyz } from './model-library'
import type { Section } from './slice-geometry'
import { layerCount, sampleZ, sliceSections, type Path } from './slice-paths'

export type { Path }
export { importSTL } from './slice-stl'

export type PrintModel = {
  id: string
  name: string
  description: string
  size: [number, number, number]
  slots: number[]
  center?: [number, number]
  slice: (layerHeight: number, mono?: number) => Path[][]
}

function analytic(model: Omit<PrintModel, 'slice'>, section: (z: number) => Section, spans: number[] = []): PrintModel {
  return {
    ...model,
    slice(h) {
      const height = model.size[2]
      const layers = Array.from({ length: layerCount(height, h) }, (_, i) => section(sampleZ(i, h, height)))
      // Bridge test bars need their first unsupported lines to run between the piers.
      const bridges = new Set(spans.map((z) => Math.floor(z / h + 0.5)))
      return sliceSections(layers, h, bridges)
    },
  }
}

export const models: PrintModel[] = [
  analytic(
    {
      id: 'benchy',
      name: '多色 Benchy',
      description: '船体、舷边、驾驶舱与烟囱分色打印',
      size: [60, 31, 48],
      slots: [0, 1, 2, 3],
    },
    (z) => benchy(z, true)
  ),
  analytic(
    {
      id: 'benchy-mono',
      name: '单色 Benchy',
      description: '观察船艏悬垂、拱门与舷窗成型',
      size: [60, 31, 48],
      slots: [0],
    },
    (z) => benchy(z, false)
  ),
  analytic(
    {
      id: 'cube',
      name: 'XYZ 校准方块',
      description: '三面凹刻字母与直角转向测试',
      size: [20, 20, 20],
      slots: [0],
    },
    xyz
  ),
  analytic(
    {
      id: 'vase',
      name: '螺旋花瓶',
      description: '十二道扭转棱线，双壁薄壳与实底',
      size: [41.2, 41.2, 60],
      slots: [2],
    },
    vase
  ),
  analytic(
    {
      id: 'penguin',
      name: '围巾企鹅',
      description: '同层多色拼接与细小五官测试',
      size: [35, 28.7, 40],
      slots: [0, 1, 2, 3],
    },
    penguin
  ),
  analytic(
    {
      id: 'bridge',
      name: '桥接测试',
      description: '依次跨越 5、10、15 和 20 mm 间隙',
      size: [60, 10, 15],
      slots: [1],
    },
    bridge,
    [4.8, 7.8, 10.8, 13.8]
  ),
]

// The original six remain available on both printers. The extra built-ins
// address physical PrintTool positions, including the TPU bypass at index 7.
export const h3Models: PrintModel[] = [
  ...models,
  analytic(
    {
      id: 'spectrum',
      name: '九色刻度环',
      description: '九枚独立色样，带凸字、穿孔和四级凸纹。8 号 TPU 单独成型。',
      size: [98, 98, 2.6],
      slots: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    },
    (z) => spectrum(z)
  ),
  analytic(
    {
      id: 'koi',
      name: '八色锦鲤浮雕',
      description: '双色水纹、锦鲤和荷花分层起伏，同层换头，跳过 8 号 TPU。',
      size: [80, 80, 3.6],
      slots: [0, 1, 2, 3, 4, 5, 6, 8],
    },
    koi
  ),
]

export const seven = analytic(
  {
    id: 'seven',
    name: '七色刻度环',
    description: '七枚独立刻度片，观察选配七头同时备料、按需预热与整头交换',
    size: [98, 98, 2.6],
    slots: [0, 1, 2, 3, 4, 5, 6],
  },
  (z) => spectrum(z, 7)
)
