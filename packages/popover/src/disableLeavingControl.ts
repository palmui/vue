/** Keep a leaving control visible for its transition while removing it from interaction. */
export function disableLeavingControl(element: Element) {
  element.setAttribute('inert', '')
  element.setAttribute('aria-hidden', 'true')
}
