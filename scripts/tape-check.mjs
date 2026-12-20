#!/usr/bin/env node
/** Cold-boot acceptance against the original display RAM, in real time. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import puppeteer from 'puppeteer'

const base = new URL(process.env.ICEROADS_URL ?? 'http://localhost:5174/')
base.searchParams.delete('tape')
const expected = readFileSync(new URL('../src/assets/icehaul-loading.scr', import.meta.url))
const browser = await puppeteer.launch({ headless: true })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.setViewport({ width: 864, height: 672 })
  await page.goto(base.href, { waitUntil: 'networkidle0' })
  await page.waitForSelector('#tape-border')
  const borderColors = () => page.evaluate(() => {
    const border = document.querySelector('#tape-border')
    const data = border.getContext('2d').getImageData(0, 0, 1, border.height).data
    const colors = new Set()
    const scale = border.height / 256
    for (let i = 0; i < data.length; i += 4 * scale) colors.add(Array.from(data.slice(i, i + 3)).join(','))
    return [...colors].sort()
  })
  const borderRuns = () => page.evaluate(() => {
    const border = document.querySelector('#tape-border')
    const { width, height } = border
    const data = border.getContext('2d').getImageData(0, 0, width, height).data
    const scale = height / 256
    const runs = []
    let first = 0
    let split = 0
    for (let y = 0; y < 256; y++) {
      const row = y * scale * width * 4
      if (data[row] !== data[row + (width - 1) * 4]) split++
      if (y && data[row] !== data[row - scale * width * 4]) {
        if (first) runs.push(y - first)
        first = y
      }
    }
    return { runs, split }
  })
  const snapshot = () => page.evaluate(() => {
    const c = document.querySelector('#game')
    const scale = c.width / 256
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    const pixels = []
    for (let y = 0; y < 192; y++) for (let x = 0; x < 256; x++) {
      const i = (y * scale * c.width + x * scale) * 4
      pixels.push((data[i] << 16) | (data[i + 1] << 8) | data[i + 2])
    }
    return pixels
  })
  await page.keyboard.press('Enter')
  await wait(300)
  assert.deepEqual(await borderColors(), ['0,205,205', '205,0,0'])
  if (process.argv.includes('--save-frames')) await page.screenshot({path: 'clash-pilot.png'})
  const monitor = await page.evaluate(() => {
    const border = document.querySelector('#tape-border')
    const screen = document.querySelector('#game')
    const px = border.getContext('2d').getImageData(0, 0, 1, 2).data
    return {
      sameScale: border.height / 256 === screen.height / 192,
      line: Math.max(...px.slice(4, 7)),
      corners: getComputedStyle(screen).borderRadius,
    }
  })
  assert.ok(monitor.sameScale && monitor.line > 0 && monitor.line < 100, 'CRT lines should run through the border')
  assert.equal(monitor.corners, '0px', 'only round the corners of the outer monitor')
  const pilot = await borderRuns()
  assert.ok(pilot.runs.includes(9) && pilot.runs.includes(10), 'pilot width must follow 2168 T-states')
  assert.ok(pilot.split > 0, 'pilot edges must be visible within scanlines')
  await page.keyboard.press('Enter', { delay: 300 })
  await page.waitForSelector('#tape-border', { hidden: true })
  const menu = await snapshot()
  assert.ok(menu.includes(0xffff00), 'skipping must land on the menu')
  console.log('Pilot and skip OK')

  // Test shortcut must land exactly on block four, then skip the same way.
  const preview = new URL(base)
  preview.searchParams.set('tape', 'data')
  await page.goto(preview.href, { waitUntil: 'networkidle0' })
  await page.keyboard.press('x')
  await wait(1000)
  assert.deepEqual(await borderColors(), ['0,0,205', '205,205,0'])
  const firstRows = await snapshot()
  assert.deepEqual(new Set(firstRows), new Set([0, 0xcdcdcd]))
  assert.ok(firstRows.slice(64 * 256).every(c => c === 0))
  if (process.argv.includes('--save-frames')) await page.screenshot({path: 'clash-first-bytes.png'})
  await page.keyboard.press('x')
  await page.waitForSelector('#tape-border', { hidden: true })
  console.log('Direct SCREEN$ preview and skip OK')

  if (!process.argv.includes('--quick')) {
    await page.goto(base.href, { waitUntil: 'networkidle0' })
    const start = Date.now()
    const at = async ms => wait(Math.max(0, start + ms - Date.now()))
    await page.keyboard.press('x')
    await at(24000)
    assert.deepEqual(await borderColors(), ['0,0,205', '205,205,0'])
    const data = await borderRuns()
    assert.ok(data.runs.some(v => v === 3 || v === 4), 'data needs short pulses')
    assert.ok(data.runs.some(v => v === 7 || v === 8), 'data needs long pulses')
    assert.ok(data.split > 0, 'data must change mid-scanline')
    if (process.argv.includes('--save-frames')) await page.screenshot({path: 'clash-data.png'})
    const mono = await snapshot()
    assert.deepEqual(new Set(mono), new Set([0, 0xcdcdcd]))
    assert.ok(mono.slice(64 * 256).every(c => c === 0))
    await at(50500)
    const mixed = await snapshot()
    assert.ok(new Set(mixed.slice(0, 64 * 256)).size > 2)
    assert.deepEqual(new Set(mixed.slice(128 * 256)), new Set([0, 0xcdcdcd]))
    await at(52950)
    const pixels = await snapshot()
    for (let y = 0; y < 192; y++) for (let x = 0; x < 256; x++) {
      const offset = (y & 192) * 32 + (y & 7) * 256 + ((y >> 3) & 7) * 32 + (x >> 3)
      const attr = expected[6144 + (y >> 3) * 32 + (x >> 3)]
      const ink = expected[offset] & (128 >> (x & 7))
      const code = (ink ? attr : attr >> 3) & 7
      const value = attr & 64 ? 255 : 205
      const rgb = value * ((code & 2 ? 65536 : 0) + (code & 4 ? 256 : 0) + (code & 1))
      assert.equal(pixels[y * 256 + x], rgb, 'pixel ' + x + ',' + y)
    }
    await page.waitForSelector('#tape-border', { hidden: true, timeout: 3000 })
    console.log('Bitmap, attributes, all 49152 final pixels and automatic entry OK')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
