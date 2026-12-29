'use client';

import { useEffect, useRef, useState } from 'react';
import { formatINR } from '@/lib/split';

interface AnimatedINRProps {
  value: number;
  decimals?: number;
  duration?: number;
  className?: string;
}

export default function AnimatedINR({
  value,
  decimals = 0,
  duration = 340,
  className,
}: AnimatedINRProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState<number>(safeTarget);
  const fromRef = useRef<number>(safeTarget);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startVal = fromRef.current;
    const endVal = safeTarget;
    if (Math.abs(endVal - startVal) < 0.01) {
      fromRef.current = endVal;
      setDisplay(endVal);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      fromRef.current = endVal;
      setDisplay(endVal);
      return;
    }

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
      const next = startVal + (endVal - startVal) * eased;
      fromRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = endVal;
        setDisplay(endVal);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [safeTarget, duration]);

  return <span className={className}>{formatINR(display, decimals)}</span>;
}
