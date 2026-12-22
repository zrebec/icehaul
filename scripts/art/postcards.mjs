#!/usr/bin/env node
// Run from the project root. Each plate owns a fixed seed so that touching
// one image never changes any of the others. LAST BEND is the original side B.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { Paper } from './paper.mjs'

const directory = new URL('plates/', import.meta.url)
const names = readdirSync(directory).filter(n => n.endsWith('.mjs')).map(n => n.slice(0, -4))
const selected = process.argv.slice(2).filter(arg => !arg.startsWith('--'))
for (const name of selected.length ? selected : names) {
  if (!names.includes(name) || name === 'last-bend') throw new Error('No plate for ' + name)
  const { draw, seed } = await import(new URL(name + '.mjs', directory))
  if (!Number.isInteger(seed)) throw new Error('Missing drawing seed')
  const page = new Paper(seed)
  draw(page)
  const bytes = page.screen()
  const file = new URL('../../src/assets/postcards/' + name + '.scr', import.meta.url)
  if (process.argv.includes('--check')) {
    if (!bytes.equals(readFileSync(file))) throw new Error(name + ' needs rebuilding')
  } else writeFileSync(file, bytes)
}
