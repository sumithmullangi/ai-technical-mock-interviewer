import { flushSync } from 'react-dom'

export function motionAllowed() {
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// History is committed by the router synchronously. Only the visual switch between
// ordinary pages may wait for a snapshot. A newer navigation always wins.
export function revealPage(render: () => void) {
  if (
    !motionAllowed() ||
    !document.startViewTransition ||
    document.hidden ||
    document.querySelector('dialog[open]')
  ) {
    render()
    return
  }
  const location = window.location.href
  let pending = true
  const commit = () => {
    if (!pending || window.location.href !== location) return
    pending = false
    flushSync(render)
  }
  try {
    const transition = document.startViewTransition(commit)
    void transition.updateCallbackDone.catch(() => {
      if (pending) commit()
    })
  } catch {
    if (pending) render()
  }
}
