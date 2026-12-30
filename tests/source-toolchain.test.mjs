import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

test('the private source workspace declares the Node range supported by its Vite toolchain', () => {
  const workspace = require('../package.json')
  for (const name of ['vite', '@vitejs/plugin-vue']) {
    assert.equal(workspace.engines.node, require(name + '/package.json').engines.node, name)
  }
})
