'use client';

import React, { useEffect, useState } from 'react';

function PointerHandIcon() {
  return (
    <svg width="22" height="24" viewBox="0 0 24 26" fill="none" aria-hidden="true">
      <path
        d="M9.2 13.5V4.4a1.7 1.7 0 1 1 3.4 0v6.4l1-.3a1.7 1.7 0 0 1 2.2 1.1l.2.5 1-.2a1.7 1.7 0 0 1 2.1 1.4l.1.5.7-.1a1.6 1.6 0 0 1 1.8 1.6v2.1c0 3.7-2.6 6.6-6.2 6.6h-2.1c-2.5 0-4.7-1.4-5.9-3.6l-2.3-4.2a1.6 1.6 0 0 1 .6-2.2 1.7 1.7 0 0 1 2.2.5l1.2 1.5Z"
        fill="#FFFFFF"
        stroke="#141413"
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function WaIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.8 14.08c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.2-1.18-1.57-1.18-2.99 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2.01.89 2.15.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.26 1.63 2.04 1.12 1 2.07 1.31 2.36 1.46.29.14.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.56.34.07.12.07.7-.17 1.38Z" />
    </svg>
  );
}

type Phase =
  | 'd1-move-a'
  | 'd1-tap-a'
  | 'd1-move-m'
  | 'd1-tap-m'
  | 'd1-grab'
  | 'd1-swipe'
  | 'd2-move-a'
  | 'd2-tap-a'
  | 'd2-move-k'
  | 'd2-tap-k'
  | 'd2-grab'
  | 'd2-swipe'
  | 'paid-roll'
  | 'paid-hold'
  | 'wa-move'
  | 'wa-tap'
  | 'wa-hold';

const TIMELINE: { phase: Phase; ms: number }[] = [
  { phase: 'd1-move-a', ms: 420 },
  { phase: 'd1-tap-a', ms: 520 },
  { phase: 'd1-move-m', ms: 400 },
  { phase: 'd1-tap-m', ms: 560 },
  { phase: 'd1-grab', ms: 320 },
  { phase: 'd1-swipe', ms: 540 },
  { phase: 'd2-move-a', ms: 420 },
  { phase: 'd2-tap-a', ms: 500 },
  { phase: 'd2-move-k', ms: 400 },
  { phase: 'd2-tap-k', ms: 560 },
  { phase: 'd2-grab', ms: 320 },
  { phase: 'd2-swipe', ms: 540 },
  { phase: 'paid-roll', ms: 720 },
  { phase: 'paid-hold', ms: 1350 },
  { phase: 'wa-move', ms: 440 },
  { phase: 'wa-tap', ms: 440 },
  { phase: 'wa-hold', ms: 1650 },
];

const FRIENDS = [
  {
    id: 'a',
    name: 'Aarav',
    color: '#C83E6B',
    darkColor: '#FF5CA8',
    wash: '#FBD5E2',
    darkWash: 'rgba(255, 92, 168, 0.56)',
    ox: '18%',
  },
  {
    id: 'm',
    name: 'Meera',
    color: '#0F766E',
    darkColor: '#00F0D4',
    wash: '#C4F0E8',
    darkWash: 'rgba(0, 240, 212, 0.52)',
    ox: '50%',
  },
  {
    id: 'k',
    name: 'Kabir',
    color: '#3B63B8',
    darkColor: '#5B9BFF',
    wash: '#D2E0FA',
    darkWash: 'rgba(91, 155, 255, 0.56)',
    ox: '82%',
  },
] as const;

