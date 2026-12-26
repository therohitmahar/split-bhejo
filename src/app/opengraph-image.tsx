import { ImageResponse } from 'next/og';

export const alt = 'Split Bhejo — Pay for what you ate';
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

export default function OpenGraphImage() {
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
          padding: '64px 76px',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
          color: '#141413',
        }}
      >
        {/* Left: Brand + Headline + Subline */}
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
              marginBottom: 30,
            }}
          >
            {/* Torn-receipt brand mark */}
            <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
              <rect width="64" height="64" rx="16" fill="#141413" />
              <path
                d="M29.5 7.5L28 10.5M34.5 7.5L36 10.5"
                stroke="#E8E5DD"
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.75"
              />
              <g transform="rotate(-7 22 34)">
                <path
                  d="M12 14h16.5l-2.8 7.5 3.6 5.5-4.2 6.5 3.8 6-3.2 5.5 2 5-3.8-2.4-3.9 2.4-4-2.4L12 50V14Z"
                  fill="#FFFFFF"
                />
                <rect x="15.5" y="20.5" width="7.5" height="2.6" rx="1.3" fill="#141413" />
                <rect x="15.5" y="27" width="6.5" height="2.6" rx="1.3" fill="#1D63DC" />
                <rect x="15.5" y="33.5" width="7.5" height="2.6" rx="1.3" fill="#C63D2F" />
                <rect x="15.5" y="40" width="5" height="2.4" rx="1.2" fill="#B5B1A8" />
              </g>
              <g transform="rotate(8 43 35)">
                <path
                  d="M35.5 16H52v36l-4-2.4-4 2.4-4-2.4-3.5 2.4-2-5 3.2-5.5-3.8-6 4.2-6.5-3.6-5.5 1-7.5Z"
                  fill="#F4F3EF"
                />
                <rect x="40.5" y="22.5" width="7.5" height="2.6" rx="1.3" fill="#141413" />
                <rect x="41.5" y="29" width="6.5" height="2.6" rx="1.3" fill="#157A4B" />
                <rect x="40.5" y="35.5" width="7.5" height="2.6" rx="1.3" fill="#B4690E" />
                <rect x="42.5" y="42" width="5.5" height="2.4" rx="1.2" fill="#B5B1A8" />
              </g>
            </svg>
            <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-0.03em' }}>
              Split Bhejo
            </div>
          </div>

          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: '-0.04em',
              color: '#141413',
            }}
          >
            Pay for what you ate.
          </div>

          <div
            style={{
              marginTop: 22,
              fontSize: 25,
              lineHeight: 1.45,
              color: '#58554F',
            }}
          >
            Snap a restaurant bill, tap who ate what, and copy the split—discounts
            and taxes handled automatically.
          </div>

          <div
            style={{
              marginTop: 34,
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

        {/* Right: Crisp Thermal Receipt Preview Card */}
        <div
          style={{
            width: 430,
            background: '#FFFFFF',
            borderRadius: 20,
            border: '2px solid #141413',
            boxShadow: '0 22px 48px rgba(20, 20, 19, 0.14)',
            padding: '28px 28px 24px',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingBottom: 16,
              borderBottom: '2px dashed #E6E3DB',
              marginBottom: 14,
            }}
          >
            <div style={{ fontSize: 22, fontWeight: 700 }}>The Bill</div>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  padding: '5px 12px',
                  borderRadius: 8,
                  background: '#EAF6F0',
                  border: '1.5px solid #B9DFC9',
                  color: '#157A4B',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <span>SAVED&nbsp;</span>
                <Rs size={14} color="#157A4B" />
                <span>490</span>
              </div>
          </div>

          {/* Mini Dish Rows */}
          {[
            { name: 'Butter Chicken', price: '640', dots: ['#1D63DC', '#C63D2F'] },
            { name: 'Garlic Naan (x4)', price: '280', dots: ['#1D63DC', '#C63D2F', '#157A4B'] },
            { name: 'Drinks & Mains', price: '1,390', dots: ['#1D63DC', '#C63D2F', '#157A4B'] },
          ].map((row) => (
            <div
              key={row.name}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 0',
                borderBottom: '1px dashed #ECEAE4',
                fontSize: 20,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', gap: 4 }}>
                  {row.dots.map((c) => (
                    <div
                      key={c}
                      style={{ width: 11, height: 11, borderRadius: 99, background: c }}
                    />
                  ))}
                </div>
                <div style={{ fontWeight: 600 }}>{row.name}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', fontWeight: 700, color: '#58554F' }}>
                <Rs size={17} color="#58554F" />
                <span>{row.price}</span>
              </div>
            </div>
          ))}

          {/* Paid Totals */}
          <div
            style={{
              marginTop: 18,
              padding: '14px 16px',
              borderRadius: 12,
              background: '#F8F7F4',
              border: '1.5px solid #DCD9D0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: 17, fontWeight: 600, color: '#58554F' }}>
              What you paid
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  fontSize: 18,
                  color: '#87837A',
                  textDecoration: 'line-through',
                }}
              >
                <Rs size={15} color="#87837A" />
                <span>2,310</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', fontSize: 30, fontWeight: 800 }}>
                <Rs size={24} color="#141413" />
                <span>1,820</span>
              </div>
            </div>
          </div>

          {/* Per-person chips */}
          <div
            style={{
              marginTop: 16,
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 17,
              fontWeight: 600,
              color: '#58554F',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 10, height: 10, borderRadius: 99, background: '#1D63DC' }} />
              <span>Rohit</span>
              <span style={{ display: 'flex', alignItems: 'center', color: '#141413', fontWeight: 800 }}>
                <Rs size={15} color="#141413" />690
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 10, height: 10, borderRadius: 99, background: '#C63D2F' }} />
              <span>Aman</span>
              <span style={{ display: 'flex', alignItems: 'center', color: '#141413', fontWeight: 800 }}>
                <Rs size={15} color="#141413" />690
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 10, height: 10, borderRadius: 99, background: '#157A4B' }} />
              <span>Priya</span>
              <span style={{ display: 'flex', alignItems: 'center', color: '#141413', fontWeight: 800 }}>
                <Rs size={15} color="#141413" />440
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
