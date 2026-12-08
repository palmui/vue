/** Restore focus only if the previous focus was lost, not when another
 * control (including one in an enclosing shadow tree) acquired focus. */
export function mayRestoreFocus(host: HTMLElement, previous: Element): boolean {
  if (!host.isConnected) return false
  let tree = host.getRootNode() as Document | ShadowRoot
  const active = tree.activeElement
  if (active === previous) return true
  if (active && active !== host.ownerDocument.body && active !== host.ownerDocument.documentElement) return false
  while ('host' in tree) {
    tree = tree.host.getRootNode() as Document | ShadowRoot
    if (tree.activeElement && tree.activeElement !== host.ownerDocument.body && tree.activeElement !== host.ownerDocument.documentElement) return false
  }
  return true
}
