import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { blogPosts } from '@/content/blog'
import { InlineMd } from '@/components/InlineMd'
import { safeJsonLd } from '@/lib/jsonld'
import { SITE_URL } from '@/lib/site'

type Params = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return blogPosts.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const post = blogPosts.find((p) => p.slug === slug)
  if (!post) return {}
  return {
    title: post.seoTitle,
    description: post.metaDescription,
    alternates: { canonical: `/blogi/${post.slug}` },
    openGraph: { title: post.seoTitle, description: post.metaDescription, type: 'article' },
  }
}

export default async function BlogPostPage({ params }: Params) {
  const { slug } = await params
  const post = blogPosts.find((p) => p.slug === slug)
  if (!post) notFound()

  const url = `${SITE_URL}/blogi/${post.slug}`
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        url,
        mainEntityOfPage: url,
        headline: post.h1,
        description: post.metaDescription,
        datePublished: post.date,
        dateModified: post.updatedDate ?? post.date,
        inLanguage: 'fi',
        author: { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'Valuatum Oy', url: SITE_URL },
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Blogi', item: `${SITE_URL}/blogi` },
          { '@type': 'ListItem', position: 2, name: post.h1, item: url },
        ],
      },
    ],
  }

  return (
    <article className="mx-auto max-w-3xl px-6 py-20 lg:px-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <nav aria-label="Murupolku">
        <ol>
          <li>
            <Link href="/blogi" className="text-sm text-green-deep transition-colors hover:text-green">
              <span aria-hidden="true">← </span>Blogi
            </Link>
          </li>
          <li aria-current="page">
            <h1 className="mt-4 text-balance text-4xl font-light tracking-[-0.02em] text-charcoal lg:text-5xl">
              {post.h1}
            </h1>
          </li>
        </ol>
      </nav>
      <div className="mt-4 flex flex-wrap gap-x-2 text-[13px] text-charcoal-mid">
        <time dateTime={post.date}>
          Julkaistu {new Date(post.date).toLocaleDateString('fi-FI', { day: 'numeric', month: 'long', year: 'numeric' })}
        </time>
        {post.updatedDate && post.updatedDate !== post.date ? (
          <>
            <span aria-hidden="true">·</span>
            <time dateTime={post.updatedDate}>
              Päivitetty {new Date(post.updatedDate).toLocaleDateString('fi-FI', { day: 'numeric', month: 'long', year: 'numeric' })}
            </time>
          </>
        ) : null}
        <span aria-hidden="true">·</span>
        <span>Valuatum Oy</span>
      </div>

      {post.sections.map((s, sectionIndex) => (
        <section key={s.heading} className="mt-10">
          <h2 className="text-2xl font-medium tracking-tight text-forest">{s.heading}</h2>
          {s.paragraphs.map((p, i) => (
            <p key={i} className="mt-4 text-[15.5px] leading-relaxed text-charcoal/80">
              <InlineMd text={p} />
            </p>
          ))}
          {s.listItems && s.listItems.length > 0 && (
            <ul className="mt-4 space-y-2.5">
              {s.listItems.map((li, i) => (
                <li key={i} className="flex gap-3 text-[15.5px] leading-relaxed text-charcoal/80">
                  <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-green" />
                  <InlineMd text={li} />
                </li>
              ))}
            </ul>
          )}
          {sectionIndex === 0 && post.reportPrompt && (
            <aside className="mt-6 rounded-2xl border border-mist bg-off-white p-5 sm:p-6">
              <p className="text-sm leading-relaxed text-charcoal">{post.reportPrompt}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link
                  href="/yritys"
                  data-buyer-guide-order
                  className="inline-flex min-h-11 items-center rounded-full bg-green-deep px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
                >
                  Hae yritys
                </Link>
                <a
                  href="/samples/harvia-oyj.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-green-deep underline underline-offset-2 hover:text-green"
                >
                  Harvian esimerkkiraportti (PDF)
                </a>
              </div>
            </aside>
          )}
        </section>
      ))}

      <aside className="mt-16 rounded-3xl bg-forest p-8 text-white">
        <h2 className="text-2xl font-light tracking-tight">Katso, miltä raportti näyttää käytännössä</h2>
        <p className="mt-3 text-[15px] font-light leading-relaxed text-white/75">
          AI-arvonmääritysraportti suomalaisesta yrityksestä — arvostusväli, menetelmät, skenaariot ja
          arvon ajurit yhdessä PDF:ssä. 79 € sis. alv.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/yritys" className="rounded-xl bg-green px-6 py-3 text-[15px] font-medium text-white transition-colors hover:bg-green-deep">
            Tilaa raportti
          </Link>
          <Link href="/#esimerkit" className="rounded-xl border border-white/25 px-6 py-3 text-[15px] font-light text-white/90 transition-colors hover:bg-white/10">
            Katso esimerkkiraportti
          </Link>
        </div>
      </aside>
    </article>
  )
}
