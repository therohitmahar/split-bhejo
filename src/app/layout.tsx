import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Analytics } from '@vercel/analytics/next';
import { DM_Sans, JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import './globals.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

const SITE_URL = 'https://splitbhejo.pro';
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID;
const TITLE = 'Split Bhejo — Split Indian Restaurant & Bar Bills Fairly';
const DESCRIPTION =
  'Photo a restaurant bill, tap who had each dish, separate 5% GST from alcohol VAT, adjust District/Zomato discounts, and send the split on WhatsApp. Free, no login.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: '%s · Split Bhejo',
  },
  description: DESCRIPTION,
  keywords: [
    'restaurant bill splitter India',
    'split bill with alcohol VAT and GST',
    'Zomato Gold bill split calculator',
    'District dineout discount bill splitter',
    'Swiggy Dineout split bill',
    'WhatsApp bill splitter no login',
    'split veg non veg dinner bill India',
    'Splitwise alternative India',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'Split Bhejo',
    locale: 'en_IN',
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F8F7F0',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebApplication',
              name: 'Split Bhejo',
              url: SITE_URL,
              applicationCategory: 'FinanceApplication',
              operatingSystem: 'Web',
              inLanguage: 'en-IN',
              offers: {
                '@type': 'Offer',
                price: '0',
                priceCurrency: 'INR',
              },
              description: DESCRIPTION,
            }),
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('split_bhejo_theme');var d=s==='dark'||(!s&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',d?'#111D18':'#F8F7F0');}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        {children}
        <Analytics />
        {CLARITY_ID && (
          <Script id="ms-clarity" strategy="afterInteractive">
            {`(function(c,l,a,r,i,t,y){if(location.hostname==='localhost'||location.hostname==='127.0.0.1')return;c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",${JSON.stringify(CLARITY_ID)});`}
          </Script>
        )}
      </body>
    </html>
  );
}
