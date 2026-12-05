// ============================================================
// ARKZEN ENGINE — portal action (Svelte stack)
// Moves an element to document.body (Vue's <Teleport to="body">,
// React's createPortal). Used by Modal, Drawer, Dialog and toasts:
//   <div use:portal> … </div>
// ============================================================

export function portal(node: HTMLElement, target: HTMLElement | string = 'body'): { destroy: () => void } {
  const host = typeof target === 'string' ? document.querySelector(target) ?? document.body : target
  host.appendChild(node)
  return {
    destroy() {
      if (node.parentNode) node.parentNode.removeChild(node)
    },
  }
}
