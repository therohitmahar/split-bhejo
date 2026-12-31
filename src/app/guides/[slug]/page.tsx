import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import BrandMark from '@/components/BrandMark';
import { GUIDES, getGuideBySlug } from '@/lib/guides';

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) return {};
  return {
    title: guide.title,
    description: guide.description,
    alternates: {
      canonical: `/guides/${guide.slug}`,
    },
    openGraph: {
      type: 'article',
      title: guide.title,
      description: guide.description,
      url: `https://splitbhejo.pro/guides/${guide.slug}`,
      publishedTime: guide.publishedAt,
    },
  };
}

export default async function GuideArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) notFound();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.description,
    datePublished: guide.publishedAt,
    author: {
      '@type': 'Organization',
      name: 'Split Bhejo',
      url: 'https://splitbhejo.pro',
    },
    publisher: {
      '@type': 'Organization',
      name: 'Split Bhejo',
      url: 'https://splitbhejo.pro',
    },
    mainEntityOfPage: `https://splitbhejo.pro/guides/${guide.slug}`,
  };

  const otherGuides = GUIDES.filter((g) => g.slug !== guide.slug);

  return (
    <div className="guide-shell">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="guide-topbar">
        <Link href="/" className="guide-brand">
          <BrandMark size={26} />
          <span>Split Bhejo</span>
        </Link>
        <div className="guide-top-links">
          <Link href="/guides" className="guide-back-link">
            All guides
          </Link>
          <Link href="/" className="guide-cta-pill">
            Split a bill →
          </Link>
        </div>
      </header>

      <article className="guide-main guide-article">
        <div className="guide-card-meta mono">
          <span>{guide.tag}</span>
          <span>{guide.readTime}</span>
        </div>

        <h1>{guide.title}</h1>
        <p className="guide-intro">{guide.intro}</p>

        {guide.sections.map((sec) => (
          <section key={sec.heading} className="guide-section">
            <h2>{sec.heading}</h2>
            {sec.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
            {sec.bullets && (
              <ul className="guide-bullets">
                {sec.bullets.map((b, idx) => (
                  <li key={idx}>{b}</li>
                ))}
              </ul>
            )}
            {sec.example && (
              <div className="guide-example-box">
                <div className="guide-example-title mono">{sec.example.title}</div>
                {sec.example.lines.map((line, idx) => (
                  <div
                    key={idx}
                    className={`guide-example-row${line.highlight ? ' hi' : ''}`}
                  >
                    <span>{line.label}</span>
                    <strong className="mono">{line.value}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}

        <div className="guide-bottom-cta">
          <div>
            <strong>Skip the manual math next time.</strong>
            <p>Snap the receipt, tap who had each dish, and share on WhatsApp. Free, no login.</p>
          </div>
          <Link href="/" className="landing-petal-btn guide-action-btn">
            Try Split Bhejo
          </Link>
        </div>

        <aside className="guide-related">
          <div className="guide-related-head mono">MORE GUIDES</div>
          <div className="guide-related-grid">
            {otherGuides.map((og) => (
              <Link key={og.slug} href={`/guides/${og.slug}`} className="guide-related-card">
                <span className="guide-related-tag mono">{og.tag}</span>
                <strong>{og.title}</strong>
              </Link>
            ))}
          </div>
        </aside>
      </article>
    </div>
  );
}
