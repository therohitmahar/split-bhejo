'use client';

import React, { useEffect, useState } from 'react';

const PEOPLE = ['Kabir', 'Aarav', 'Riya', 'Meera', 'Dev', 'Zoya'];

const FAST_CARDS = [
  {
    id: 'ff1',
    badge: '5% GST',
    badgeType: 'food',
    price: '₹890',
    title: 'Tandoori Platter',
    selected: PEOPLE,
  },
  {
    id: 'ff2',
    badge: '5% GST',
    badgeType: 'food',
    price: '₹420',
    title: 'Truffle Fries',
    selected: ['Riya', 'Meera', 'Dev', 'Zoya'],
  },
  {
    id: 'ff3',
    badge: '10% VAT',
    badgeType: 'alc',
    price: '₹1,140',
    title: 'Craft Beer ×3',
    selected: ['Kabir', 'Aarav', 'Dev'],
  },
  {
    id: 'ff4',
    badge: '5% GST',
    badgeType: 'food',
    price: '₹560',
    title: 'Dal Makhani',
    selected: PEOPLE,
  },
  {
    id: 'ff5',
    badge: 'TIP',
    badgeType: 'tip',
    price: '₹390',
    title: 'Leave a tip? (10%)',
    selected: PEOPLE,
  },
];

function SwipeHandIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M9.5 11.5V5.75a1.25 1.25 0 0 1 2.5 0V10m0 0V8.75a1.25 1.25 0 0 1 2.5 0V10.5m0 0v-.75a1.25 1.25 0 0 1 2.5 0v1.25m0 0v-.25a1.25 1.25 0 0 1 2.5 0V14.5c0 3.59-2.46 6.5-5.75 6.5h-1.5c-2.2 0-3.85-1.15-4.95-2.9l-2.1-3.35a1.2 1.2 0 0 1 .4-1.66 1.2 1.2 0 0 1 1.62.35L9.5 15.5v-4Z"
        fill="currentColor"
        stroke="var(--card-surface)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WaMiniIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.8 14.08c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.2-1.18-1.57-1.18-2.99 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2.01.89 2.15.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.26 1.63 2.04 1.12 1 2.07 1.31 2.36 1.46.29.14.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.56.34.07.12.07.7-.17 1.38Z" />
    </svg>
  );
}

const LOOP_MS = 6400;

export default function LandingDemo() {
  const [cycle, setCycle] = useState<number>(0);
  const [paused, setPaused] = useState<boolean>(false);

  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setCycle((c) => c + 1);
    }, LOOP_MS);

    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <div
      className={`exp-deck-stage${paused ? ' is-paused' : ''}`}
      onClick={() => setPaused((p) => !p)}
      role="button"
      tabIndex={0}
      aria-label={paused ? 'Resume bill split preview' : 'Pause bill split preview'}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          setPaused((p) => !p);
        }
      }}
    >
      <div className="exp-deck-stack" key={cycle}>
        {/* Base card revealed after all 6 dish cards swipe away: final 6-person WhatsApp split */}
        <div className="exp-card exp-card-final">
          <div className="exp-final-head">
            <span className="exp-final-label mono">WHO OWES WHAT</span>
            <span className="exp-final-total mono">₹3,000</span>
          </div>
          <div className="exp-wa-grid mono">
            <div className="exp-wa-row">
              <span>1. Kabir <small>VAT</small></span>
              <strong>₹820</strong>
            </div>
            <div className="exp-wa-row">
              <span>2. Aarav <small>VAT</small></span>
              <strong>₹760</strong>
            </div>
            <div className="exp-wa-row">
              <span>3. Riya</span>
              <strong>₹410</strong>
            </div>
            <div className="exp-wa-row">
              <span>4. Meera</span>
              <strong>₹360</strong>
            </div>
            <div className="exp-wa-row">
              <span>5. Dev</span>
              <strong>₹340</strong>
            </div>
            <div className="exp-wa-row">
              <span>6. Zoya</span>
              <strong>₹310</strong>
            </div>
          </div>
          <div className="exp-wa-btn">
            <WaMiniIcon />
            <span>Send on WhatsApp</span>
          </div>
        </div>

        {/* 5 pre-selected fast-forward cards (rendered bottom-to-top so ff1 is right behind Card 1) */}
        {[...FAST_CARDS].reverse().map((card, revIdx) => {
          const idx = FAST_CARDS.length - 1 - revIdx; // 0..4
          const isAlc = card.badgeType === 'alc';
          return (
            <div
              key={card.id}
              className={`exp-card exp-card-ff exp-ff-idx-${idx + 1}`}
            >
              <div className="exp-ff-top">
                <span className={`exp-pill ${card.badgeType} mono`}>{card.badge}</span>
                <span className="mono exp-ff-price">{card.price}</span>
              </div>
              <div className="exp-ff-title">{card.title}</div>
              <div className="exp-ff-people">
                {PEOPLE.map((name) => {
                  const isOn = card.selected.includes(name);
                  return (
                    <span
                      key={name}
                      className={`exp-ff-chip${isOn ? (isAlc ? ' on alc' : ' on') : ''}`}
                    >
                      {name}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Card 1: Interactive demo card where finger clicks Kabir, clicks Aarav, then swipes away */}
        <div className="exp-card exp-card-first">
          <div className="exp-ff-top">
            <span className="exp-pill alc mono">10% VAT</span>
            <span className="mono exp-ff-price">₹790</span>
          </div>
          <div className="exp-ff-title">Absolut (30 ml) ×2</div>
          <div className="exp-ff-people">
            {PEOPLE.map((name) => (
              <span
                key={name}
                className={`exp-ff-chip${
                  name === 'Kabir'
                    ? ' exp-pick-1'
                    : name === 'Aarav'
                    ? ' exp-pick-2'
                    : ''
                }`}
              >
                {name}
              </span>
            ))}
          </div>
        </div>

        {/* Animated finger: taps Kabir -> taps Aarav -> swipes Card 1 -> fades out */}
        <div className="exp-finger-hero" aria-hidden="true">
          <span className="exp-finger-dot" />
          <SwipeHandIcon />
        </div>
      </div>

      {paused && (
        <div className="exp-paused-pill mono" aria-hidden="true">
          Paused · Tap to resume
        </div>
      )}
    </div>
  );
}
