export const GA_ID = 'G-K7HYM7Q10C'
const PUBLIC_ORIGIN = 'https://www.arvonmaaritys.fi'
const PUBLIC_PATHS = new Set([
  '/', '/yritys', '/yritykset', '/laskuri', '/kertoimet', '/blogi',
  '/yrityskauppa', '/sukupolvenvaihdos', '/tietosuoja',
])
const SENSITIVE_PARAMS = new Set([
  'key', 'token', 'access_token', 'api_key', 'session_id', 'email',
  'customeremail', 'userinput',
])
const REFERRAL_CAMPAIGN = {
  utm_source: 'luottoriskit.fi',
  utm_medium: 'referral',
  utm_campaign: 'arvonmaaritys',
} as const
const REFERRAL_CONTENT = new Set(['landing_inline', 'landing_bottom', 'landing_search'])
const BUYBOX_VISIBILITY_RATIO = 0.2
const CHECKOUT_FAILURE_TYPES = new Set([
  'http_rejection', 'missing_checkout_url', 'network_exception',
  'response_exception', 'navigation_exception',
])
const SAMPLE_REPORTS = new Map([
  ['/samples/harvia-oyj.pdf', 'harvia'],
  ['/samples/gofore-oyj.pdf', 'gofore'],
  ['/samples/fiskars-oyj-abp.pdf', 'fiskars'],
  ['/samples/heeros-oyj.pdf', 'heeros'],
])
const BUYER_GUIDE_ORDER_EVENTS = new Map([
  ['/blogi/yrityksen-arvonmaarityksen-hinta', 'price_guide_order_click'],
  ['/blogi/sain-ostotarjouksen-yrityksesta', 'offer_guide_order_click'],
])

export type CheckoutFailureType =
  | 'http_rejection'
  | 'missing_checkout_url'
  | 'network_exception'
  | 'response_exception'
  | 'navigation_exception'

declare global {
  interface Window {
    dataLayer?: IArguments[]
    gtag?: (...args: unknown[]) => void
    'ga-disable-G-K7HYM7Q10C'?: boolean
  }
}

// Dynamic identifiers, queries, fragments and document titles never enter GA.
export function publicAnalyticsPath(url: URL): string | null {
  if (Array.from(url.searchParams.keys()).some(key => SENSITIVE_PARAMS.has(key.toLowerCase()))) return null
  const pathname = url.pathname.replace(/\/$/, '') || '/'
  if (PUBLIC_PATHS.has(pathname)) return pathname
  if (/^\/yritys\/[^/]+$/.test(pathname)) return '/yritys/detail'
  if (/^\/yritykset\/[^/]+$/.test(pathname)) return '/yritykset/profile'
  if (/^\/blogi\/[^/]+$/.test(pathname)) return '/blogi/article'
  return null
}

