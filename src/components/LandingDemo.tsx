'use client';

import React, { useEffect, useState } from 'react';

function PointerHandIcon() {
  return (
    <svg
      width="22"
      height="24"
      viewBox="0 0 24 26"
      fill="none"
      aria-hidden="true"
    >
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

// Cause-and-effect choreography (finger arrives FIRST, THEN presses & UI reacts)
type DemoPhase =
  | 'd1-move-joey'
  | 'd1-tap-joey'
  | 'd1-move-chandler'
  | 'd1-tap-chandler'
  | 'd1-grab'
  | 'd1-swipe'
  | 'd2-move-all'
  | 'd2-tap-all'
  | 'd2-grab'
  | 'd2-swipe'
  | 's3-move-copy'
  | 's3-tap-copy'
  | 's3-hold';

const TIMELINE: { phase: DemoPhase; ms: number }[] = [
  { phase: 'd1-move-joey', ms: 460 },
  { phase: 'd1-tap-joey', ms: 560 },
  { phase: 'd1-move-chandler', ms: 420 },
  { phase: 'd1-tap-chandler', ms: 580 },
  { phase: 'd1-grab', ms: 340 },
  { phase: 'd1-swipe', ms: 560 },
  { phase: 'd2-move-all', ms: 440 },
  { phase: 'd2-tap-all', ms: 620 },
  { phase: 'd2-grab', ms: 340 },
  { phase: 'd2-swipe', ms: 560 },
  { phase: 's3-move-copy', ms: 460 },
  { phase: 's3-tap-copy', ms: 440 },
  { phase: 's3-hold', ms: 1500 },
];

export default function LandingDemo() {
  const [idx, setIdx] = useState<number>(0);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setIdx(3); // Static dish 1 with Joey + Chandler mixed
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

  const isDish1 = phase.startsWith('d1-');
  const isDish2 = phase.startsWith('d2-');
  const isSummary = phase.startsWith('s3-');

  const joeyOn =
    (isDish1 && phase !== 'd1-move-joey') ||
    (isDish2 && phase !== 'd2-move-all');
  const chandlerOn =
    (isDish1 &&
      (phase === 'd1-tap-chandler' ||
        phase === 'd1-grab' ||
        phase === 'd1-swipe')) ||
    (isDish2 && phase !== 'd2-move-all');
  const rachelOn = isDish2 && phase !== 'd2-move-all';
  const everyoneOn = isDish2 && phase !== 'd2-move-all';
  const swiping = phase === 'd1-swipe' || phase === 'd2-swipe';
  const isCopied = phase === 's3-tap-copy' || phase === 's3-hold';

  // Directional watercolor drops matching DeckView in both Light & Dark mode
  const demoPeople = [
    {
      id: 'joey',
      on: joeyOn,
      color: '#2563EB',
      wash: '#C7DFFE',
      darkWash: '#1E2D4D',
      ox: '15%',
      oy: '100%',
    },
    {
      id: 'chandler',
      on: chandlerOn,
      color: '#E11D48',
      wash: '#FECDD6',
      darkWash: '#451E28',
      ox: '50%',
      oy: '100%',
    },
    {
      id: 'rachel',
      on: rachelOn,
      color: '#0D9488',
      wash: '#B2F5EA',
      darkWash: '#173534',
      ox: '85%',
      oy: '100%',
    },
  ];
  const activeDemoIds = demoPeople.filter((p) => p.on).map((p) => p.id);
  const totalActiveDemo = activeDemoIds.length;

  // Exact cause-and-effect finger pose
  let fingerClass = 'demo-finger hidden';
  if (phase === 'd1-move-joey') fingerClass = 'demo-finger pos-joey';
  else if (phase === 'd1-tap-joey') fingerClass = 'demo-finger pos-joey pressed';
  else if (phase === 'd1-move-chandler') fingerClass = 'demo-finger pos-chandler';
  else if (phase === 'd1-tap-chandler') fingerClass = 'demo-finger pos-chandler pressed';
  else if (phase === 'd1-grab' || phase === 'd2-grab') fingerClass = 'demo-finger pos-grab pressed';
  else if (phase === 'd1-swipe' || phase === 'd2-swipe') fingerClass = 'demo-finger pos-swipe pressed';
  else if (phase === 'd2-move-all') fingerClass = 'demo-finger pos-everyone';
  else if (phase === 'd2-tap-all') fingerClass = 'demo-finger pos-everyone pressed';
  else if (phase === 's3-move-copy') fingerClass = 'demo-finger pos-copy';
  else if (phase === 's3-tap-copy') fingerClass = 'demo-finger pos-copy pressed';
  else if (phase === 's3-hold') fingerClass = 'demo-finger pos-copy-done';

  const caption = isDish1
    ? phase === 'd1-grab' || phase === 'd1-swipe'
      ? 'Swipe right for the next dish'
      : 'Tap who had Dish 1'
    : isDish2
    ? phase === 'd2-grab' || phase === 'd2-swipe'
      ? 'Swipe to see the final split'
      : 'Shared dish? Tap All'
    : isCopied
    ? 'Copied — paste straight in WhatsApp'
    : 'One tap to copy the discounted split';

  return (
    <div className="mini-bill mini-story" aria-hidden="true">
      <div className="mini-story-head">
        <span className="mini-story-caption">{caption}</span>
        <span className="mini-story-dots">
          <span className={isDish1 ? 'on' : ''} />
          <span className={isDish2 ? 'on' : ''} />
          <span className={isSummary ? 'on' : ''} />
        </span>
      </div>

      {/* Interactive 2-Card Deck Stage */}
      <div className="mini-deck-stage">
        {isDish1 && (
          <div className={`mini-deck-back${swiping ? ' rising' : ''}`}>
            <div className="mini-deck-card-top">
              <span className="mini-deck-tag">2 of 2</span>
            </div>
            <div className="mini-deck-card-body">
              <span className="mini-deck-dish">Cappuccino (x3)</span>
              <span className="mini-deck-price">₹780</span>
            </div>
          </div>
        )}

        {isDish2 && (
          <div className={`mini-deck-back mini-wa-back${swiping ? ' rising' : ''}`}>
            <div className="mini-wa-card-top">
              <span className="mini-wa-title">Final Split</span>
              <span className="mini-wa-badge">Saved ₹200</span>
            </div>
            <div className="mini-wa-lines">
              <span>Paid ₹1,000 (Bill ₹1,200)</span>
              <strong>Joey ₹392 · Chandler ₹392 · Rachel ₹216</strong>
            </div>
          </div>
        )}

        {!isSummary ? (
          <div
            key={isDish1 ? 'demo-dish-1' : 'demo-dish-2'}
            className={`mini-deck-card${swiping ? ' swiping-right' : ''}`}
            style={{
              borderColor:
                totalActiveDemo > 0
                  ? 'var(--card-border-active)'
                  : 'var(--card-border)',
            }}
          >
            <div className="deck-ink-canvas" aria-hidden="true">
              {demoPeople.map((p) => {
                const orderIdx = activeDemoIds.indexOf(p.id);
                const isSelected = orderIdx !== -1;
                const radius = !isSelected
                  ? '0%'
                  : orderIdx === 0
                  ? '145%'
                  : totalActiveDemo === 2
                  ? '56%'
                  : '46%';
                return (
                  <span
                    key={p.id}
                    className={`deck-ink-drop${isSelected ? ' active' : ''}`}
                    style={
                      {
                        '--ink-color': p.color,
                        '--ink-wash': p.wash,
                        '--ink-dark-wash': p.darkWash,
                        '--ink-ox': p.ox,
                        '--ink-oy': p.oy,
                        '--ink-radius': radius,
                        zIndex: isSelected ? orderIdx + 1 : 0,
                      } as React.CSSProperties
                    }
                  />
                );
              })}
            </div>
            <div className="mini-deck-card-top">
              <span className="mini-deck-tag">{isDish1 ? '1 of 2' : '2 of 2'}</span>
              {everyoneOn ? (
                <span className="mini-deck-shared-pill">Shared</span>
              ) : swiping ? (
                <span className="mini-deck-swipe-tag show">Next</span>
              ) : null}
            </div>
            <div className="mini-deck-card-body">
              <span className="mini-deck-dish">
                {isDish1 ? 'Meatball Sub' : 'Cappuccino (x3)'}
              </span>
              <span className="mini-deck-price">
                {isDish1 ? '₹420' : '₹780'}
              </span>
            </div>
          </div>
        ) : (
          <div className="mini-wa-card">
            <div className="mini-wa-card-top">
              <span className="mini-wa-title">Final Split</span>
              <span className="mini-wa-badge">
                {isCopied ? (
                  <>
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Copied
                  </>
                ) : (
                  'Saved ₹200'
                )}
              </span>
            </div>
            <div className="mini-wa-lines">
              <span>Paid ₹1,000 (Bill ₹1,200)</span>
              <strong>Joey ₹392 · Chandler ₹392 · Rachel ₹216</strong>
            </div>
          </div>
        )}
      </div>

      {/* Controls Slot: Person buttons on Dishes 1 & 2 -> Copy button on Final Split */}
      <div className="mini-deck-controls-slot">
        {!isSummary ? (
          <div className="mini-deck-people-row">
            <span className={`mini-deck-person${joeyOn ? ' on-blue' : ''}`}>
              Joey
            </span>
            <span className={`mini-deck-person${chandlerOn ? ' on-red' : ''}`}>
              Chandler
            </span>
            <span className={`mini-deck-person${rachelOn ? ' on-green' : ''}`}>
              Rachel
            </span>
            <span className={`mini-deck-everyone${everyoneOn ? ' on' : ''}`}>
              All
            </span>
          </div>
        ) : (
          <div
            className={`mini-wa-copy-btn${isCopied ? ' copied' : ''}${
              phase === 's3-tap-copy' ? ' pressing' : ''
            }`}
          >
            {isCopied ? (
              <>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Copied for WhatsApp</span>
              </>
            ) : (
              <span>Copy for WhatsApp</span>
            )}
          </div>
        )}
      </div>

      {/* Synchronized Pointing Finger */}
      <div className={fingerClass}>
        <PointerHandIcon />
      </div>
    </div>
  );
}
