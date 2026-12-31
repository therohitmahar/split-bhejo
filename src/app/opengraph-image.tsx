import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const alt =
  'Split Bhejo — Skip the midnight bill math. Split 5% GST, alcohol VAT & dining offers on WhatsApp.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

function Rs({
  size = 16,
  color = 'currentColor',
}: {
  size?: number;
  color?: string;
}) {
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

const ITEMS = [
  { name: 'Absolut (30 ml) ×2', price: '700', tag: '10% VAT', vat: true },
  { name: 'Paneer Chilli', price: '420', tag: '5% GST', vat: false },
  { name: 'Tandoori Platter', price: '880', tag: '5% GST', vat: false },
];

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
          background: '#F8F7F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '54px 66px',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
          color: '#141413',
        }}
      >
        {/* Left: Brand + Headline + Subline + URL */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: 560,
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
              width={54}
              height={54}
              alt=""
              style={{ borderRadius: 13 }}
            />
            <div
              style={{
                fontSize: 34,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: '#173E30',
              }}
            >
              Split Bhejo
            </div>
          </div>

          <div
            style={{
              fontSize: 62,
              fontWeight: 800,
              lineHeight: 1.04,
              letterSpacing: '-0.04em',
              color: '#141413',
            }}
          >
            Skip the midnight bill math.
          </div>

          <div
            style={{
              marginTop: 22,
              fontSize: 24,
              lineHeight: 1.42,
              color: '#3F4A44',
            }}
          >
            Snap the bill, keep 5% GST &amp; alcohol VAT separate, adjust for
            District or Zomato offers, and send on WhatsApp.
          </div>

          <div
            style={{
              marginTop: 32,
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                padding: '10px 20px',
                borderRadius: 12,
                background: '#173E30',
                color: '#F7A6D2',
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: '-0.01em',
              }}
            >
              splitbhejo.pro
            </div>
            <div
              style={{
                padding: '10px 18px',
                borderRadius: 12,
                background: '#FFFFFF',
                border: '1.5px solid #D7D4C8',
                color: '#141413',
                fontSize: 19,
                fontWeight: 700,
              }}
            >
              Free · No login
            </div>
          </div>
        </div>

        {/* Right: Receipt + GST/VAT + Offer + WhatsApp Card */}
        <div
          style={{
            width: 468,
            background: '#FFFFFF',
            borderRadius: 24,
            border: '2px solid #D7D4C8',
            boxShadow: '0 24px 52px rgba(23, 62, 48, 0.14)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Header */}
          <div
            style={{
              background: '#F3F1E7',
              borderBottom: '1.5px solid #E2DFD5',
              padding: '14px 22px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: '0.04em',
              color: '#3F4A44',
            }}
          >
            <span>TABLE 04 · 6 FRIENDS</span>
            <span>5% GST · 10% VAT</span>
          </div>

          {/* Items + Split Preview */}
          <div
            style={{
              padding: '18px 22px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {ITEMS.map((item) => (
              <div
                key={item.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: '#F8F7F0',
                  border: '1.5px solid #E2DFD5',
                }}
              >
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 700,
                    color: '#141413',
                  }}
                >
                  {item.name}
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      fontSize: 18,
                      fontWeight: 700,
                      color: '#141413',
                    }}
                  >
                    <Rs size={14} color="#141413" />
                    <span>{item.price}</span>
                  </div>
                  <div
                    style={{
                      padding: '4px 9px',
                      borderRadius: 7,
                      fontSize: 13,
                      fontWeight: 700,
                      background: item.vat ? '#FEF3C7' : '#E6F2EC',
                      border: item.vat
                        ? '1.5px solid #D97706'
                        : '1.5px solid #173E30',
                      color: item.vat ? '#92400E' : '#173E30',
                    }}
                  >
                    {item.tag}
                  </div>
                </div>
              </div>
            ))}

            {/* Compact split preview strip */}
            <div
              style={{
                borderTop: '1.5px dashed #E2DFD5',
                marginTop: 4,
                paddingTop: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                fontSize: 16,
                fontWeight: 700,
                color: '#141413',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: 196, justifyContent: 'space-between' }}>
                  <span style={{ color: '#3F4A44' }}>Rohan</span>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <Rs size={13} color="#141413" />
                    <span>820</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', width: 196, justifyContent: 'space-between' }}>
                  <span style={{ color: '#3F4A44' }}>Sneha</span>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <Rs size={13} color="#141413" />
                    <span>410</span>
                  </div>
                </div>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', width: 196, justifyContent: 'space-between' }}>
                  <span style={{ color: '#3F4A44' }}>Ankit</span>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <Rs size={13} color="#141413" />
                    <span>760</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', width: 196, justifyContent: 'space-between' }}>
                  <span style={{ color: '#3F4A44' }}>Neha</span>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <Rs size={13} color="#141413" />
                    <span>310</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Forest Green Footer */}
          <div
            style={{
              background: '#173E30',
              padding: '18px 22px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    fontSize: 18,
                    fontWeight: 700,
                    color: '#B7CFC0',
                    textDecoration: 'line-through',
                  }}
                >
                  <Rs size={14} color="#B7CFC0" />
                  <span>3,750</span>
                </div>
                <span style={{ fontSize: 18, color: '#E5EDAF', fontWeight: 700 }}>
                  →
                </span>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    fontSize: 28,
                    fontWeight: 800,
                    color: '#FFF9ED',
                  }}
                >
                  <Rs size={22} color="#FFF9ED" />
                  <span>3,000</span>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: 'rgba(229, 237, 175, 0.18)',
                  border: '1.5px solid #E5EDAF',
                  color: '#E5EDAF',
                  fontSize: 14,
                  fontWeight: 700,
                }}
              >
                <span>20% off · Saved&nbsp;</span>
                <Rs size={12} color="#E5EDAF" />
                <span>750</span>
              </div>
            </div>

            <div
              style={{
                background: '#F7A6D2',
                color: '#143528',
                borderRadius: 12,
                padding: '11px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 19,
                fontWeight: 800,
              }}
            >
              Send on WhatsApp
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
