import type { Phase } from './timeline'
import { filamentArea } from './flush'
import { stations, type Profile } from './profiles'

// Dual extruders keep their own material. Only replacing a stock in a
// shared melt path requires flushing; a Vortek tool retains its own plug.
type Actions = {
  move: (p: Phase, x: number, y: number, z?: number, v?: number) => void
  dwell: (p: Phase, s: number, e?: number) => void
  emit: (vol: number, from: number) => void
  orient: (next: number) => void
  attach: (head: number) => void
  latch: (height: number, hotend: number) => void
  flush?: number
}
export function enclosedDrive(m: Profile, start: number, second: number | undefined, a: Actions) {
  const { move, dwell, emit } = a
  let slot = start,
    head = m.head(start),
    hotend = m.id === 'h2c' ? (start < 4 ? start : second ?? 0) : -1
  const loaded = m.id === 'h2c' ? [4, hotend] : [0, 4]
  loaded[head] = slot
  if (second !== undefined) loaded[1 - head] = second
  a.attach(head)
  a.latch(0, hotend)
  function wipe() {
    const [x, y] = m.waste
    dwell('eject', 0.36)
    for (let i = 0; i < 2; i++) {
      move('eject', m.h2 ? x : x + 30, m.h2 ? y - 17 : y, undefined, 150)
      move('eject', x, y, undefined, 195)
    }
  }
  function prime(from: number, first = false) {
    move('travel', ...m.waste)
    const volume = first ? 45 * filamentArea : a.flush ?? (slot === 1 ? 270 : 160)
    const repeats = Math.ceil(volume / 150)
    for (let i = 0; i < repeats; i++) {
      emit(volume / repeats, i ? slot : from)
      wipe()
    }
  }
  function begin() {
    move('home', -m.x / 2 + 14, m.y / 2)
    move('home', 0, 0)
    move('home', 0, 0, 0.15)
    move('home', 0, 0, 7)
    if (second !== undefined) {
      a.orient(second)
      dwell('load', 2, 28)
      a.orient(slot)
    }
    dwell('load', 2, 28)
    prime(slot, true)
    const [x, y] = m.waste
    for (let i = 0; i < 4; i++)
      move('brush', m.h2 ? x : x + 30 * (i % 2), m.h2 ? y - 17 - 3 * (i % 2) : y, undefined, 125)
  }
  function replaceHotend(next: number) {
    const current = hotend
    const leave = stations[current],
      pick = stations[next]
    move('travel', 145, leave)
    a.latch(1, current)
    dwell('liftBank', 0.55)
    move('storeTip', 185, leave, undefined, 135)
    dwell('storeTip', 0.45)
    a.latch(1, -1)
    move('slideTip', 145, leave, undefined, 175)
    move('slideTip', 145, pick, undefined, 345)
    a.orient(next)
    move('fetchTip', 185, pick, undefined, 135)
    dwell('fetchTip', 0.5)
    hotend = next
    a.latch(1, next)
    move('fetchTip', 145, pick, undefined, 175)
    a.latch(0, next)
    dwell('lowerBank', 0.48)
  }
  function cutHere(h: number) {
    const cx = m.id === 'x2d' ? m.cut[0] + m.offset(h) : m.h2 && h === 1 ? 157 : m.cut[0]
    const side = Math.sign(cx)
    move('travel', cx - side * 3, m.cut[1])
    move('cut', cx, m.cut[1], undefined, 16)
    dwell('cut', 0.14)
    move('cut', cx - side * 3, m.cut[1], undefined, 16)
    dwell('unload', 1.9, -28)
  }
  function change(next: number, x: number, y: number, z: number) {
    const target = m.head(next)
    const prev = loaded[target]
    move('travel', x, y, z + 2.5)
    if (target !== head) {
      const [cx, cy] = m.toggler
      move('travel', cx + m.offset(head), cy)
      a.attach(target)
      a.orient(prev)
      // No carriage translation here. X follows the selected orifice.
      move('switch', cx + m.offset(target), cy, undefined, 32)
      dwell('settle', 0.45)
      head = target
    }
    if (prev !== next) {
      cutHere(head)
      if (m.id === 'h2c' && head === 1) {
        replaceHotend(next)
        dwell('load', 2, 28)
      } else {
        a.orient(next)
        dwell('load', 2, 28)
        prime(prev)
      }
      loaded[target] = next
    }
    slot = next
    a.orient(slot)
  }
  return { begin, change }
}
