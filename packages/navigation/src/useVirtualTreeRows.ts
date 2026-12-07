import { computed, nextTick, shallowRef, watch, type Ref } from 'vue'
import type { TreeRow as NavigationTreeRow } from '@palmui/navigation'
import type { TreeNode } from './tree-view.types.js'
type TreeRow = NavigationTreeRow<TreeNode>

const estimatedHeight = 56
const overscan = 4

function indexAt(offsets: readonly number[], offset: number) {
  let low = 0
  let high = Math.max(0, offsets.length - 2)
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (offsets[middle]! <= offset) low = middle
    else high = middle - 1
  }
  return low
}

export function useVirtualTreeRows(
  viewport: Readonly<Ref<HTMLElement | null>>,
  rows: Readonly<Ref<readonly TreeRow[]>>,
  height: Readonly<Ref<number | undefined>>,
  tabStop: Readonly<Ref<string | undefined>>,
  activeRow: Readonly<Ref<string | undefined>>,
) {
  const sizeById = shallowRef(new Map<string, number>())
  const scrollTop = shallowRef(0)
  const viewportHeight = shallowRef(0)
  const elements = new Map<string, HTMLElement>()
  let observer: ResizeObserver | undefined
  let viewportWidth: number | undefined
  let scrollRevision = 0

  const indices = computed(() => new Map(rows.value.map((row, index) => [row.node.id, index])))
  const offsets = computed(() => {
    const offsets = [0]
    let total = 0
    if (height.value) for (const row of rows.value) {
      total += sizeById.value.get(row.node.id) ?? estimatedHeight
      offsets.push(total)
    }
    return offsets
  })
  const totalHeight = computed(() => offsets.value.at(-1) ?? 0)
  const rendered = computed(() => {
    if (!height.value) return rows.value.map(row => ({ row, offset: 0 }))
    if (!rows.value.length) return []
    const first = Math.max(0, indexAt(offsets.value, scrollTop.value) - overscan)
    const last = Math.min(rows.value.length - 1, indexAt(offsets.value, scrollTop.value + (viewportHeight.value || height.value)) + overscan)
    const window = new Set<number>()
    for (let index = first; index <= last; index++) window.add(index)
    for (const key of [tabStop.value, activeRow.value]) {
      const index = key === undefined ? undefined : indices.value.get(key)
      if (index !== undefined) window.add(index)
    }
    return [...window].sort((a, b) => a - b).map(index => ({ row: rows.value[index]!, offset: offsets.value[index]! }))
  })

  function readViewport() {
    if (!height.value || !viewport.value) return
    scrollTop.value = viewport.value.scrollTop
    viewportHeight.value = viewport.value.clientHeight
  }

  watch(rows, current => {
    const previous = sizeById.value
    if (!previous.size) return
    const retained = new Map<string, number>()
    for (const { node } of current) {
      const size = previous.get(node.id)
      if (size !== undefined) retained.set(node.id, size)
    }
    if (retained.size !== previous.size) sizeById.value = retained
  })

  function reveal(key: string) {
    const host = viewport.value
    const index = indices.value.get(key)
    if (!height.value || !host || index === undefined) return
    scrollRevision++
    const top = offsets.value[index]!
    const bottom = offsets.value[index + 1]!
    if (top < host.scrollTop || bottom - top > host.clientHeight) host.scrollTop = top
    else if (bottom > host.scrollTop + host.clientHeight) host.scrollTop = bottom - host.clientHeight
    readViewport()
  }

  function observeRow(key: string, element: HTMLElement | null) {
    if (!height.value) return
    const previous = elements.get(key)
    if (previous === element) return
    if (previous) observer?.unobserve(previous)
    if (!element) { elements.delete(key); return }
    elements.set(key, element)
    observer?.observe(element)
  }

  watch([viewport, () => Boolean(height.value)], ([host, enabled], _, onCleanup) => {
    if (!host || !enabled) return
    readViewport()
    const current = new ResizeObserver(entries => {
      const currentRows = rows.value
      const top = host.scrollTop
      const start = indexAt(offsets.value, top)
      const anchor = currentRows[start]?.node.id
      const delta = top - (offsets.value[start] ?? 0)
      const revision = scrollRevision
      const width = host.clientWidth
      const measurements = new Map(viewportWidth === width ? sizeById.value : undefined)
      const candidates = viewportWidth === width ? entries.map(entry => entry.target) : elements.values()
      viewportWidth = width
      let changed = measurements.size !== sizeById.value.size
      for (const target of candidates) {
        const key = target.getAttribute('data-tree-key')
        if (key === null || elements.get(key) !== target) continue
        const size = target.getBoundingClientRect().height
        if (size > 0 && size !== measurements.get(key)) { measurements.set(key, size); changed = true }
      }
      readViewport()
      if (!changed) return
      sizeById.value = measurements
      void nextTick(() => {
        if (observer !== current || scrollRevision !== revision || rows.value !== currentRows || anchor === undefined || host.scrollTop !== top) return
        const index = indices.value.get(anchor)
        if (index !== undefined) host.scrollTop = offsets.value[index]! + delta
        readViewport()
      })
    })
    observer = current
    current.observe(host)
    for (const element of elements.values()) current.observe(element)
    onCleanup(() => {
      current.disconnect()
      observer = undefined
      viewportWidth = undefined
      sizeById.value = new Map()
      if (!height.value) elements.clear()
    })
  }, { flush: 'post' })

  return { rendered, totalHeight, observeRow, readViewport, reveal }
}
