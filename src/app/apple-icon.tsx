import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <svg width="180" height="180" viewBox="0 0 64 64" fill="none">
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
      </div>
    ),
    { ...size }
  );
}
