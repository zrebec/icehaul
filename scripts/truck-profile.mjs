#!/usr/bin/env node
// Run with node --expose-gc scripts/truck-profile.mjs. Build in memory, then
// evaluate a fresh copy each time. This excludes the bundler and TS transform.
import { build } from 'vite'
import { performance } from 'node:perf_hooks'

if (!global.gc) throw new Error('run with node --expose-gc')
const result = await build({
  configFile: false, logLevel: 'silent',
  build: {
    write: false, minify: false,
    lib: { entry: 'src/render/sprites/playerTruck.ts', formats: ['iife'], name: 'Truck' },
  },
})
const code = result[0].output.find(item => item.type === 'chunk').code
const load = new Function(code + '\nreturn Truck')
const measure = () => {
  const start = performance.now()
  const truck = load()
  const elapsed = performance.now() - start
  return { elapsed, cache: [
    truck.PLAYER_TRUCK_COLLISION_BITMAPS, truck.PLAYER_TRUCK_COLLISION_MASKS, truck.PLAYER_TRUCK_ROAD_MASKS,
  ] }
}

const cold = measure()
const bitmaps = cold.cache[0].flat()
const bytes = bitmaps.reduce((n, b) => n + b.data.byteLength, 0)
const rows = new Set(cold.cache.slice(1).flat(2).flatMap(mask => mask.rows))
for (let i = 0; i < 10; i++) measure()
global.gc()
const before = process.memoryUsage().heapUsed
const trials = Array.from({ length: 40 }, measure)
global.gc()
const perCache = (process.memoryUsage().heapUsed - before) / trials.length
const times = trials.map(t => t.elapsed).sort((a, b) => a - b)
console.log(`${bitmaps.length} unions, ${bytes} bitmap bytes, ${rows.size} distinct mask rows`)
console.log(`module first ${cold.elapsed.toFixed(2)} ms, warm median ${times[times.length / 2].toFixed(2)} ms`)
console.log(`retained cache heap ~${Math.round(perCache / 1024)} KiB (V8 estimate, buffers separate)`)
