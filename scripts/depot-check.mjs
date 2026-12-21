#!/usr/bin/env node
/** Check the live 5 km depot handover on the Vite development server. */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer'
import { getCharRow } from 'zx-kit'

const url = new URL('/scripts/qa/depot.html', process.env.ICEROADS_URL ?? 'http://localhost:5174/')
const browser = await puppeteer.launch({ headless: true })
try {
  const page = await browser.newPage()
  if (process.argv.includes('--slow')) {
    // At 12 fps the scene clock advances by at most 50 ms per frame.
    await page.evaluateOnNewDocument(() => {
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = callback => setTimeout(() => raf(callback), 80)
    })
  }
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const arrived = new Promise((resolve, reject) => {
    page.on('console', msg => {
      if (msg.text().startsWith('route ')) {
        console.log(msg.text())
        resolve()
      }
    })
    page.once('pageerror', reject)
  })
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  const tap = async key => {
    await page.keyboard.press(key, { delay: 75 })
    // Give the scene a chance to process the key on a slow machine.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  }
  async function frame(name) {
    const data = await page.evaluate(() => document.getElementById('game').toDataURL('image/png'))
    if (process.argv.includes('--save-frames')) {
      mkdirSync('.shots', { recursive: true })
      writeFileSync('.shots/' + name + '.png', Buffer.from(data.split(',')[1], 'base64'))
    }
    return data
  }
  // The receipt has a yellow title strip. Its upper left corner is
  // black on the clean picture. Reading one pixel keeps polling cheap.
  const receiptShown = visible => page.waitForFunction(visible => {
    const [r, g, b] = document.querySelector('#game').getContext('2d').getImageData(0, 0, 1, 1).data
    return (r === 255 && g === 255 && b === 0) === visible
  }, { timeout: 10000 }, visible)
  async function digit(n, visible = true) {
    const rows = Array.from({ length: 8 }, (_, y) => getCharRow(48 + n, y))
    await page.waitForFunction((rows, visible) => {
      const c = document.querySelector('#game')
      const scale = c.width / 256
      const step = 2 * scale
      const size = step * 8
      const px = c.getContext('2d').getImageData(120 * scale, 48 * scale, size, size).data
      // Black ink on yellow or green. Sample an undimmed line in each cell.
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const green = px[(y * size + x) * step * 4 + 1]
        if (green !== (rows[y] & (128 >> x) ? 0 : 255)) return !visible
      }
      return visible
    }, { timeout: 10000 }, rows, visible)
  }
  await page.goto(url.href)
  const timer = AbortSignal.timeout(20000)
  await Promise.race([arrived, new Promise((_, reject) => timer.onabort = () => reject(Error('Depot not ready')))])
  await tap('Enter')
  const art = await frame('delivery')
  await receiptShown(true)
  const receipt = await frame('receipt')
  assert.ok(receipt !== art)
  await tap('ArrowRight')
  await receiptShown(false)
  assert.ok(await frame('full') === art)
  await tap('ArrowLeft')
  await receiptShown(true)
  assert.ok(await frame('bill') === receipt)
  await tap('Enter')
  const frames = new Set()
  for (const n of [3, 2, 1]) {
    await digit(n)
    frames.add(await frame('count-' + n))
  }
  assert.equal(frames.size, 3)
  await digit(1, false)
  const road = await frame('continued')
  await wait(400)
  assert.ok(road !== await frame('moving'))
  assert.equal(await page.evaluate(() => localStorage.length), 0)
  assert.deepEqual(errors, [])
  console.log('PASS: receipt, picture, countdown, resumed road, no records written')
} finally {
  await browser.close()
}
