'use client'

import Image from 'next/image'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { eur, quote } from '@/lib/pricing'
import { companyDisplayName } from '@/lib/companies'
import {
  getCheckoutAnalyticsIdentity,
  observeBuyBoxVisibility,
  trackBeginCheckout,
  trackBuyBoxView,
  trackCheckoutFailure,
  type CheckoutFailureType,
} from '@/lib/analytics'

type Props = {
  companyId: string
  /** Raw Valuatum values — forwarded to checkout, never reformatted here. */
  companyName: string
  businessId: string
  /** Valuatum followed model id — pins emo vs konserni for the paid run. */
  fid?: number
  /** Konserni row: shown in the title so the buyer knows which model they get. */
  isGroup?: boolean
}

// Every company reachable through search comes from Valuatum's own data, which
// is what "we hold the financials" means — so 'existing' is the only kind the
// site can sell. The user-uploads-statements and we-fetch-them flows were never
// built end-to-end; the pricing/checkout plumbing for them still exists so that
// any Stripe session already in flight resolves, but nothing offers them.
export function BuyBox({
  companyId,
  companyName,
  businessId,
  fid,
  isGroup = false,
}: Props) {
  const [email, setEmail] = useState('')
  const [userInput, setUserInput] = useState('')
  // Opt-in (default off): review/edit forecasts before the report is generated.
  const [wantForecast, setWantForecast] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cardRef = useRef<HTMLElement | null>(null)
  const viewedPage = useRef<string | null>(null)

  const { total } = quote('existing', false)

  useEffect(() => {
    const card = cardRef.current
    if (!card) return
    const page = window.location.pathname
    if (viewedPage.current === page) return

    let active = true
    const stopObserving = observeBuyBoxVisibility(card, () => {
      if (!active || window.location.pathname !== page || viewedPage.current === page) return
      viewedPage.current = page
      try { trackBuyBoxView(total) } catch {}
    })
    return () => {
      active = false
      stopObserving()
    }
  }, [companyId, fid, total])

  async function checkout(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    // Analytics is best-effort: a broken gtag callback must never stop checkout.
    try { trackBeginCheckout(total) } catch {}
    let analytics
    try {
      analytics = await getCheckoutAnalyticsIdentity()
    } catch {
      analytics = undefined
    }

    let failureStage: CheckoutFailureType = 'network_exception'
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'existing',
          companyId,
          companyName,
          businessId,
          fid,
          customerEmail: email,
          userInput: userInput.trim() || undefined,
          wantForecast,
          analytics,
        }),
      })

      failureStage = res.ok ? 'response_exception' : 'http_rejection'
      const data = (await res.json()) as { url?: string; error?: string }
      if (!res.ok) {
        try { trackCheckoutFailure('http_rejection') } catch {}
        setError(data.error ?? 'Maksun käynnistäminen epäonnistui. Yritä uudelleen.')
        setLoading(false)
        return
      }

      if (!data.url) {
        try { trackCheckoutFailure('missing_checkout_url') } catch {}
        setError(data.error ?? 'Maksun käynnistäminen epäonnistui. Yritä uudelleen.')
        setLoading(false)
        return
      }

      failureStage = 'navigation_exception'
      window.location.assign(data.url)
    } catch {
      try { trackCheckoutFailure(failureStage) } catch {}
      setError('Verkkovirhe. Yritä uudelleen.')
      setLoading(false)
    }
  }

  return (
    <aside
      ref={cardRef}
      aria-label="Raportin tilaus"
      tabIndex={0}
      className="overflow-hidden rounded-3xl border border-mist bg-white shadow-[0_20px_60px_rgba(26,36,32,0.1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto"
    >
      <div className="bg-forest px-6 py-4 text-white lg:p-6">
        <p className="hidden text-[12.5px] font-medium text-green-light lg:block">AI-arvonmääritysraportti</p>
        <h2 className="text-lg font-light tracking-tight [overflow-wrap:anywhere] lg:mt-1 lg:text-2xl">
          <span className="lg:hidden">Arvonmääritysraportti</span>
          <span className="hidden lg:inline">{companyDisplayName({ name: companyName, isGroup })}</span>
        </h2>
        <div className="mt-2 flex items-end gap-2 lg:mt-4">
          <span className="text-3xl font-light leading-none tracking-tight lg:text-[2.6rem]">{eur(total)}</span>
        </div>
        <p className="mt-2 text-xs text-white/65">Kertamaksu yhdestä raportista. Hinta sisältää alv:n 25,5 %.</p>
      </div>

      <form onSubmit={checkout} className="p-6">
        <p className="text-sm leading-relaxed text-charcoal-mid">
          Anna sähköpostiosoite ja maksa Stripessä. Saat valmiin raportin PDF:nä sähköpostiisi.
        </p>

        <label className="mt-4 block">
          <span className="text-[13px] font-medium text-charcoal">
            Sähköposti raportin toimitusta varten
          </span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nimi@yritys.fi"
            autoComplete="email"
            className="mt-1.5 w-full rounded-xl border border-mist bg-white px-4 py-3 text-sm text-charcoal outline-none transition-colors placeholder:text-steel focus:border-green"
          />
        </label>

        <a
          href="/samples/harvia-oyj.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,6rem)] items-center gap-3 rounded-xl border border-mist bg-off-white p-3 text-sm font-medium text-green-deep underline underline-offset-2 transition-colors hover:border-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green sm:grid-cols-[minmax(0,1fr)_8rem]"
        >
          <span>Harvian esimerkki&shy;raportti (PDF)</span>
          <Image
            src="/samples/harvia-skenaariot.webp"
            width={250}
            height={112}
            unoptimized
            alt="Harvian esimerkkiraportin skenaariohaarukka 59,9–406,6 miljoonaa euroa"
            className="h-auto w-full rounded-sm"
          />
        </a>

        <p className="mt-4 text-sm leading-relaxed text-charcoal-mid">
          Saat arvion yrityksen arvosta, vaihtoehtoiset skenaariot ja perustelut sille, mikä arvoon vaikuttaa.
          Laadinta kestää tyypillisesti 10–20 minuuttia maksusta tai ennusteiden vahvistamisesta.
        </p>
        <a href="#order-process" className="inline-flex min-h-11 items-center text-sm font-medium text-green-deep underline underline-offset-2 hover:text-green">
          Näin tilaus etenee
        </a>
        <label className="mt-4 block">
          <span className="text-[13px] font-medium text-charcoal">
            Lisätiedot tekoälylle (valinnainen)
          </span>
          <textarea
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            rows={3}
            maxLength={4000}
            placeholder="Tietoja joita tekoäly ei löydä itse julkisista lähteistä — esim. ajankohtainen konteksti, omat oletukset…"
            className="mt-1.5 w-full rounded-xl border border-mist bg-white px-4 py-3 text-sm text-charcoal outline-none transition-colors placeholder:text-steel focus:border-green"
          />
        </label>

        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-mist bg-off-white px-3.5 py-3">
          <input
            type="checkbox"
            checked={wantForecast}
            onChange={(e) => setWantForecast(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-green"
          />
          <span className="text-[13px] leading-relaxed text-charcoal-mid">
            <span className="font-medium text-charcoal">
              Haluan tarkistaa ennusteet ennen raporttia
            </span>
            <br />
            Maksun jälkeen näet liikevaihto- ja EBIT-ennusteet ja voit muokata niitä
            omilla näkemyksilläsi. Raportti luodaan vasta kun vahvistat ne. Jätä tyhjäksi,
            niin raportti syntyy suoraan meidän ennusteillamme.
          </span>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="mt-5 w-full rounded-full bg-green px-5 py-3 text-[14.5px] font-medium text-white transition-colors hover:bg-green-deep disabled:pointer-events-none disabled:opacity-60"
        >
          {loading ? 'Siirrytään maksuun…' : `Siirry maksamaan — ${eur(total)}`}
        </button>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-steel">
          <LockIcon /> Turvallinen maksu Stripen kautta. Ei vaadi käyttäjätiliä.
        </p>
        <p className="mt-3 border-t border-mist pt-3 text-center text-[11.5px] leading-relaxed text-steel">
          Raportti on analyysi päätöksenteon tueksi. Se ei ole tilintarkastus, fairness opinion
          eikä sijoitusneuvontaa.
        </p>
      </form>
    </aside>
  )
}

function LockIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="10" width="16" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}
