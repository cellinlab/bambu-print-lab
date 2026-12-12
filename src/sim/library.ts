import { models, h3Models, seven, type PrintModel } from './models'
import { refill } from './refill'
import { demoModels } from './demos'
import { witness, p3Witness } from './witness'
import { profile, supportSlot, type Machine } from './profiles'

function route(model: PrintModel, from: number, to: number, description: string): PrintModel {
  const swap = (slot: number) => (slot === from ? to : slot)
  return {
    ...model,
    description,
    slots: model.slots.map(swap),
    slice(height, mono) {
      const layers = model.slice(height, mono)
      for (const row of layers) for (const path of row) path.slot = swap(path.slot)
      return layers
    },
  }
}
export function library(machine: Machine) {
  const m = profile(machine)
  const alternate = supportSlot(machine)
  const demos = demoModels.map((d) =>
    m.two && d.id.startsWith('support-') ? route(d, 1, alternate, d.description.replace('2 号料', '5 号料')) : d
  )
  const special =
    machine === 'a1mini'
      ? [refill]
      : m.p3
      ? [seven, p3Witness]
      : m.h3
      ? [...h3Models.slice(6), witness]
      : machine === 'h2c'
      ? [route(h3Models[7], 8, 7, '四个右侧热端与左侧四路耗材组合，观察换热端、左右切换和共嘴清料')]
      : []
  const first = m.p3
    ? 'seven'
    : m.h3
    ? 'spectrum'
    : machine === 'h2c'
    ? 'koi'
    : m.two
    ? 'support-interface'
    : machine === 'a1mini'
    ? 'cube'
    : machine === 'a1'
    ? 'benchy'
    : machine === 'a2l'
    ? 'sunset'
    : 'lighthouse'
  return [...special, ...models, ...demos].sort((a, b) => Number(b.id === first) - Number(a.id === first))
}
