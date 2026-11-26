'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { trackBuyerGuideOrderClick, trackPageView, trackProfileOrderClick, trackSampleReportClick } from '@/lib/analytics'

export function GoogleAnalytics() {
  const pathname = usePathname()
  useEffect(() => {
    trackPageView()
  }, [pathname])

  useEffect(() => {
    const trackLink = (event: MouseEvent) => {
      if (event.button > 0 && !(event.type === 'auxclick' && event.button === 1)) return
      if (!(event.target instanceof Element)) return
      const link = event.target.closest('a[href]')
      if (!link) return
      try {
        if (link.hasAttribute('data-profile-order')) trackProfileOrderClick()
        else if (link.hasAttribute('data-buyer-guide-order')) trackBuyerGuideOrderClick()
        else trackSampleReportClick(link.getAttribute('href') ?? '')
      } catch {}
    }
    document.addEventListener('click', trackLink, true)
    document.addEventListener('auxclick', trackLink, true)
    return () => {
      document.removeEventListener('click', trackLink, true)
      document.removeEventListener('auxclick', trackLink, true)
    }
  }, [])

  return null
}
