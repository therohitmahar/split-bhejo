import type { Metadata } from 'next';
import Link from 'next/link';
import BrandMark from '@/components/BrandMark';
import { GUIDES } from '@/lib/guides';

export const metadata: Metadata = {
  title: 'Bill Splitting Guides for India',
  description:
    'Practical guides to splitting Indian restaurant and bar bills fairly — 5% GST vs alcohol VAT, District & Zomato discounts, and veg/non-veg group dinners.',
  alternates: {
    canonical: '/guides',
  },
};

export default function GuidesIndexPage() {
  return (
    <div className="guide-shell">
      <header className="guide-topbar">
        <Link href="/" className="guide-brand">
          <BrandMark size={26} />
          <span>Split Bhejo</span>
        </Link>
        <Link href="/" className="guide-cta-pill">
          Open splitter →
        </Link>
      </header>

      <main className="guide-main">
        <div className="guide-hero">
          <h1>Indian restaurant bill-splitting guides</h1>
          <p>
            Straightforward math for real Indian dinner tables — 5% GST vs alcohol VAT,
            District &amp; Zomato offers, and veg/non-veg group outings.
          </p>
        </div>

        <div className="guide-list">
          {GUIDES.map((g) => (
            <Link key={g.slug} href={`/guides/${g.slug}`} className="guide-card">
              <div className="guide-card-meta mono">
                <span>{g.tag}</span>
                <span>{g.readTime}</span>
              </div>
              <h2>{g.title}</h2>
              <p>{g.description}</p>
              <span className="guide-read-more">Read guide →</span>
            </Link>
          ))}
        </div>

        <div className="guide-bottom-cta">
          <div>
            <strong>Have a bill to split right now?</strong>
            <p>Snap the receipt, tap who had each dish, and send the split on WhatsApp. Free, no login.</p>
          </div>
          <Link href="/" className="landing-petal-btn guide-action-btn">
            Split a bill now
          </Link>
        </div>
      </main>
    </div>
  );
}
