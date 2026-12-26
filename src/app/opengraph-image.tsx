import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const alt = 'Split Bhejo — Snap, swipe & split restaurant bills';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

function Rs({ size = 16, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg
      width={Math.round(size * 0.68)}
      height={size}
      viewBox="0 0 16 24"
      fill="none"
      style={{ marginRight: 2 }}
    >
      <path
        d="M2 5h12M2 10h12M4.5 5c4 0 6.5 1.8 6.5 5s-2.5 5-6.5 5H3l8.5 7"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default async function OpenGraphImage() {
  const markBuffer = await readFile(
    path.join(process.cwd(), 'public', 'brand-mark.png')
  );
  const markSrc = `data:image/png;base64,${markBuffer.toString('base64')}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: '#EBE9E3',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '60px 74px',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
          color: '#141413',
        }}
      >
        {/* Left: Brand + Headline + Subline */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: 550,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              marginBottom: 28,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={markSrc}
              width={58}
              height={58}
              alt=""
              style={{ borderRadius: 14 }}
            />
            <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-0.03em' }}>
              Split Bhejo
            </div>
          </div>

          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: '-0.04em',
              color: '#141413',
            }}
          >
            Pay for what you ate.
          </div>

          <div
            style={{
              marginTop: 20,
              fontSize: 25,
              lineHeight: 1.45,
              color: '#58554F',
            }}
          >
            Snap the bill, swipe through dishes to tap who had what, and paste
            the split in WhatsApp.
          </div>

          <div
            style={{
              marginTop: 32,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              fontSize: 19,
              fontWeight: 600,
              color: '#58554F',
            }}
          >
            <div
              style={{
                padding: '8px 16px',
                borderRadius: 999,
                background: '#FFFFFF',
                border: '1.5px solid #DCD9D0',
                color: '#141413',
              }}
            >
              Free · No sign-up
            </div>
            <div style={{ color: '#87837A' }}>split-bhejo.vercel.app</div>
          </div>
        </div>

        {/* Right: Deck Card + Person Tiles + WhatsApp Outcome Preview */}
        <div
          style={{
            width: 446,
            background: '#FFFFFF',
            borderRadius: 24,
            border: '2px solid #141413',
            boxShadow: '0 24px 52px rgba(20, 20, 19, 0.14)',
            padding: '24px 24px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          {/* Paint-mixed Deck Dish Card */}
          <div
            style={{
              borderRadius: 18,
              border: '2px solid rgba(29, 99, 220, 0.35)',
              backgroundColor: '#FDFCFA',
              backgroundImage:
                'radial-gradient(circle at 92% 10%, rgba(29, 99, 220, 0.34), transparent 65%), radial-gradient(circle at 8% 92%, rgba(198, 61, 47, 0.32), transparent 65%)',
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 14,
                fontWeight: 700,
                color: '#87837A',
              }}
            >
              <span>DISH 01 · SWIPE RIGHT →</span>
              <span
                style={{
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: '#EAF6F0',
                  border: '1.5px solid #B9DFC9',
                  color: '#157A4B',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <span>SAVED&nbsp;</span>
                <Rs size={13} color="#157A4B" />
                <span>646</span>
              </span>
            </div>

            <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em' }}>
              Joey&apos;s Meatball Sub
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                fontSize: 30,
                fontWeight: 800,
                color: '#3F3B34',
              }}
            >
              <Rs size={24} color="#3F3B34" />
              <span>420</span>
            </div>
          </div>

          {/* Mini Person Tiles */}
          <div style={{ display: 'flex', gap: 10 }}>
            <div
              style={{
                flex: 1,
                padding: '10px 12px',
                borderRadius: 12,
                border: '2px solid #1D63DC',
                background: '#EEF4FF',
                color: '#1D63DC',
                fontSize: 17,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <div style={{ width: 10, height: 10, borderRadius: 99, background: '#1D63DC' }} />
                <span>Joey</span>
              </div>
              <span>1×</span>
            </div>
            <div
              style={{
                flex: 1,
                padding: '10px 12px',
                borderRadius: 12,
                border: '2px solid #C63D2F',
                background: '#FDF1EF',
                color: '#C63D2F',
                fontSize: 17,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <div style={{ width: 10, height: 10, borderRadius: 99, background: '#C63D2F' }} />
                <span>Chandler</span>
              </div>
              <span>1×</span>
            </div>
          </div>

          {/* Outcome Strip */}
          <div
            style={{
              padding: '13px 16px',
              borderRadius: 14,
              background: '#F8F7F4',
              border: '1.5px solid #DCD9D0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div
              style={{
                fontSize: 16,
                fontWeight: 700,
                color: '#157A4B',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M20 6L9 17l-5-5"
                  stroke="#157A4B"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Ready for WhatsApp</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  fontSize: 17,
                  color: '#87837A',
                  textDecoration: 'line-through',
                }}
              >
                <Rs size={14} color="#87837A" />
                <span>3,896</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', fontSize: 26, fontWeight: 800 }}>
                <Rs size={21} color="#141413" />
                <span>3,250</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
