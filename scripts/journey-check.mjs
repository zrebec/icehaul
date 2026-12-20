#!/usr/bin/env node
/** End a real run off the road and recover the same picture after a reload. */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer'

const url = new URL(process.env.ICEROADS_URL ?? 'http://localhost:5174/')
url.searchParams.set('tape', '0')
url.searchParams.set('seed', '42')
const saveFrames = process.argv.includes('--save-frames')
const key = 'zxkit:iceroads-logbook:default'
const browser = await puppeteer.launch({ headless: true })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.setViewport({ width: 1440, height: 1024, deviceScaleFactor: 1 })
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  const tap = async key => {
    await page.keyboard.press(key, { delay: 75 })
    await wait(90)
  }
  async function frame(name) {
    const data = await page.evaluate(() => document.getElementById('game').toDataURL('image/png'))
    if (saveFrames) {
      mkdirSync('.shots', { recursive: true })
      writeFileSync('.shots/' + name + '.png', Buffer.from(data.split(',')[1], 'base64'))
    }
    return data
  }
  await page.goto(url.href, { waitUntil: 'networkidle0' })
  await tap('Enter')
  await page.keyboard.down('Enter')
  await wait(3200)
  await page.keyboard.up('Enter')
  await page.keyboard.down('ArrowUp')
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(k => !!localStorage.getItem(k), { timeout: 15000 }, key)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.up('ArrowUp')
  const book = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).data, key)
  assert.deepEqual(book.cards, ['recovery'])
  assert.ok(book.totalM > 0 && book.totalM === book.longestM && book.deliveries === 0)
  await wait(200)
  const picture = await frame('wreck')
  await tap('Enter') // still in the guard, cannot dismiss
  await wait(1850)
  const results = new Set([picture])
  for (const name of ['result', 'result-stamps', 'result-details']) {
    results.add(await frame(name))
    await tap('ArrowRight')
  }
  assert.equal(results.size, 4)
  assert.ok(picture === await frame('result-full'), 'arrow did not reveal the original picture')
  await tap('Enter')
  const menu = await frame('after')
  assert.ok(menu !== picture)
  await page.reload({ waitUntil: 'networkidle0' })
  await tap('ArrowDown')
  await tap('Enter')
  await tap('ArrowRight')
  await tap('ArrowRight')
  await frame('owned')
  await tap('Enter')
  assert.ok(picture === await frame('owned-full'), 'album did not reopen the unlocked picture')
  assert.deepEqual(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).data, key), book)
  assert.deepEqual(errors, [])
  console.log('PASS: off-road crash, guard, report, reload and unmodified album entry')
} finally {
  await browser.close()
}
