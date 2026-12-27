import { computed, nextTick, shallowRef, watch, type Ref } from 'vue'
import { treeOffsets, treeIndexAt, treeWindowIndices, treeRowInViewport, type TreeRow as NavigationTreeRow, type TreeLoadState } from '@palmui/navigation'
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
  loadState: (node: TreeNode) => TreeLoadState,
) {
  const sizeById = shallowRef(new Map<string, number>())
  const measuredLoadState = new Map<string, TreeLoadState | undefined>()
  const loadPresentation = (row: TreeRow) => row.expanded ? loadState(row.node) : undefined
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

  function focusedRowKey(host: HTMLElement) {
    const active = (host.getRootNode() as Document | ShadowRoot).activeElement
    return active && host.contains(active) && active.getAttribute('role') === 'treeitem'
      && active.closest('[role=tree]') === host ? activeRow.value : undefined
  }

  function readViewport() {
    if (!height.value || !viewport.value) return
    scrollTop.value = viewport.value.scrollTop
    viewportHeight.value = viewport.value.clientHeight
  }

  watch(rows, (current, previousRows) => {
    const previous = sizeById.value
    const topologyChanged = current.length !== previousRows.length
      || current.some((row, i) => row.node.id !== previousRows[i]?.node.id)
    if (!height.value || (!previous.size && !topologyChanged)) return
    // A row can still have an element when a concurrent scroll will remove
    // it in this patch. Keep its old size only if it can be remeasured.
    const nextWindow = new Set(rendered.value.map(({ row }) => row.node.id))
    const retainedInWindow = (key: string) => elements.has(key) && nextWindow.has(key)
    const prior = new Map<string, TreeRow>()
    for (const row of previousRows) {
      const key = row.node.id
      if (previous.has(key) && !retainedInWindow(key)) prior.set(key, row)
    }
    const retained = new Map<string, number>()
    let invalidated = false
    for (const row of current) {
      const key = row.node.id
      const size = previous.get(key)
      if (size === undefined) continue
      const old = prior.get(key)
      // A mounted row will be measured by the observer. Offscreen rows may
      // have changed height since their last measurement, even with the same ID.
      if (!retainedInWindow(key) && (!old || old.node !== row.node || old.level !== row.level
        || old.branch !== row.branch || old.expanded !== row.expanded
        // Loading and retry messages can change height without changing
        // the node, its level, or whether the branch is expanded.
        || measuredLoadState.get(key) !== loadPresentation(row))) {
        invalidated = true
        continue
      }
      retained.set(key, size)
    }
    const host = viewport.value
    // The rendered window still describes the previous topology. Capture
    // its logical anchor and actual focus before the Vue patch moves rows.
    const preserve = (invalidated || topologyChanged) && host && height.value && previousRows.length > 0
    const top = host?.scrollTop ?? 0
    const oldOffsets = preserve ? treeOffsets(previousRows.map(row => row.node.id), previous, estimatedHeight) : undefined
    const index = oldOffsets ? treeIndexAt(oldOffsets, top) : undefined
    const anchor = index === undefined ? undefined : previousRows[index]?.node.id
    const focusKey = topologyChanged && host ? focusedRowKey(host) : undefined
    const focusIndex = focusKey === undefined ? -1 : previousRows.findIndex(row => row.node.id === focusKey)
    const focusWasVisible = !!(host && oldOffsets && focusIndex >= 0
      && treeRowInViewport(oldOffsets[focusIndex]!, oldOffsets[focusIndex + 1]!, top, host.clientHeight))
    const revision = scrollRevision
    if (retained.size !== previous.size) {
      for (const key of measuredLoadState.keys()) {
        if (!retained.has(key)) measuredLoadState.delete(key)
      }
      sizeById.value = retained
    }
    if (host && index !== undefined && oldOffsets && anchor !== undefined) {
      const delta = top - oldOffsets[index]!
      void nextTick(() => {
        if (viewport.value !== host || !height.value || rows.value !== current
          || scrollRevision !== revision || host.scrollTop !== top) return
        restoreAnchor(host, anchor, delta)
        if (focusWasVisible && focusKey !== undefined && focusedRowKey(host) === focusKey) reveal(focusKey)
        else readViewport()
      })
    }
  })

  function restoreAnchor(host: HTMLElement, key: string, delta: number) {
    const index = indices.value.get(key)
    if (index === undefined) return
    const size = offsets.value[index + 1]! - offsets.value[index]!
    host.scrollTop = offsets.value[index]! + Math.max(0, delta < size ? delta : size - 1)
  }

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
    observer?.observe(element, { box: 'border-box' })
  }

  watch([viewport, () => Boolean(height.value)], ([host, enabled], _, onCleanup) => {
    if (!host || !enabled) return
    readViewport()
    const view = host.ownerDocument.defaultView
    const Observer = view?.ResizeObserver
    if (!Observer) {
      // Match the native binding: use estimated heights when measurement is unavailable.
      view?.addEventListener('resize', readViewport)
      const stopHeight = watch(height, readViewport, { flush: 'post' })
      onCleanup(() => {
        stopHeight()
        view?.removeEventListener('resize', readViewport)
        if (!height.value) elements.clear()
      })
      return
    }
    const current = new Observer(entries => {
      const currentRows = rows.value
      const top = host.scrollTop
      const start = treeIndexAt(offsets.value, top)
      const anchor = currentRows[start]?.node.id
      const delta = top - (offsets.value[start] ?? 0)
      const revision = scrollRevision
      // Keyboard navigation can reveal a row using estimated offsets.
      // Preserve its visibility through measurement, but do not pull back
      // a focused row that the user has deliberately scrolled out of view.
      const focusKey = focusedRowKey(host)
      const focusIndex = focusKey === undefined ? undefined : indices.value.get(focusKey)
      const focusWasVisible = focusIndex !== undefined
        && treeRowInViewport(offsets.value[focusIndex]!, offsets.value[focusIndex + 1]!, top, host.clientHeight)
      const width = entries.find(entry => entry.target === host)?.contentRect.width ?? viewportWidth
      const measurements = new Map(sizeById.value)
      let changed = false
      if (width !== viewportWidth) {
        viewportWidth = width
        // Rendered rows report their actual border-box sizes; invalidate only
        // the cached sizes of rows that cannot be observed at the new width.
        for (const key of measurements.keys()) {
          if (!elements.has(key)) { measurements.delete(key); measuredLoadState.delete(key); changed = true }
        }
      }
      for (const entry of entries) {
        const target = entry.target as HTMLElement
        const key = target.getAttribute('data-tree-key')
        if (key === null || elements.get(key) !== target) continue
        const size = entry.borderBoxSize?.[0]?.blockSize ?? target.offsetHeight
        if (Number.isFinite(size) && size > 0) {
          if (size !== (measurements.get(key) ?? estimatedHeight)) {
            measurements.set(key, size); changed = true
          }
          const row = currentRows[indices.value.get(key) ?? -1]
          if (row && measurements.has(key)) measuredLoadState.set(key, loadPresentation(row))
        }
      }
      readViewport()
      if (!changed) return
      sizeById.value = measurements
      void nextTick(() => {
        if (observer !== current || scrollRevision !== revision || rows.value !== currentRows || anchor === undefined || host.scrollTop !== top) return
        restoreAnchor(host, anchor, delta)
        if (focusWasVisible && focusKey !== undefined && focusedRowKey(host) === focusKey) reveal(focusKey)
        else readViewport()
      })
    })
    observer = current
    current.observe(host)
    for (const element of elements.values()) current.observe(element, { box: 'border-box' })
    onCleanup(() => {
      current.disconnect()
      observer = undefined
      viewportWidth = undefined
      sizeById.value = new Map()
      measuredLoadState.clear()
      if (!height.value) elements.clear()
    })
  }, { flush: 'post' })

  return { rendered, totalHeight, observeRow, readViewport, reveal }
}
