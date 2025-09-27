import * as React from "react"

const MOBILE_BREAKPOINT = 768

export function useIsMobile() {
  // 🚀 OPTIMIZATION: Compute initial state immediately instead of undefined
  const [isMobile, setIsMobile] = React.useState<boolean>(() => {
    // Safe check for SSR - return false on server, real value on client
    if (typeof window === 'undefined') return false
    return window.innerWidth < MOBILE_BREAKPOINT
  })

  React.useEffect(() => {
    // 🚀 OPTIMIZATION: Use matchMedia API for better performance and accuracy
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    const onChange = () => {
      setIsMobile(mql.matches)
    }
    
    // Set initial value based on matchMedia (more accurate than innerWidth)
    setIsMobile(mql.matches)
    
    mql.addEventListener("change", onChange)
    return () => mql.removeEventListener("change", onChange)
  }, [])

  return isMobile
}
