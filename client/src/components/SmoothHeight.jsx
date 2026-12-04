import { useLayoutEffect, useRef, useState } from 'react'

/**
 * Eases its height to fit whatever is inside, so content that grows or shrinks (a list being filtered,
 * say) slides to its new size instead of making the page jump. People who prefer less motion get the new
 * size straight away. Use a negative margin outside and the same padding inside (className / innerClassName)
 * to leave room for shadows, which would otherwise be clipped.
 */
export default function SmoothHeight({ children, className = '', innerClassName = '', duration = 350 }) {
  const inner = useRef(null)
  const [height, setHeight] = useState(null)
  const [still] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

  useLayoutEffect(() => {
    const el = inner.current
    if (!el) return
    const measure = () => setHeight(el.offsetHeight)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div
      className={`overflow-hidden ${className}`}
      style={{ height: height ?? 'auto', transition: still ? undefined : `height ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)` }}
    >
      {/* A flow root, so a child's margin can't leak out and throw the measurement off */}
      <div ref={inner} className={`flow-root ${innerClassName}`}>
        {children}
      </div>
    </div>
  )
}
