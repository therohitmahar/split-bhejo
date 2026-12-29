'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatINR } from '@/lib/split';

interface PaidAmountStepProps {
  billTotal: number;
  itemCount: number;
  initialDraft: string;
  onDraftChange: (val: string) => void;
  onBack: () => void;
  onConfirm: (amount: number) => void;
}

interface ConfettiPiece {
  id: number;
  tx: number;
  ty: number;
  rot: number;
  color: string;
  w: number;
  h: number;
  delay: number;
}

const CONFETTI_COLORS = ['#FAC4D7', '#E5EDAF', '#4ADE80', '#FCD34D', '#FFFFFF', '#5EEAD4'];

function makeConfetti(): ConfettiPiece[] {
  const pieces: ConfettiPiece[] = [];
  for (let i = 0; i < 26; i++) {
    const angle = (Math.PI * 2 * i) / 26 + ((i % 3) - 1) * 0.12;
    const dist = 68 + (i % 5) * 24;
    pieces.push({
      id: i,
      tx: Math.round(Math.cos(angle) * dist),
      ty: Math.round(Math.sin(angle) * dist - 16),
      rot: ((i * 53) % 360) - 180,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      w: i % 3 === 0 ? 8 : 6,
      h: i % 2 === 0 ? 4 : 6,
      delay: (i % 4) * 22,
    });
  }
  return pieces;
}

function formatDraftWithCommas(raw: string): string {
  if (!raw) return '';
  const hasDot = raw.includes('.');
  const [intPart, decPart] = raw.split('.');
  const numInt = intPart ? Number(intPart) : 0;
  const formattedInt = intPart
    ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(numInt)
    : '0';
  if (hasDot) {
    return `${formattedInt}.${decPart ?? ''}`;
  }
  return formattedInt;
}

