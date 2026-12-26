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
          <path d="M18.2 27.5L20 38.5V50.5" stroke="#157A4B" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M45.8 27.5L44 38.5V50.5" stroke="#157A4B" strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M18.5 25.5L28.5 24l1.3 6.8-2.6 5.2 2.8 5.2-1.8 5.5 2.6 2.5 2.4-5.4-1.8-5.2 3-5.8-2.1-5.4 1.3-3.4L45.5 25.5l-1.8 13V52l-3.1-2.3-3.1 2.3-3.1-2.3-3.1 2.3-3.1-2.3-3.1 2.3-3.1-2.3L20.3 52V38.5l-1.8-13Z"
            fill="#FFFFFF"
          />
          <rect x="21.5" y="32" width="5.5" height="1.8" rx="0.9" fill="#141413" />
          <rect x="22" y="35.5" width="4.6" height="1.8" rx="0.9" fill="#141413" />
          <rect x="22.4" y="39" width="3.5" height="1.8" rx="0.9" fill="#141413" />
          <rect x="22.8" y="45" width="5.8" height="1.9" rx="0.95" fill="#141413" />
          <path
            d="M8.5 18.5l5.2-4.8c1.7-1.4 4.2-1.2 6.2.3l4.6 3.5c1.1.8 1.2 2.2.4 3.1-.8.9-2.2 1-3.3.2l-2.6-1.9 4.5 4.3c.9.9.9 2.3 0 3.2-.9.9-2.4.9-3.4 0l-3.9-3.5-2.6 1.8c-1.1.7-2.6.4-3.3-.7l-1.8-5.5Z"
            fill="#FFFFFF"
            stroke="#141413"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M55.5 18.5l-5.2-4.8c-1.7-1.4-4.2-1.2-6.2.3l-4.6 3.5c-1.1.8-1.2 2.2-.4 3.1.8.9 2.2 1 3.3.2l2.6-1.9-4.5 4.3c-.9.9-.9 2.3 0 3.2.9.9 2.4.9 3.4 0l3.9-3.5 2.6 1.8c1.1.7 2.6.4 3.3-.7l1.8-5.5Z"
            fill="#FFFFFF"
            stroke="#141413"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
