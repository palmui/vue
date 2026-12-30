import { expect } from './coverage-fixture.mjs'

export async function activate(control, method, cancel = false) {
  const clicks = await control.evaluateHandle((button, cancel) => {
    const log = []
    const root = button.ownerDocument
    if (cancel) root.addEventListener('click', event => event.preventDefault(), { capture: true, once: true })
    root.addEventListener('click', event => {
      log.push({ trusted: event.isTrusted, canceled: event.defaultPrevented, target: event.composedPath().includes(button) })
    }, { once: true })
    return log
  }, cancel)
  try {
    if (method === 'pointer') await control.click()
    else await control.press(method)
    expect(await clicks.jsonValue()).toEqual([{ trusted: true, canceled: cancel, target: true }])
  } finally {
    await clicks.dispose()
  }
}