export default function PaidAmountStep({
  billTotal,
  itemCount,
  initialDraft,
  onDraftChange,
  onBack,
  onConfirm,
}: PaidAmountStepProps) {
  const [draft, setDraft] = useState<string>(initialDraft);
  const [hasTyped, setHasTyped] = useState<boolean>(false);
  const [phase, setPhase] = useState<'input' | 'rolling' | 'celebrating'>('input');
  const [displayRoll, setDisplayRoll] = useState<number>(billTotal);
  const confirmTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const confetti = useMemo(() => makeConfetti(), []);

  const updateDraft = useCallback(
    (next: string) => {
      setDraft(next);
      onDraftChange(next);
    },
    [onDraftChange]
  );

  const parsedPaid = parseFloat(draft);
  const effectivePaid =
    draft.trim() !== '' && Number.isFinite(parsedPaid) && parsedPaid >= 0
      ? parsedPaid
      : billTotal;

  const diff = effectivePaid - billTotal;
  const diffPct = billTotal > 0 ? (diff / billTotal) * 100 : 0;
  const isDiscounted = billTotal > 0 && diff < -0.5;
  const isSurcharge = billTotal > 0 && diff > 0.5;
  const hasChanged = Math.abs(diff) > 0.5;

  const handleKey = useCallback(
    (key: string) => {
      if (phase !== 'input') return;

      if (key === 'CLEAR') {
        setHasTyped(true);
        updateDraft('');
        return;
      }

      if (key === 'BACKSPACE') {
        if (!hasTyped) {
          // First backspace from untouched prefilled total clears to empty for fast typing
          setHasTyped(true);
          updateDraft('');
          return;
        }
        setHasTyped(true);
        updateDraft(draft.slice(0, -1));
        return;
      }

      // First digit press always auto-clears the untouched prefilled bill total
      const base = !hasTyped ? '' : draft;
      setHasTyped(true);

      if (key === '.') {
        if (base.includes('.')) return;
        updateDraft(base === '' ? '0.' : `${base}.`);
        return;
      }

      // Limit length to keep display clean (max 7 integer digits, 2 decimal places)
      const [intPart, decPart] = base.split('.');
      if (decPart !== undefined && decPart.length >= 2) return;
      if (decPart === undefined && intPart.length >= 7) return;

      const next = base === '0' ? key : `${base}${key}`;
      updateDraft(next);
    },
    [billTotal, draft, hasTyped, phase, updateDraft]
  );

  const triggerConfirm = useCallback(() => {
    if (phase !== 'input') {
      if (confirmTimerRef.current) window.clearTimeout(confirmTimerRef.current);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      onConfirm(effectivePaid);
      return;
    }

    // If paid equals the printed bill, jump straight to Split without delay
    if (!hasChanged || billTotal <= 0) {
      onConfirm(effectivePaid);
      return;
    }

    // Respect reduced motion
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      onConfirm(effectivePaid);
      return;
    }

    // District-style rolling countdown from printed bill -> actual paid
    setPhase('rolling');
    setDisplayRoll(billTotal);

    const startVal = billTotal;
    const endVal = effectivePaid;
    const duration = 640;
    const startTime = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // Fast easeOutExpo roll like District / Dineout odometer
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      setDisplayRoll(startVal + (endVal - startVal) * eased);

      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        setDisplayRoll(endVal);
        setPhase('celebrating');
        confirmTimerRef.current = window.setTimeout(() => {
          onConfirm(endVal);
        }, 1050);
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [billTotal, effectivePaid, hasChanged, onConfirm, phase]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (confirmTimerRef.current) window.clearTimeout(confirmTimerRef.current);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Desktop physical keyboard support (0-9, ., Backspace, Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleKey(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        handleKey('.');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKey('BACKSPACE');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        triggerConfirm();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKey, triggerConfirm]);

  const formattedDraft = formatDraftWithCommas(draft);
  const showBillStrike = isDiscounted || phase !== 'input';

  return (
    <div className="deck-embedded paid-keypad-screen">
      <div className="deck-progress-bar-wrap">
        <div className="deck-progress-meta">
          <span>
            <span className="deck-progress-count">
              {itemCount} / {itemCount}
            </span>{' '}
            · All dishes assigned
          </span>
        </div>
        <div className="deck-progress-track">
          <div className="deck-progress-fill" style={{ width: '100%' }} />
        </div>
      </div>

      {/* Hero Forest Card */}
      <div
        className={`deck-paid-step-card paid-hero-card${phase !== 'input' ? ' revealing' : ''}`}
        onClick={phase !== 'input' ? triggerConfirm : undefined}
      >
        <div className="deck-paid-stub paid-hero-stub">
          <h3 className="deck-paid-step-title">
            How much did you{' '}
            <span className="landing-petal-accent">actually pay?</span>
          </h3>

          {/* Printed bill line (strikes through when discounted or revealing) */}
          {billTotal > 0 && (
            <div className={`paid-bill-ref${showBillStrike ? ' struck' : ''}`}>
              <span>Printed bill</span>
              <span className="mono">{formatINR(billTotal, 0)}</span>
            </div>
          )}

          {/* Big centered hero amount + confetti burst */}
          <div className="paid-hero-amount-stage">
            {phase === 'celebrating' && isDiscounted && (
              <div className="paid-confetti-burst" aria-hidden="true">
                {confetti.map((c) => (
                  <span
                    key={c.id}
                    className="paid-confetti-piece"
                    style={
                      {
                        '--tx': `${c.tx}px`,
                        '--ty': `${c.ty}px`,
                        '--rot': `${c.rot}deg`,
                        width: `${c.w}px`,
                        height: `${c.h}px`,
                        background: c.color,
                        animationDelay: `${c.delay}ms`,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            {phase === 'input' ? (
              <div className="paid-hero-display mono" aria-live="polite">
                <span className="paid-hero-rupee">₹</span>
                <span className={`paid-hero-digits${!formattedDraft ? ' empty' : ''}`}>
                  {formattedDraft || formatDraftWithCommas(String(billTotal || 0))}
                </span>
                <span className="paid-hero-caret" aria-hidden="true" />
              </div>
            ) : (
              <div className="paid-hero-display rolling mono">
                <span className="paid-hero-digits">
                  {formatINR(Math.round(displayRoll), 0)}
                </span>
              </div>
            )}
          </div>

          {/* Live savings / status pill */}
          <div className="paid-hero-pill-row">
            {isDiscounted ? (
              <span
                className={`paid-drop-badge${phase === 'celebrating' ? ' pop' : ''}`}
              >
                {phase === 'celebrating' ? 'Saved ' : 'Saving '}
                {formatINR(Math.abs(diff), 0)} · {Math.abs(diffPct).toFixed(0)}% off
              </span>
            ) : isSurcharge ? (
              <span className="paid-drop-badge surcharge">
                +{formatINR(Math.abs(diff), 0)} · +{diffPct.toFixed(0)}%
              </span>
            ) : (
              <span className="paid-drop-badge neutral">
                Matches printed bill
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Action row + Built-in Numeric Keypad (hidden during reveal) */}
      {phase === 'input' ? (
        <div className="paid-keypad-dock">
          <div className="deck-nav-row paid-action-row">
            {hasChanged && billTotal > 0 ? (
              <button
                type="button"
                className="deck-back-btn"
                onClick={() => {
                  setHasTyped(false);
                  updateDraft(String(billTotal));
                }}
              >
                Full bill
              </button>
            ) : (
              <button
                type="button"
                className="deck-back-btn"
                onClick={onBack}
              >
                Back
              </button>
            )}
            <button
              type="button"
              className="deck-next-btn"
              onClick={triggerConfirm}
            >
              {isDiscounted ? 'Apply & see split' : 'See final split'}
            </button>
          </div>

          <div className="paid-numpad" role="group" aria-label="Numeric keypad">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'BACKSPACE'].map(
              (key) => (
                <button
                  key={key}
                  type="button"
                  className={`paid-numpad-key${key === 'BACKSPACE' ? ' action' : ''}`}
                  aria-label={key === 'BACKSPACE' ? 'Delete' : key === '.' ? 'Decimal point' : key}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleKey(key);
                  }}
                >
                  {key === 'BACKSPACE' ? (
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z" />
                      <line x1="18" y1="9" x2="12" y2="15" />
                      <line x1="12" y1="9" x2="18" y2="15" />
                    </svg>
                  ) : (
                    key
                  )}
                </button>
              )
            )}
          </div>
        </div>
      ) : (
        <div className="paid-reveal-hint">
          {phase === 'celebrating' ? 'Opening final split…' : 'Applying discount…'}
        </div>
      )}
    </div>
  );
}
