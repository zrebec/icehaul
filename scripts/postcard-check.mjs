#!/usr/bin/env node
/** Walk the read-only album and compare every canvas pixel to native display RAM. */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import puppeteer from 'puppeteer'

const dir = new URL('../src/assets/postcards/', import.meta.url)
const files = readdirSync(dir).filter(name => name.endsWith('.scr'))
const url = new URL(process.env.ICEROADS_URL ?? 'http://localhost:5174/')
const browser = await puppeteer.launch({ headless: true })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  url.searchParams.set('postcard', '5')
  await page.goto(url.href, { waitUntil: 'networkidle0' })
  const seen = new Set()
  for (let n = 0; n < files.length; n++) {
    const title = await page.title()
    const file = title.split(' · ')[0].toLowerCase().replaceAll(' ', '-') + '.scr'
    const aliases = { 'lost-control.scr': 'recovery.scr', 'out-of-fuel.scr': 'empty.scr', 'missed-delivery.scr': 'closed.scr' }
    const name = aliases[file] ?? file
    const bytes = readFileSync(new URL(name, dir))
    const error = await page.evaluate(ram => {
      const canvas = document.querySelector('#game')
      const data = canvas.getContext('2d').getImageData(0, 0, 256, 192).data
      for (let y = 0; y < 192; y++) for (let x = 0; x < 256; x++) {
        const a = ram[6144 + (y >> 3) * 32 + (x >> 3)]
        const b = ram[(y >> 6) * 2048 + (y & 7) * 256 + ((y >> 3) & 7) * 32 + (x >> 3)]
        const ink = (b & (128 >> (x & 7))) ? a & 7 : (a >> 3) & 7
        const high = a & 64 ? 255 : 205
        const at = (y * 256 + x) * 4
        const expected = [ink & 2 ? high : 0, ink & 4 ? high : 0, ink & 1 ? high : 0, 255]
        if (expected.some((value, i) => value !== data[at + i])) return { x, y, expected }
      }
      return null
    }, Array.from(bytes))
    assert.equal(error, null, name + ' ' + JSON.stringify(error))
    seen.add(name)
    await page.keyboard.press('ArrowRight')
  }
  assert.deepEqual(seen, new Set(files))
  assert.equal(new URL(page.url()).searchParams.get('postcard'), '5')
  assert.equal(await page.evaluate(() => localStorage.length), 0)
  assert.deepEqual(errors, [])
  console.log(`PASS: ${seen.size} native cards, ${seen.size * 49152} exact pixels, no profile writes`)
} finally {
  await browser.close()
}
