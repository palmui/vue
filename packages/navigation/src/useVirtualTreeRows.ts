import { computed, nextTick, shallowRef, watch, type Ref } from 'vue'
import { treeOffsets, treeIndexAt, treeWindowIndices, type TreeRow as NavigationTreeRow } from '@palmui/navigation'
import type { TreeNode } from './tree-view.types.js'
type TreeRow = NavigationTreeRow<TreeNode>

const estimatedHeight = 56
const overscan = 4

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
  const offsets = computed(() => height.value ? treeOffsets(rows.value.map(row => row.node.id), sizeById.value, estimatedHeight) : [0])
  const totalHeight = computed(() => offsets.value.at(-1) ?? 0)
  const rendered = computed(() => {
    if (!height.value) return rows.value.map(row => ({ row, offset: 0 }))
    if (!rows.value.length) return []
    const pinned = [tabStop.value, activeRow.value].flatMap(key => {
      const index = key === undefined ? undefined : indices.value.get(key)
      return index === undefined ? [] : [index]
    })
    return treeWindowIndices(offsets.value, scrollTop.value, viewportHeight.value || height.value, overscan, pinned)
      .map(index => ({ row: rows.value[index]!, offset: offsets.value[index]! }))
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
      const start = treeIndexAt(offsets.value, top)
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
