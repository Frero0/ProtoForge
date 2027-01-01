/** Il focus si sposta solo se è andato perso: chi sta scrivendo non viene interrotto. */
export function focusIfLost(element: HTMLElement | null, preventScroll = false) {
  if (document.activeElement === document.body || !document.activeElement) element?.focus({ preventScroll });
}