function isApprovedReferralCampaign(url: URL): boolean {
  const utmKeys = Array.from(url.searchParams.keys()).filter(key => key.toLowerCase().startsWith('utm_'))
  if (utmKeys.some(key => !['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].includes(key))) return false

  const hasExactValue = (key: string, value: string) => {
    const values = url.searchParams.getAll(key)
    return values.length === 1 && values[0] === value
  }
  if (!hasExactValue('utm_source', REFERRAL_CAMPAIGN.utm_source)
    || !hasExactValue('utm_medium', REFERRAL_CAMPAIGN.utm_medium)
    || !hasExactValue('utm_campaign', REFERRAL_CAMPAIGN.utm_campaign)) return false

  const content = url.searchParams.getAll('utm_content')
  return content.length <= 1 && (content.length === 0 || REFERRAL_CONTENT.has(content[0]))
}

export function analyticsContext(url: URL, referrer: string) {
  const pathname = publicAnalyticsPath(url)
  if (!pathname) return null
  let pageReferrer = ''
  try {
    const source = new URL(referrer)
    if (source.origin === url.origin) {
      const publicPath = publicAnalyticsPath(source)
      if (publicPath) pageReferrer = `${PUBLIC_ORIGIN}${publicPath}`
    } else if (source.protocol === 'https:' || source.protocol === 'http:') {
      pageReferrer = source.origin
    }
  } catch {}
  return {
    page_location: `${PUBLIC_ORIGIN}${pathname}`,
    page_title: pathname === '/' ? 'Etusivu' : pathname,
    page_referrer: pageReferrer,
  }
}

export function analyticsIdentity(input: unknown): { clientId: string; sessionId?: string } | undefined {
  if (!input || typeof input !== 'object') return undefined
  const { clientId, sessionId } = input as Record<string, unknown>
  if (typeof clientId !== 'string' || !/^\d{1,20}\.\d{1,20}$/.test(clientId)) return undefined
  return {
    clientId,
    ...(typeof sessionId === 'string' && /^\d{1,16}$/.test(sessionId) && Number(sessionId) > 0
      ? { sessionId } : {}),
  }
}

let initialized = false
let lastPage: string | null = null
let lastBuyBoxViewPage: string | null = null
let referralArrivalReported = false

function initialize(context: NonNullable<ReturnType<typeof analyticsContext>>) {
  if (initialized) return
  initialized = true
  window.dataLayer ??= []
  window.gtag = function gtag() {
    // gtag.js consumes Arguments objects; rest-parameter arrays are ignored.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments)
  }
  window.gtag('js', new Date())
  window.gtag('set', { ...context, allow_google_signals: false, allow_ad_personalization_signals: false })
  // Disable Enhanced Measurement in GA too: send_page_view:false alone
  // does not disable automatic history/form events.
  window.gtag('config', GA_ID, { ...context, send_page_view: false })
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`
  script.referrerPolicy = 'no-referrer'
  document.head.appendChild(script)
}

function currentContext() {
  if (typeof window === 'undefined' || process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview') return null
  const context = analyticsContext(new URL(window.location.href), document.referrer)
  window['ga-disable-G-K7HYM7Q10C'] = !context
  return context
}

export function trackPageView() {
  const context = currentContext()
  if (!context) {
    lastPage = null
    lastBuyBoxViewPage = null
    return
  }
  initialize(context)
  const key = window.location.pathname
  if (lastPage === key) return
  if (lastBuyBoxViewPage !== key) lastBuyBoxViewPage = null
  lastPage = key
  window.gtag?.('set', context)
  window.gtag?.('event', 'page_view', { ...context, send_to: GA_ID })
  if (!referralArrivalReported && isApprovedReferralCampaign(new URL(window.location.href))) {
    referralArrivalReported = true
    window.gtag?.('event', 'luottoriskit_referral', { ...context, send_to: GA_ID })
  }
}

function trackEvent(name: string, params: Record<string, unknown>) {
  const context = currentContext()
  if (!context) return
  initialize(context)
  window.gtag?.('event', name, { ...params, ...context, send_to: GA_ID })
}

export function trackCompanySearch(resultCount: number) {
  trackEvent('company_search', { result_count: Math.min(100, Math.max(0, Math.trunc(resultCount))) })
}

export function trackCompanySelection() {
  trackEvent('select_company', { item_list_id: 'company_search' })
}

export function trackProfileOrderClick() {
  if (typeof window === 'undefined' || publicAnalyticsPath(new URL(window.location.href)) !== '/yritykset/profile') return
  trackEvent('profile_order_click', {})
}

export function trackBuyerGuideOrderClick() {
  if (typeof window === 'undefined') return
  const event = BUYER_GUIDE_ORDER_EVENTS.get(window.location.pathname.replace(/\/$/, ''))
  if (event) trackEvent(event, {})
}

export function trackSampleReportClick(href: string) {
  if (typeof window === 'undefined') return
  let url: URL
  try {
    url = new URL(href, window.location.href)
  } catch {
    return
  }
  if (url.origin !== window.location.origin) return
  const report = SAMPLE_REPORTS.get(url.pathname)
  if (report) trackEvent('sample_report_click', { sample_report: report })
}

export function trackBeginCheckout(totalCents: number) {
  trackEvent('begin_checkout', {
    currency: 'EUR', value: totalCents / 100,
    items: [{ item_id: 'ai_valuation_report', item_name: 'AI-arvonmääritysraportti', quantity: 1 }],
  })
}

export function trackBuyBoxView(totalCents: number) {
  const context = currentContext()
  if (!context) return
  const page = window.location.pathname
  if (lastBuyBoxViewPage === page) return
  lastBuyBoxViewPage = page
  initialize(context)
  window.gtag?.('event', 'view_item', {
    currency: 'EUR', value: totalCents / 100,
    items: [{ item_id: 'ai_valuation_report', item_name: 'AI-arvonmääritysraportti', quantity: 1 }],
    ...context, send_to: GA_ID,
  })
}

export function trackCheckoutFailure(failureType: CheckoutFailureType) {
  if (!CHECKOUT_FAILURE_TYPES.has(failureType)) return
  trackEvent('checkout_error', { failure_type: failureType })
}

// A card counts as visible when at least 20% of its area intersects the
// viewport. The fallback checks immediately, then on scroll/resize, for older
// browsers without IntersectionObserver.
export function observeBuyBoxVisibility(element: Element, onVisible: () => void) {
  if (typeof window === 'undefined') return () => {}

  let active = true
  let reported = false
  let fallbackListening = false
  let observer: IntersectionObserver | undefined

  const onScroll = () => checkFallback()
  const onResize = () => checkFallback()
  const removeFallbackListeners = () => {
    if (!fallbackListening) return
    window.removeEventListener('scroll', onScroll, true)
    window.removeEventListener('resize', onResize)
    fallbackListening = false
  }
  const report = () => {
    if (!active || reported) return
    reported = true
    observer?.disconnect()
    removeFallbackListeners()
    onVisible()
  }

  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.target === element
        && entry.isIntersecting
        && entry.intersectionRatio >= BUYBOX_VISIBILITY_RATIO)) report()
    }, { threshold: [0, BUYBOX_VISIBILITY_RATIO] })
    observer.observe(element)
    return () => {
      active = false
      observer?.disconnect()
    }
  }

  function checkFallback() {
    if (!active || reported) return
    const rect = element.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const visibleWidth = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0))
    const visibleHeight = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0))
    if (visibleWidth * visibleHeight / (rect.width * rect.height) >= BUYBOX_VISIBILITY_RATIO) report()
  }

  window.addEventListener('scroll', onScroll, true)
  window.addEventListener('resize', onResize)
  fallbackListening = true
  checkFallback()
  return () => {
    active = false
    removeFallbackListeners()
  }
}

export async function getCheckoutAnalyticsIdentity() {
  if (!currentContext() || !window.gtag) return undefined
  const read = (field: string) => new Promise<unknown>(resolve => {
    const timer = setTimeout(() => resolve(undefined), 350)
    window.gtag?.('get', GA_ID, field, (value: unknown) => {
      clearTimeout(timer)
      resolve(value)
    })
  })
  const [clientId, sessionId] = await Promise.all([read('client_id'), read('session_id')])
  return analyticsIdentity({ clientId, sessionId: sessionId == null ? undefined : String(sessionId) })
}
