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

// 9-step synchronized story across 2 dishes -> tap Copy for WhatsApp -> Copied!
// 0: Dish 1 idle
// 1: Tap Joey on Dish 1 (blue paint blooms)
// 2: Tap Chandler on Dish 1 (terracotta mixes)
// 3: Swipe Dish 1 right -> Dish 2 rises
// 4: Dish 2 idle (Cappuccino x3)
// 5: Tap Everyone on Dish 2 (all 3 colors bloom + Shared)
// 6: Swipe Dish 2 right -> Final Split appears
// 7: Finger glides down and taps "Copy for WhatsApp" button
// 8: Button turns green "Copied" before looping
const STEP_DURATIONS = [600, 900, 900, 700, 600, 950, 700, 900, 1450];

export default function LandingDemo() {
  const [step, setStep] = useState<number>(1);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setStep(2);
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = (cur: number) => {
      timer = setTimeout(() => {
        if (document.hidden) {
          schedule(cur);
          return;
        }
        const next = (cur + 1) % STEP_DURATIONS.length;
        setStep(next);
        schedule(next);
      }, STEP_DURATIONS[cur]);
    };

    schedule(1);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  const isDish1 = step <= 3;
  const isDish2 = step >= 4 && step <= 6;
  const isSummarySpotlight = step >= 7;
  const isCopied = step === 8;

  const joeyOn = (isDish1 && step >= 1) || (isDish2 && step >= 5);
  const chandlerOn = (isDish1 && step >= 2) || (isDish2 && step >= 5);
  const rachelOn = isDish2 && step >= 5;
  const everyoneOn = isDish2 && step >= 5;
  const swiping = step === 3 || step === 6;

  // Dynamic paint-mixing card background matching real DeckView
  const activeColors: string[] = [];
  if (joeyOn) activeColors.push('#1D63DC');
  if (chandlerOn) activeColors.push('#C63D2F');
  if (rachelOn) activeColors.push('#157A4B');

  const anchors: [string, string][] = [
    ['88%', '12%'],
    ['12%', '88%'],
    ['14%', '14%'],
  ];
  const cardBg =
    activeColors.length === 0
      ? '#FDFCFA'
      : `${activeColors
          .map((c, idx) => {
            const [x, y] = anchors[idx];
            return `radial-gradient(85% 90% at ${x} ${y}, color-mix(in srgb, ${c} 44%, transparent) 0%, transparent 72%)`;
          })
          .join(', ')}, #FDFCFA`;

  // Finger position & tap state
  let fingerClass = 'demo-finger hidden';
  if (step === 1) fingerClass = 'demo-finger pos-joey tapping';
  else if (step === 2) fingerClass = 'demo-finger pos-chandler tapping';
  else if (step === 3 || step === 6) fingerClass = 'demo-finger pos-swipe';
  else if (step === 5) fingerClass = 'demo-finger pos-everyone tapping';
  else if (step === 7) fingerClass = 'demo-finger pos-copy tapping';
  else if (step === 8) fingerClass = 'demo-finger pos-copy-done';

  // Live running shares (Dish 1: ₹420 split Joey+Chandler; Dish 2: ₹780 split all 3; paid ₹1,000 after ₹200 off)
  const joeyAmt = step >= 5 ? 392 : step >= 2 ? 175 : step >= 1 ? 350 : 0;
  const chandlerAmt = step >= 5 ? 392 : step >= 2 ? 175 : 0;
  const rachelAmt = step >= 5 ? 216 : 0;

  const caption =
    step <= 2
      ? 'Tap who had Dish 1'
      : step === 3
      ? 'Swipe right for the next dish'
      : step <= 5
      ? 'Shared item? One tap for everyone'
      : step === 6
      ? 'Swipe to finish the bill'
      : step === 7
      ? 'One tap to copy the split'
      : 'Copied — paste straight in WhatsApp';

  return (
    <div className="mini-bill mini-story" aria-hidden="true">
      <div className="mini-story-head">
        <span className="mini-story-caption">{caption}</span>
        <span className="mini-story-dots">
          <span className={isDish1 ? 'on' : ''} />
          <span className={isDish2 ? 'on' : ''} />
          <span className={isSummarySpotlight ? 'on' : ''} />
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
              <span className="mini-wa-title">Split Bhejo</span>
              <span className="mini-wa-badge">Copied</span>
            </div>
            <div className="mini-wa-lines">
              <span>Paid ₹1,000 (Bill ₹1,200 · Saved ₹200)</span>
              <strong>Joey ₹392 · Chandler ₹392 · Rachel ₹216</strong>
            </div>
          </div>
        )}

        {!isSummarySpotlight ? (
          <div
            key={isDish1 ? 'demo-dish-1' : 'demo-dish-2'}
            className={`mini-deck-card${swiping ? ' swiping-right' : ''}`}
            style={{
              background: cardBg,
              borderColor:
                activeColors.length > 0
                  ? `color-mix(in srgb, ${activeColors[0]} 40%, rgba(20,20,19,0.18))`
                  : 'rgba(20, 20, 19, 0.14)',
            }}
          >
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

      {/* Mini Person Buttons (swaps to Copy for WhatsApp button on final screen) */}
      <div className="mini-deck-controls-slot">
        {!isSummarySpotlight ? (
          <div className="mini-deck-people-row">
            <span className={`mini-deck-person${joeyOn ? ' on-blue' : ''}`}>
              <span className="person-dot" style={{ background: '#1D63DC', width: 7, height: 7 }} />
              Joey
            </span>
            <span className={`mini-deck-person${chandlerOn ? ' on-red' : ''}`}>
              <span className="person-dot" style={{ background: '#C63D2F', width: 7, height: 7 }} />
              Chandler
            </span>
            <span className={`mini-deck-person${rachelOn ? ' on-green' : ''}`}>
              <span className="person-dot" style={{ background: '#157A4B', width: 7, height: 7 }} />
              Rachel
            </span>
            <span className={`mini-deck-everyone${everyoneOn ? ' on' : ''}`}>
              All
            </span>
          </div>
        ) : (
          <div className={`mini-wa-copy-btn${isCopied ? ' copied' : ''}`}>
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

      {/* Animated pointing finger synced to step */}
      <div className={fingerClass}>
        <PointerHandIcon />
      </div>

      {/* Live running outcome strip */}
      <div className={`mini-outcome-bar${isSummarySpotlight ? ' spotlight' : ''}`}>
        <div className="mini-outcome-top">
          <div className="mini-bill-totals">
            <span className="mini-strike">₹1,200</span>
            <span className="mini-paid">₹1,000</span>
          </div>
          <span className="mini-stamp">Saved ₹200</span>
        </div>
        <div className="mini-outcome-pills">
          <span>
            Joey <strong>₹{joeyAmt}</strong>
          </span>
          <span>
            Chandler <strong>₹{chandlerAmt}</strong>
          </span>
          <span>
            Rachel <strong>₹{rachelAmt}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
