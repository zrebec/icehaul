#!/usr/bin/env node
/** Check the live 5 km depot handover on the Vite development server. */
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer'

const url = new URL('/scripts/qa/depot.html', process.env.ICEROADS_URL ?? 'http://localhost:5174/')
const browser = await puppeteer.launch({ headless: true })
try {
  const page = await browser.newPage()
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
    await wait(75)
  }
  async function frame(name) {
    const data = await page.evaluate(() => document.getElementById('game').toDataURL('image/png'))
    if (process.argv.includes('--save-frames')) {
      mkdirSync('.shots', { recursive: true })
      writeFileSync('.shots/' + name + '.png', Buffer.from(data.split(',')[1], 'base64'))
    }
    return data
  }
  await page.goto(url.href)
  const timer = AbortSignal.timeout(20000)
  await Promise.race([arrived, new Promise((_, reject) => timer.onabort = () => reject(Error('Depot not ready')))])
  await tap('Enter')
  const art = await frame('delivery')
  await wait(1300)
  const receipt = await frame('receipt')
  assert.ok(receipt !== art)
  await tap('ArrowRight')
  assert.ok(await frame('full') === art)
  await tap('ArrowLeft')
  assert.ok(await frame('bill') === receipt)
  await tap('Enter')
  const frames = new Set()
  for (const n of [3, 2, 1]) {
    frames.add(await frame('count-' + n))
    await wait(1020)
  }
  assert.equal(frames.size, 3)
  await wait(380)
  const road = await frame('continued')
  await wait(400)
  assert.ok(road !== await frame('moving'))
  assert.equal(await page.evaluate(() => localStorage.length), 0)
  assert.deepEqual(errors, [])
  console.log('PASS: receipt, picture, countdown, resumed road, no records written')
} finally {
  await browser.close()
}
