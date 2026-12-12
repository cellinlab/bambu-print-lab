import type { Phase } from './timeline'
import { filamentArea } from './flush'
import { stations, type Profile } from './profiles'

// Dual extruders keep their own material. Only replacing a stock in a
// shared melt path requires flushing; a Vortek tool retains its own plug.
type Actions = {
  move: (p: Phase, x: number, y: number, z?: number, v?: number) => void
  dwell: (p: Phase, s: number, e?: number) => void
  emit: (vol: number, from: number, cool?: number) => void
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
  const legacy = ['p1p', 'p1s', 'x1c', 'x1e'].includes(m.id)
  // Bambu Studio 0.4 mm change templates. Positions are in the slicer's
  // front-left frame; the motion table is centred and rates are mm/s.
  function pass(points: number[][], p: Phase) {
    for (const [x, y, f] of points) move(p, x - 128, y - 128, undefined, f / 60)
  }
  function wipe(final: boolean) {
    const [x, y] = m.waste
    if (m.id === 'p2s') {
      for (let i = 0; i < 3; i++) {
        move('jog', x - 3.3, y, undefined, 14.25)
        move('jog', x, y, undefined, 14.25)
      }
    }
    dwell('eject', 0.36)
    if (legacy && final) {
      pass(
        [
          [90, 265, 3000],
          [90, 255, 4000],
          [105, 255, 5000],
          [105, 265, 5000],
          [70, 265, 10000],
          [100, 265, 5000],
          [70, 265, 10000],
          [100, 265, 5000],
          [70, 265, 10000],
          [80, 265, 15000],
          [60, 265, 15000],
          [80, 265, 15000],
          [60, 265, 15000],
          [80, 265, 15000],
          [100, 265, 5000],
          [165, 265, 15000],
          [165, 256, 15000],
        ],
        'eject'
      )
      return
    }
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
      const final = !first && i === repeats - 1
      emit(volume / repeats, i ? slot : from, legacy && final ? 3 : 0)
      wipe(final)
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
    // BV115SyBsE5C #757–835. Only actuate a bank with the carriage
    // fully engaged. The empty carriage crosses with both banks neutral.
    move('travel', 185, leave, undefined, 245)
    a.latch(1, current)
    dwell('liftBank', 10 / 30)
    dwell('storeTip', 20 / 30)
    a.latch(0, -1)
    dwell('lowerBank', 9 / 30)
    move('slideTip', 165, leave, undefined, 155)
    move('slideTip', 165, pick, undefined, 345)
    a.orient(next)
    move('slideTip', 185, pick, undefined, 175)
    a.latch(1, -1)
    dwell('liftBank', 5 / 30)
    dwell('fetchTip', 5 / 30)
    hotend = next
    a.latch(0, next)
    dwell('lowerBank', 13 / 30)
    move('travel', 145, pick, undefined, 175)
  }
  // X2D: the camera sees two different carriage centres around one pad.
  // Approximate the observed short strokes, separately from the rear chute.
  function cleanDual(incoming: boolean) {
    const [left, right] = [38, 62]
    const sweep = (reps: number, speed: number) => {
      for (let i = 0; i < reps; i++) move('brush', i % 2 ? right : left, 137, undefined, speed)
    }
    move('travel', right, 137)
    if (incoming) {
      dwell('brush', 2.26)
      sweep(4, 40)
    }
    sweep(11, 61)
    dwell('brush', incoming ? 0.58 : 1.28)
    move('brush', 50, 137, undefined, 14)
    if (incoming) dwell('brush', 1.18)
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
    move('travel', x, y, z + 3)
    if (legacy) {
      move('travel', -58, y, undefined, 350)
      pass(
        [
          [70, 245, 21000],
          [70, 265, 3000],
          [90, 265, 3000],
          [90, 255, 4000],
          [100, 255, 5000],
          [120, 255, 15000],
          [20, 50, 21000],
          [20, -3, 21000],
        ],
        'travel'
      )
    }
    if (target !== head) {
      const [cx, cy] = m.toggler
      if (m.id === 'x2d') cleanDual(false)
      move('travel', cx + m.offset(head), cy)
      a.attach(target)
      a.orient(prev)
      // No carriage translation here. X follows the selected orifice.
      move('switch', cx + m.offset(target), cy, undefined, m.h2 ? 98 : 68)
      dwell('settle', m.h2 ? 2.2 : 0.35)
      if (m.id === 'x2d' && prev === next) cleanDual(true)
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