export default function LandingDemo() {
  const [idx, setIdx] = useState<number>(0);
  const [rollVal, setRollVal] = useState<number>(3360);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setIdx(3);
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = (cur: number) => {
      timer = setTimeout(() => {
        if (document.hidden) {
          schedule(cur);
          return;
        }
        const next = (cur + 1) % TIMELINE.length;
        setIdx(next);
        schedule(next);
      }, TIMELINE[cur].ms);
    };

    schedule(0);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  const phase = TIMELINE[idx].phase;

  useEffect(() => {
    if (phase !== 'paid-roll') return;
    const start = 4200;
    const end = 3360;
    const dur = 640;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      setRollVal(Math.round(start + (end - start) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const isD1 = phase.startsWith('d1-');
  const isD2 = phase.startsWith('d2-');
  const isPaid = phase.startsWith('paid-');
  const isWa = phase.startsWith('wa-');

  const aOn =
    (isD1 && phase !== 'd1-move-a') || (isD2 && phase !== 'd2-move-a');
  const mOn =
    isD1 &&
    (phase === 'd1-tap-m' || phase === 'd1-grab' || phase === 'd1-swipe');
  const kOn =
    isD2 &&
    (phase === 'd2-tap-k' || phase === 'd2-grab' || phase === 'd2-swipe');
  const swiping = phase === 'd1-swipe' || phase === 'd2-swipe';
  const waSent = phase === 'wa-tap' || phase === 'wa-hold';

  const activeFriends = FRIENDS.filter(
    (f) => (f.id === 'a' && aOn) || (f.id === 'm' && mOn) || (f.id === 'k' && kOn)
  );

  let fingerPos = 'lv2-finger hidden';
  if (phase === 'd1-move-a' || phase === 'd2-move-a') fingerPos = 'lv2-finger pos-a';
  else if (phase === 'd1-tap-a' || phase === 'd2-tap-a') fingerPos = 'lv2-finger pos-a pressed';
  else if (phase === 'd1-move-m') fingerPos = 'lv2-finger pos-m';
  else if (phase === 'd1-tap-m') fingerPos = 'lv2-finger pos-m pressed';
  else if (phase === 'd2-move-k') fingerPos = 'lv2-finger pos-k';
  else if (phase === 'd2-tap-k') fingerPos = 'lv2-finger pos-k pressed';
  else if (phase === 'd1-grab' || phase === 'd2-grab') fingerPos = 'lv2-finger pos-grab pressed';
  else if (phase === 'd1-swipe' || phase === 'd2-swipe') fingerPos = 'lv2-finger pos-swipe pressed';
  else if (phase === 'wa-move') fingerPos = 'lv2-finger pos-wa';
  else if (phase === 'wa-tap') fingerPos = 'lv2-finger pos-wa pressed';
  else if (phase === 'wa-hold') fingerPos = 'lv2-finger pos-wa-done';

  const stepIndex = isD1 ? 0 : isD2 ? 1 : isPaid ? 2 : 3;
  const caption = isD1
    ? phase === 'd1-grab' || phase === 'd1-swipe'
      ? 'Swipe right for the next dish'
      : 'Tap who shared food (5% GST)'
    : isD2
      ? phase === 'd2-grab' || phase === 'd2-swipe'
        ? 'Alcohol VAT only goes to drinkers'
        : 'Tap who had drinks (10% VAT)'
      : isPaid
        ? 'Enter actual paid — offers scale fairly'
        : waSent
          ? 'Sent to the group chat'
          : 'Send the itemized split on WhatsApp';

  return (
    <div className="lv2-demo-wrap" aria-hidden="true">
      <div className="lv2-pips">
        {[0, 1, 2, 3].map((s) => (
          <span
            key={s}
            className={`lv2-pip${s === stepIndex ? ' active' : s < stepIndex ? ' done' : ''}`}
          />
        ))}
      </div>

      <div className="lv2-stage">
        {(isD1 || isD2) && (
          <div
            key={isD1 ? 'dish-1' : 'dish-2'}
            className={`lv2-mini-card lv2-card-enter${swiping ? ' swiping' : ''}`}
          >
            <div className="lv2-glow">
              {activeFriends.map((f, i) => (
                <span
                  key={f.id}
                  className={`lv2-blob${i === 0 ? ' primary' : ''}`}
                  style={
                    {
                      '--bx': f.ox,
                      '--bw': f.wash,
                      '--bdw': f.darkWash,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>

            <div className="lv2-row-z lv2-dish-head">
              <span className={`lv2-badge${isD2 ? ' alc' : ''}`}>
                {isD1 ? 'FOOD · 5% GST' : 'ALCOHOL · 10% VAT'}
              </span>
              <span className="lv2-step-num mono">{isD1 ? '1 / 8' : '2 / 8'}</span>
            </div>

            <div className="lv2-row-z">
              <div className="lv2-dish-name">
                {isD1 ? 'Tandoori Platter' : 'Absolut (30 ml) ×2'}
              </div>
              <div className="lv2-dish-price mono">{isD1 ? '₹890' : '₹790'}</div>
            </div>

            <div className="lv2-row-z lv2-chips">
              {FRIENDS.map((f) => {
                const on =
                  (f.id === 'a' && aOn) ||
                  (f.id === 'm' && mOn) ||
                  (f.id === 'k' && kOn);
                return (
                  <span
                    key={f.id}
                    className={`lv2-chip${on ? ' on' : ''}`}
                    style={
                      {
                        '--cc': f.color,
                        '--cdc': f.darkColor,
                      } as React.CSSProperties
                    }
                  >
                    {f.name}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {isPaid && (
          <div className="lv2-mini-card forest">
            <div className="lv2-paid-label">How much did you actually pay?</div>
            <div className="lv2-paid-nums">
              <span className="lv2-paid-orig mono">₹4,200</span>
              <span className="lv2-paid-final mono">
                ₹{rollVal.toLocaleString('en-IN')}
              </span>
            </div>
            <span className="lv2-paid-badge mono">Saved ₹840 · 20% off</span>
          </div>
        )}

        {isWa && (
          <div className="lv2-mini-card">
            <div className="lv2-wa-head">
              <span className="lv2-wa-brand">
                <WaIcon size={14} />
                Split Bhejo
              </span>
              <span className="lv2-wa-saved mono">Saved ₹840</span>
            </div>

            <div className="lv2-wa-rows mono">
              <div className="lv2-wa-row">
                <span>• Aarav</span>
                <strong>₹1,180</strong>
              </div>
              <div className="lv2-wa-row">
                <span>
                  • Meera <span className="lv2-wa-novat">(no VAT)</span>
                </span>
                <strong>₹940</strong>
              </div>
              <div className="lv2-wa-row">
                <span>• Kabir</span>
                <strong>₹1,240</strong>
              </div>
            </div>

            <div className="lv2-wa-cta">
              <WaIcon size={14} />
              <span>{waSent ? 'Sent on WhatsApp ✓' : 'Send on WhatsApp'}</span>
            </div>
          </div>
        )}

        <span className={fingerPos}>
          <PointerHandIcon />
        </span>
      </div>

      <div className="lv2-caption">{caption}</div>
    </div>
  );
}
