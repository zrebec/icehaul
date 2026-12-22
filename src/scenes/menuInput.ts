import { consumeAnyKey, consumeFlag, resetInput, tickMovement } from 'zx-kit'

/**
 * ZX-KIT queues arrows, F and gamepad A. It only reports the held state of
 * Enter and Escape, so queue those two presses for the active panel as well.
 * No held state is used for actions. A short tap and a long hold both fire once.
 */
export function createMenuInput() {
  let enter = false
  let escape = false
  function keydown(event: KeyboardEvent): void {
    if (event.repeat) return
    if (event.key === 'Enter') enter = true
    if (event.key === 'Escape') escape = true
  }

  return {
    open(reset: boolean) {
      if (reset) {
        resetInput()
        // Reset clears the pad's edge history too. Sample once now, so the
        // button that left the tape or results needs releasing before START.
        tickMovement(0)
        consumeFlag()
        consumeAnyKey()
      }
      window.addEventListener('keydown', keydown)
    },
    read(dt: number) {
      const dir = tickMovement(dt)
      const pressed = { dir, enter, confirm: consumeFlag() || enter, back: escape, key: consumeAnyKey() }
      enter = escape = false
      return pressed
    },
    close() {
      window.removeEventListener('keydown', keydown)
      resetInput()
    },
  }
}
