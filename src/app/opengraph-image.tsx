import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const alt =
  'Split Bhejo — Snap the bill. Send the split. Isolate alcohol VAT from food GST, scale Dineout offers, and share on WhatsApp.';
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
      width={Math.round(size * 0.66)}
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
  { name: 'Absolut (30 ml) ×2', price: '790', vat: true },
  { name: 'Tandoori Platter', price: '580', vat: false },
  { name: 'Dal Makhani', price: '420', vat: false },
];

const SPLITS = [
  { name: 'Kabir', note: '+ VAT', amount: '1,020', dot: '#FAC4D7' },
  { name: 'Aarav', note: '+ VAT', amount: '860', dot: '#60A5FA' },
  { name: 'Riya', note: 'Veg', amount: '410', dot: '#34D399' },
  { name: 'Meera', note: 'Veg', amount: '310', dot: '#FBBF24' },
];

function ReceiptTeeth({ width = 468, teeth = 26 }: { width?: number; teeth?: number }) {
  const step = width / teeth;
  const points: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const x1 = (i * step).toFixed(1);
    const xm = ((i + 0.5) * step).toFixed(1);
    const x2 = ((i + 1) * step).toFixed(1);
    points.push(`${x1},10 ${xm},0 ${x2},10`);
  }
  return (
    <svg width={width} height={10} viewBox={`0 0 ${width} 10`} fill="none">
      <polygon points={`0,10 ${points.join(' ')} ${width},10`} fill="#173E30" />
    </svg>
  );
}

