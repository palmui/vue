import { onBeforeUpdate, onUpdated, useTemplateRef, type ComputedRef } from 'vue'
import type { Button } from '@palmui/vue-primitives'

type Row = HTMLElement & { dataset: { eventId: string } }
const rows = (host: HTMLElement) => Array.from(host.querySelectorAll<Row>(':scope > section > ol > li[data-event-id]'))
const title = (row: Row) => row.querySelector<HTMLElement>(':scope > .palm-ui-timeline__body > :is(.palm-ui-timeline__trigger, .palm-ui-timeline__title)')
const details = (row: Row) => row.querySelector<HTMLElement>(':scope > .palm-ui-timeline__body > .palm-ui-timeline__details')
const controls = (panel: HTMLElement) => Array.from(panel.querySelectorAll<HTMLElement>(
  'button, a[href], input, select, textarea, [tabindex], [contenteditable="true"]',
))

type Focus =
  | { control: Element, page: Set<string> }
  | { control: Element, id: string, index: number }

// Timeline owns the default footer and disclosure controls. The application owns the slots.
export function useTimelineFocus(loading: () => boolean, hasMore: () => boolean, expanded: ComputedRef<ReadonlySet<string>>) {
  const root = useTemplateRef<HTMLDivElement>('root')
  const more = useTemplateRef<InstanceType<typeof Button>>('more')
  const message = useTemplateRef<HTMLElement>('message')
  let pendingPage: Set<string> | undefined
  let snapshot: Focus | undefined

  onBeforeUpdate(() => {
    snapshot = undefined
    const host = root.value
    if (!host) return
    const active = (host.getRootNode() as Document | ShadowRoot).activeElement
    if (active !== message.value) pendingPage = undefined
    if (!active || !host.contains(active)) return

    // Items may arrive in batches before the parent clears loading.
    if (active === more.value?.button && (loading() || !hasMore())) {
      pendingPage = new Set(rows(host).map(row => row.dataset.eventId))
    }
    if (pendingPage) {
      snapshot = { control: active, page: pendingPage }
      return
    }

    const row = active.closest<Row>('li[data-event-id]')
    if (!row || row.closest('.palm-ui-timeline') !== host) return
    const id = row.dataset.eventId
    const trigger = title(row)
    if (active === trigger) snapshot = { control: active, id, index: -1 }
    const panel = details(row)
    if (!panel?.contains(active) || !trigger) return
    if (!expanded.value.has(id)) {
      // Return focus before v-show starts hiding the slotted controls.
      snapshot = { control: trigger, id, index: -1 }
      trigger.focus()
    } else {
      snapshot = { control: active, id, index: controls(panel).findIndex(node => node === active) }
    }
  })

  onUpdated(() => {
    const host = root.value
    const previous = snapshot
    snapshot = undefined
    if (!loading()) pendingPage = undefined
    if (!host?.isConnected || !previous) return
    const document = host.ownerDocument
    const tree = host.getRootNode() as Document | ShadowRoot
    if (tree.activeElement !== previous.control && document.activeElement && document.activeElement !== document.body) return

    if ('page' in previous) {
      if (loading()) { message.value?.focus(); return }
      const ordered = rows(host)
      const firstNew = ordered.find(row => !previous.page.has(row.dataset.eventId))
      const row = firstNew ?? (hasMore() ? undefined : ordered.at(-1))
      const target = (row && title(row)) ?? more.value?.button ?? message.value
      target?.focus()
      return
    }

    // A key only preserves identity inside one group. Regrouping can replace the entire row.
    if (tree.activeElement === previous.control) return
    const row = rows(host).find(row => row.dataset.eventId === previous.id)
    if (!row) return
    const panel = details(row)
    if (panel && expanded.value.has(previous.id) && previous.index >= 0) {
      const candidates = controls(panel)
      const target = previous.control.id
        ? candidates.find(node => node.id === previous.control.id)
        : candidates[previous.index]
      if (target && target.tagName === previous.control.tagName && !target.matches(':disabled')) {
        target.focus()
        if (tree.activeElement === target) return
      }
    }
    title(row)?.focus()
  })
}
