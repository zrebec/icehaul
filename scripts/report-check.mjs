#!/usr/bin/env node
/** Vite dev only. Compare clean PNG exports with the undimmed pixels on the live canvas. */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer'

const url = new URL('/scripts/qa/depot.html', process.env.ICEROADS_URL ?? 'http://localhost:5174/')
const browser = await puppeteer.launch({ headless: true })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  // Inspect the download before it leaves the page. CI and local runs
  // never write to the user's Downloads directory.
  await page.evaluateOnNewDocument(() => {
    window.photos = []
    HTMLAnchorElement.prototype.click = function () {
      window.photos.push({ name: this.download, png: this.href })
    }
  })
  async function tap(key) {
    await page.keyboard.press(key, { delay: 50 })
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  }
  async function open(stop, expected, green) {
    url.searchParams.set('stop', stop)
    const arrival = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('Driver did not finish in time')), 30000)
      function watch(message) {
        if (!message.text().startsWith('route ')) return
        clearTimeout(timeout)
        page.off('console', watch)
        resolve(message.text())
      }
      page.on('console', watch)
    })
    await page.goto(url.href)
    const route = await arrival
    console.log(route)
    assert.match(route, expected)
    await tap('Enter')
    // Top-left corner of the report is yellow at the depot or red on loss.
    await page.waitForFunction(g => {
      const px = document.querySelector('#game').getContext('2d').getImageData(0, 0, 1, 1).data
      return px[0] === 255 && px[1] === g && px[2] === 0
    }, {}, green)
    const capture = () => page.evaluate(() => document.querySelector('#game').toDataURL())
    const before = await capture()
    for (const key of ['f', 'Escape', 'Space', 'd']) await tap(key)
    assert.ok(before === await capture(), 'a driving key dismissed the result')
  }

  async function save(expected) {
    await tap('s')
    const photo = await page.evaluate(async () => {
      const shot = window.photos.shift()
      if (!shot) throw Error('S produced no PNG')
      const img = new Image()
      img.src = shot.png
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      const ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0)
      const pixels = ctx.getImageData(0, 0, c.width, c.height).data
      const source = document.querySelector('#game').getContext('2d').getImageData(0, 0, c.width, c.height).data
      const height = shot.name.endsWith('picture.png') ? 192 : 176
      for (let y = 0; y < 192; y++) for (let x = 0; x < 256; x++) {
        const pos = (y * 4 * c.width + x * 4) * 4
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
          const p = pos + (j * c.width + i) * 4
          if (pixels[p + 3] !== 255) throw Error('Transparent PNG pixel')
          for (let rgb = 0; rgb < 3; rgb++) {
            if (pixels[pos + rgb] !== pixels[p + rgb]) throw Error('Resampling or scanlines in PNG')
            if (y < height && pixels[p + rgb] !== source[pos + rgb]) throw Error('Changed report pixel')
          }
        }
      }
      return { ...shot, width: img.naturalWidth, height: img.naturalHeight }
    })
    assert.match(photo.name, expected)
    assert.match(photo.png, /^data:image\/png;base64,/)
    assert.deepEqual([photo.width, photo.height], [1024, 768])
    if (process.argv.includes('--save-frames')) {
      mkdirSync('.shots', { recursive: true })
      writeFileSync('.shots/' + photo.name, Buffer.from(photo.png.split(',')[1], 'base64'))
    }
    return photo.png
  }

  await open('10', /^route 534501 arrived 1000[01]m /, 255)
  const leg = await save(/^ice-haul-534501-10000m-receipt\.png$/)
  await tap('ArrowLeft')
  assert.ok(leg !== await save(/-total\.png$/))
  await tap('ArrowLeft')
  await save(/-picture\.png$/)
  await tap('ArrowLeft')
  assert.ok(leg === await save(/-receipt\.png$/))
  await open('crash', /^route 128560 crash /, 0)
  await save(/^ice-haul-128560-\d+m-result\.png$/)
  await tap('ArrowRight')
  await save(/-stamps\.png$/)
  await tap('ArrowRight')
  await save(/-details\.png$/)
  await tap('ArrowRight')
  await save(/-picture\.png$/)
  await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')])
  assert.equal(new URL(page.url()).searchParams.get('seed'), '128560')
  assert.equal(await page.evaluate(() => localStorage.length), 0)
  assert.deepEqual(errors, [])
  console.log('PASS: second depot, run totals, collision, held results, clean PNGs and no writes')
} finally {
  await browser.close()
}