export default async function OpenGraphImage() {
  const fontsDir = path.join(process.cwd(), 'src', 'app', 'fonts');
  const [markBuffer, spaceBold, dmMedium, dmBold, monoBold] = await Promise.all([
    readFile(path.join(process.cwd(), 'public', 'brand-mark.png')),
    readFile(path.join(fontsDir, 'SpaceGrotesk-Bold.ttf')),
    readFile(path.join(fontsDir, 'DMSans-Medium.ttf')),
    readFile(path.join(fontsDir, 'DMSans-Bold.ttf')),
    readFile(path.join(fontsDir, 'JetBrainsMono-Bold.ttf')),
  ]);

  const markSrc = `data:image/png;base64,${markBuffer.toString('base64')}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: '#070A09',
          backgroundImage:
            'radial-gradient(circle at 76% 48%, rgba(23, 62, 48, 0.58) 0%, rgba(7, 10, 9, 0) 62%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '52px 64px',
          fontFamily: 'DM Sans',
          color: '#F5F6FA',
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
              gap: 14,
              marginBottom: 30,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={markSrc}
              width={48}
              height={48}
              alt=""
              style={{
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.14)',
              }}
            />
            <div
              style={{
                fontFamily: 'Space Grotesk',
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: '-0.03em',
                color: '#F5F6FA',
              }}
            >
              Split Bhejo
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              fontFamily: 'Space Grotesk',
              fontSize: 74,
              fontWeight: 700,
              lineHeight: 0.98,
              letterSpacing: '-0.045em',
            }}
          >
            <span style={{ color: '#F5F6FA' }}>Snap the bill.</span>
            <span style={{ color: '#FAC4D7' }}>Send the split.</span>
          </div>

          <div
            style={{
              marginTop: 26,
              fontSize: 24,
              fontWeight: 500,
              lineHeight: 1.42,
              color: '#9FB0A8',
              maxWidth: 510,
            }}
          >
            Isolate alcohol VAT from 5% food GST, scale Dineout offers, and
            share on WhatsApp.
          </div>

          <div
            style={{
              marginTop: 38,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <span
              style={{
                fontFamily: 'JetBrains Mono',
                fontSize: 22,
                fontWeight: 700,
                color: '#FAC4D7',
                letterSpacing: '-0.01em',
              }}
            >
              splitbhejo.pro
            </span>
            <span style={{ color: '#45574F', fontSize: 22 }}>·</span>
            <span
              style={{
                fontSize: 20,
                fontWeight: 500,
                color: '#80948B',
              }}
            >
              Free, no login
            </span>
          </div>
        </div>

        {/* Right: Authentic Thermal POS Receipt Card */}
        <div
          style={{
            width: 468,
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 28px 64px rgba(0, 0, 0, 0.55)',
          }}
        >
          {/* Serrated thermal receipt top edge */}
          <div style={{ display: 'flex', height: 10 }}>
            <ReceiptTeeth width={468} teeth={26} />
          </div>

          {/* Forest POS Header */}
          <div
            style={{
              background: '#173E30',
              padding: '12px 22px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontFamily: 'JetBrains Mono',
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: '#B8D4C7',
            }}
          >
            <span>SPLIT BHEJO · POS SLIP</span>
            <span>4 GUESTS</span>
          </div>

          {/* Dark Receipt Body */}
          <div
            style={{
              background: '#0E1211',
              borderLeft: '1px solid rgba(255,255,255,0.1)',
              borderRight: '1px solid rgba(255,255,255,0.1)',
              padding: '18px 22px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 11,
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
                  borderRadius: 11,
                  background: '#151A18',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <span
                    style={{
                      fontSize: 17,
                      fontWeight: 700,
                      color: '#F5F6FA',
                    }}
                  >
                    {item.name}
                  </span>
                  {item.vat && (
                    <span
                      style={{
                        padding: '3px 7px',
                        borderRadius: 6,
                        fontFamily: 'JetBrains Mono',
                        fontSize: 11,
                        fontWeight: 700,
                        background: 'rgba(252, 211, 77, 0.14)',
                        border: '1px solid rgba(252, 211, 77, 0.34)',
                        color: '#FCD34D',
                      }}
                    >
                      10% VAT
                    </span>
                  )}
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    fontFamily: 'JetBrains Mono',
                    fontSize: 17,
                    fontWeight: 700,
                    color: '#E6ECE9',
                  }}
                >
                  <Rs size={13} color="#E6ECE9" />
                  <span>{item.price}</span>
                </div>
              </div>
            ))}

            {/* Fair Split Breakdown (sums to ₹2,600) */}
            <div
              style={{
                borderTop: '1px dashed rgba(255,255,255,0.16)',
                marginTop: 4,
                paddingTop: 14,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                rowGap: 10,
              }}
            >
              {SPLITS.map((person) => (
                <div
                  key={person.name}
                  style={{
                    width: 198,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 999,
                        background: person.dot,
                      }}
                    />
                    <span
                      style={{
                        fontSize: 16,
                        fontWeight: 700,
                        color: '#F5F6FA',
                      }}
                    >
                      {person.name}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        color: '#7D9087',
                      }}
                    >
                      {person.note}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      fontFamily: 'JetBrains Mono',
                      fontSize: 15,
                      fontWeight: 700,
                      color: '#E6ECE9',
                    }}
                  >
                    <Rs size={12} color="#E6ECE9" />
                    <span>{person.amount}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Forest Green Footer + Petal Pink WhatsApp CTA */}
          <div
            style={{
              background: '#122E24',
              borderBottomLeftRadius: 18,
              borderBottomRightRadius: 18,
              border: '1px solid rgba(255,255,255,0.1)',
              borderTop: '1px dashed rgba(255,255,255,0.16)',
              padding: '16px 22px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: 13,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span style={{ fontSize: 15, fontWeight: 500, color: '#9DB8AA' }}>
                  You paid
                </span>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    fontFamily: 'JetBrains Mono',
                    fontSize: 24,
                    fontWeight: 700,
                    color: '#FFFFFF',
                  }}
                >
                  <Rs size={18} color="#FFFFFF" />
                  <span>2,600</span>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  fontFamily: 'JetBrains Mono',
                  fontSize: 13,
                  fontWeight: 700,
                  color: '#E5EDAF',
                }}
              >
                <span>Saved&nbsp;</span>
                <Rs size={11} color="#E5EDAF" />
                <span>450 · Dineout</span>
              </div>
            </div>

            <div
              style={{
                background: '#FAC4D7',
                color: '#101512',
                borderRadius: 12,
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'Space Grotesk',
                fontSize: 19,
                fontWeight: 700,
                letterSpacing: '-0.01em',
              }}
            >
              Send on WhatsApp
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        {
          name: 'Space Grotesk',
          data: spaceBold,
          weight: 700,
          style: 'normal',
        },
        {
          name: 'DM Sans',
          data: dmMedium,
          weight: 500,
          style: 'normal',
        },
        {
          name: 'DM Sans',
          data: dmBold,
          weight: 700,
          style: 'normal',
        },
        {
          name: 'JetBrains Mono',
          data: monoBold,
          weight: 700,
          style: 'normal',
        },
      ],
    }
  );
}
