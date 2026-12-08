import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../packages/', import.meta.url))
const patterns = [
  /(['"`])(?:fill-x|fill-y|underline-left|underline-right|underline-center|border-draw)\1/,
  /\b(?:CategoryScroller|CategoryScrollerProps|CategoryScrollBinding|mountCategoryScroller)\b/,
  /\bpalm-ui-category-scroller\b/,
  /\b(?:TimeSlots|NativeTimeSlotsOptions|TimeSlotsProps|TimeSlotsBinding|mountTimeSlots)\b/,
  /\bpalm-ui-time-slots\b/,
  /(['"`])(?:bloom|volt|phenomenon|brutalist|alternative|shadow-grow|hard-shadow)\1/i,
  /\beffect\s*=\s*['"]pulse['"]/,
  /\bAlternativeSelect(?:ModeProps|Props|Option|Group)\b/,
  /\b(?:alternative-select|selectbox-alternative-)/,
]
const violations = []
function scan(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) { if (!['node_modules', 'dist', 'licenses'].includes(entry.name)) scan(path); continue }
    if (!entry.isFile() || !/\.(?:vue|ts|js|css)$/.test(entry.name)) continue
    const source = readFileSync(path, 'utf8')
    for (const pattern of patterns) {
      const match = pattern.exec(source)
      if (match) violations.push(path.slice(root.length) + ': ' + match[0])
    }
    if (entry.name === 'Spinner.vue' && /(['"`])youtube\1/.test(source)) violations.push(path.slice(root.length) + ': reference-derived spinner variant')
  }
}
scan(root)
assert.deepEqual(violations, [], 'Legacy public UI names found in Vue adapters')
console.log('Vue public UI naming contract verified')
