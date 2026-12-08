export function localActiveElement(host: HTMLElement): Element | null {
  return (host.getRootNode() as Document | ShadowRoot).activeElement ?? null
}

export function focusIsLost(host: HTMLElement): boolean {
  if (!host.isConnected) return false
  let tree = host.getRootNode() as Document | ShadowRoot
  for (;;) {
    const active = tree.activeElement
    if (active && active !== host.ownerDocument.body && active !== host.ownerDocument.documentElement) return false
    if (!('host' in tree)) return true
    tree = tree.host.getRootNode() as Document | ShadowRoot
  }
}
