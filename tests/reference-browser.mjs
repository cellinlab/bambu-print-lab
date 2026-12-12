// node tests/reference-browser.mjs /path/to/the/generated/comparison
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { shots } from '../scripts/reference-shots.mjs'

const dir = resolve(process.argv[2])
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const at = async (m, n) =>
    page.waitForFunction(
      ([m, n]) =>
        ['left', 'right'].every((key, k) => {
          const img = document.getElementById(key)
          return img.complete && img.naturalWidth && img.src.endsWith('/' + m + '/' + (k ? 'b' : 'a') + n + '.jpg')
        }),
      [m, n],
      { timeout: 5000 }
    )
  await page.goto(pathToFileURL(join(dir, 'index.html')).href)
  assert.equal(await page.locator('#models button').count(), shots.length)
  let total = 0
  for (const { machine, start, end, zero } of shots) {
    const root = join(dir, machine)
    const data = JSON.parse(await readFile(join(root, 'frames.json'), 'utf8'))
    assert.equal(data.frames.length, end - start + 1)
    const csv = (await readFile(join(root, 'timeline.csv'), 'utf8')).trimEnd().split('\n')
    assert.equal(csv.length, data.frames.length + 1)
    let pts = -Infinity,
      t = -Infinity
    for (const [index, row] of data.frames.entries()) {
      assert.equal(row.n, index + start)
      assert.ok(row.pts > pts && row.t >= t, machine + ' timestamp ' + row.n)
      assert.ok(Math.abs(row.sim - data.anchor - row.t) < 0.0001)
      assert.equal(csv[index + 1], Object.values(row).join(','))
      for (const k of ['a', 'b']) assert.ok((await stat(join(root, k + row.n + '.jpg'))).size > 1500)
      pts = row.pts
      t = row.t
      total++
    }
    await page.locator('[data-id="' + machine + '"]').click()
    await at(machine, start)
    assert.equal(await page.locator('#rate').inputValue(), '1')
    await page.locator('#zero').click()
    await at(machine, zero)
    await page.keyboard.press('ArrowRight')
    await at(machine, zero + 1)
    await page.keyboard.press('ArrowLeft')
    await at(machine, zero)
    await page.locator('#events button').last().click({ timeout: 2000 })
    await page.locator('#bar').evaluate((e) => {
      e.value = e.max
      e.dispatchEvent(new Event('input'))
    })
    await at(machine, end)
    assert.equal(await page.locator('#play').textContent(), '重播')
    await page.locator('#prev').click()
    await at(machine, end - 1)
    assert.equal(await page.locator('#play').textContent(), '播放')
  }
  await page.locator('[data-id=p3c]').click()
  await page.locator('#play').click()
  await page.waitForFunction(() => +document.getElementById('bar').value >= 14)
  await page.keyboard.press('Space')
  assert.equal(await page.locator('#play').textContent(), '播放')
  await page.getByRole('button', { name: '锁定打印头' }).click()
  await page.waitForFunction(() => document.getElementById('phase').textContent.includes('锁定打印头'))
  for (const width of [1440, 768, 390, 360]) {
    await page.setViewportSize({ width, height: width > 768 ? 900 : 800 })
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.images].every((e) => e.clientHeight > 100 && e.clientWidth > 220)
      ),
      'Layout ' + width
    )
    if (process.env.SHOTS)
      await page.screenshot({
        path: join(process.env.SHOTS, 'comparison-' + width + '.jpg'),
        quality: 94,
        fullPage: true,
      })
  }
  assert.deepEqual(errors, [])
  console.log(
    'Verified ' +
      total +
      ' frame pairs, ' +
      shots.length +
      ' sources, timeline data, navigation, playback and responsive layout.'
  )
} finally {
  await browser.close()
}
