import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initInput, resetInput, createSceneManager, pushScene, replaceScene, updateScenes, currentScene } from 'zx-kit'
import { createIntroScene } from '../intro.ts'
import { createLoadingScene } from '../loading.ts'

beforeEach(() => {
  vi.useFakeTimers()
  initInput()
  resetInput()
})
afterEach(() => {
  resetInput()
  vi.useRealTimers()
})

function boot(screenData = false) {
  const scenes = createSceneManager()
  const start = vi.fn()
  const showMenu = () => replaceScene(scenes, createIntroScene(start))
  pushScene(scenes, createLoadingScene(showMenu, screenData))
  return {
    scene: () => currentScene(scenes)?.name,
    start,
    frame: (ms: number) => {
      vi.advanceTimersByTime(ms)
      updateScenes(scenes, 16)
    },
    key: (key: string, repeat = false) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, repeat }))
      updateScenes(scenes, 16)
    },
  }
}

describe('cold boot', () => {
  it('waits for the first key and skips with a fresh press, without activating START', () => {
    const { frame, key, scene, start } = boot()
    frame(60_000)
    expect(scene()).toBe('loading')
    key('Enter')
    key('Enter', true)
    expect(scene()).toBe('loading')
    key('f')
    expect(scene()).toBe('intro')
    key('f', true)
    frame(16)
    expect(start).not.toHaveBeenCalled()
    key('Enter')
    expect(start).toHaveBeenCalledOnce()
  })

  it('requires a new press after holding gamepad A through the skip', () => {
    const button = { pressed: false }
    vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, axes: [], buttons: [button] }] })
    try {
      const { frame, scene, start } = boot()
      button.pressed = true
      frame(16)
      expect(scene()).toBe('loading')
      button.pressed = false
      frame(16)
      button.pressed = true
      frame(16)
      expect(scene()).toBe('intro')
      for (let i = 0; i < 30; i++) frame(16)
      expect(start).not.toHaveBeenCalled()
      button.pressed = false
      frame(16)
      button.pressed = true
      frame(16)
      expect(start).toHaveBeenCalledOnce()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('can enter at the screen block for a short border check and plays its full remainder', () => {
    const { frame, key, scene, start } = boot(true)
    key('x')
    frame(35_800)
    expect(scene()).toBe('loading')
    frame(300)
    expect(scene()).toBe('intro')
    expect(start).not.toHaveBeenCalled()
  })

  it('finishes in real time even when updates are clamped and audio is unavailable', () => {
    const { frame, key, scene, start } = boot()
    key('x')
    frame(52_585)
    expect(scene()).toBe('loading')
    frame(2)
    expect(scene()).toBe('loading') // hold the whole picture briefly
    frame(1000)
    expect(scene()).toBe('intro')
    expect(start).not.toHaveBeenCalled()
  })
})
