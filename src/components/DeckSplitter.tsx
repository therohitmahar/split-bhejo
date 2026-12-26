'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import BrandMark from '@/components/BrandMark';
import {
  BillItem,
  computeSplit,
  formatINR,
  Person,
  PERSON_COLORS,
  tintForColor,
} from '@/lib/split';
import { scanReceiptPhotos } from '@/lib/ocr-client';
import { playCardSwipeSound } from '@/lib/sound';
import '@/app/deck/deck.css';

const DRAFT_KEY = 'tab_current_draft_v1';

const SAMPLE_PEOPLE: Person[] = [
  { id: 'p1', name: 'Rachel', color: PERSON_COLORS[0] },
  { id: 'p2', name: 'Monica', color: PERSON_COLORS[1] },
  { id: 'p3', name: 'Phoebe', color: PERSON_COLORS[2] },
  { id: 'p4', name: 'Joey', color: PERSON_COLORS[3] },
  { id: 'p5', name: 'Chandler', color: PERSON_COLORS[4] },
  { id: 'p6', name: 'Ross', color: PERSON_COLORS[5] },
];

const SAMPLE_ITEMS: BillItem[] = [
  { id: 's1', name: 'Central Perk Cappuccino (x3)', price: 780, taxPct: 5, shares: {} },
  { id: 's2', name: 'Joey’s Meatball Sub', price: 420, taxPct: 5, shares: {} },
  { id: 's3', name: 'Blueberry Muffins (x4)', price: 640, taxPct: 5, shares: {} },
  { id: 's4', name: 'Moist Maker Sandwich', price: 390, taxPct: 5, shares: {} },
  { id: 's5', name: 'Phoebe’s Chamomile Tea', price: 220, taxPct: 5, shares: {} },
  { id: 's6', name: 'Mama’s Little Bakery Cheesecake (x2)', price: 720, taxPct: 5, shares: {} },
  { id: 's7', name: 'Iced Caramel Latte (x2)', price: 540, taxPct: 5, shares: {} },
];

function capitalizeFirst(s: string) {
  const trimmed = s.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : '';
}

function PointerHandIcon() {
  return (
    <svg
      width="24"
      height="26"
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

const PAINT_ANCHORS: [string, string][] = [
  ['88%', '12%'],
  ['12%', '88%'],
  ['14%', '14%'],
  ['88%', '86%'],
  ['50%', '8%'],
  ['50%', '92%'],
];

function getCardOwnershipStyle(
  activePeople: Person[],
  allSelected: boolean
): React.CSSProperties {
  if (activePeople.length === 0) {
    return {
      background: '#FDFCFA',
      borderColor: 'rgba(20, 20, 19, 0.14)',
    };
  }

  const strength =
    activePeople.length === 1
      ? 50
      : activePeople.length === 2
      ? 48
      : activePeople.length === 3
      ? 44
      : 40;

  const layers = activePeople.slice(0, PAINT_ANCHORS.length).map((p, idx) => {
    const [x, y] = PAINT_ANCHORS[idx];
    return `radial-gradient(85% 85% at ${x} ${y}, color-mix(in srgb, ${p.color} ${strength}%, transparent) 0%, color-mix(in srgb, ${p.color} ${Math.round(
      strength * 0.36
    )}%, transparent) 44%, transparent 76%)`;
  });

  return {
    background: `${layers.join(', ')}, #FDFCFA`,
    borderColor: allSelected
      ? 'rgba(21, 122, 75, 0.55)'
      : `color-mix(in srgb, ${activePeople[0].color} 45%, rgba(20, 20, 19, 0.2))`,
  };
}

export default function DeckSplitter() {
  const [people, setPeople] = useState<Person[]>(SAMPLE_PEOPLE);
  const [items, setItems] = useState<BillItem[]>([]);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'deck' | 'list' | 'done'>('deck');
  const [scanning, setScanning] = useState<boolean>(false);
  const [toast, setToast] = useState<string>('');

  // Touch / Mouse angled card-stack swipe state
  const [dragX, setDragX] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [flyDir, setFlyDir] = useState<'next' | 'prev' | null>(null);
  const [cardShake, setCardShake] = useState<boolean>(false);
  const [hasPickedOnce, setHasPickedOnce] = useState<boolean>(false);
  const [forceNameFinger, setForceNameFinger] = useState<boolean>(false);
  const [hasSwipedOnce, setHasSwipedOnce] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const setDeckPage = (
    nextMode: 'deck' | 'list' | 'done',
    skipHistory = false
  ) => {
    setViewMode(nextMode);
    if (skipHistory || typeof window === 'undefined') return;
    const qp = nextMode === 'done' ? 'split' : nextMode;
    const url = new URL(window.location.href);
    if (url.searchParams.get('page') === qp) return;
    url.searchParams.set('page', qp);
    window.history.pushState({ page: qp }, '', url.pathname + url.search);
  };

  // Load existing draft and ?page= query on mount + listen for Back/Forward
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (Array.isArray(d.people) && d.people.length > 0) setPeople(d.people);
        if (Array.isArray(d.items) && d.items.length > 0) {
          setItems(d.items);
          setPaidAmount(typeof d.paidAmount === 'number' ? d.paidAmount : 0);
        }
      }
    } catch {
      // Ignore corrupt storage
    }

    const syncFromUrl = () => {
      const qp = new URLSearchParams(window.location.search).get('page');
      if (qp === 'list') setViewMode('list');
      else if (qp === 'split') setViewMode('done');
      else setViewMode('deck');
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2000);
  };

  const calc = useMemo(
    () => computeSplit(people, items, paidAmount),
    [people, items, paidAmount]
  );

  const currentItem = items[currentIdx] ?? null;
  const assignedCount = useMemo(
    () => items.filter((it) => Object.values(it.shares).some((v) => v > 0)).length,
    [items]
  );
  const unassignedIndices = useMemo(
    () =>
      items
        .map((it, idx) =>
          Object.values(it.shares).some((v) => v > 0) ? -1 : idx
        )
        .filter((idx) => idx >= 0),
    [items]
  );

  // Detect multi-quantity items like "Havana Club (30 ml) (x4)"
  const expectedUnits = useMemo(() => {
    if (!currentItem) return 1;
    const match = currentItem.name.match(/\(x(\d+)\)\s*$/i);
    return match ? Math.max(1, parseInt(match[1], 10)) : 1;
  }, [currentItem]);

  const assignedUnits = useMemo(() => {
    if (!currentItem) return 0;
    return Object.values(currentItem.shares).reduce((sum, v) => sum + (v || 0), 0);
  }, [currentItem]);

  const loadSampleBill = () => {
    setPeople(SAMPLE_PEOPLE.map((p) => ({ ...p })));
    setItems(SAMPLE_ITEMS.map((it) => ({ ...it, shares: {} })));
    setPaidAmount(3250); // Discounted from ~3,896 with 5% tax
    setCurrentIdx(0);
    setDeckPage('deck');
  };

  const handleUpload = async (fileList: FileList) => {
    const files = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, 4);
    if (!files.length) return;
    setScanning(true);
    try {
      const res = await scanReceiptPhotos(files, () => {});
      if (res.items.length > 0) {
        const nextItems: BillItem[] = res.items.map((e, idx) => ({
          id: `d${Date.now()}_${idx}`,
          name: capitalizeFirst(e.name),
          price: e.price,
          taxPct: e.taxPct ?? 0,
          shares: {},
        }));
        const sum = Math.round(nextItems.reduce((s, i) => s + i.price, 0));
        setItems(nextItems);
        setPaidAmount(
          res.printedTotal && res.printedTotal > 0 ? Math.round(res.printedTotal) : sum
        );
        setCurrentIdx(0);
        setViewMode('deck');
      } else {
        showToast("Couldn't read photo clearly — try sample bill or another shot");
      }
    } catch {
      showToast('Failed to read bill photo');
    } finally {
      setScanning(false);
    }
  };

  const togglePerson = (personId: string) => {
    if (!currentItem) return;
    setHasPickedOnce(true);
    setForceNameFinger(false);
    setItems((prev) =>
      prev.map((it, idx) => {
        if (idx !== currentIdx) return it;
        const nextShares = { ...it.shares };
        if (nextShares[personId] > 0) delete nextShares[personId];
        else nextShares[personId] = 1;
        return { ...it, shares: nextShares };
      })
    );
  };

  const adjustQty = (e: React.MouseEvent, personId: string, delta: number) => {
    e.stopPropagation();
    if (!currentItem) return;
    setItems((prev) =>
      prev.map((it, idx) => {
        if (idx !== currentIdx) return it;
        const nextShares = { ...it.shares };
        const nextVal = (nextShares[personId] || 0) + delta;
        if (nextVal <= 0) delete nextShares[personId];
        else nextShares[personId] = Math.min(20, nextVal);
        return { ...it, shares: nextShares };
      })
    );
  };

  const toggleEveryone = () => {
    if (!currentItem || flyDir) return;
    setHasPickedOnce(true);
    setForceNameFinger(false);
    const allOn = people.every((p) => (currentItem.shares[p.id] || 0) > 0);
    setItems((prev) =>
      prev.map((it, idx) => {
        if (idx !== currentIdx) return it;
        const nextShares: Record<string, number> = {};
        if (!allOn) people.forEach((p) => (nextShares[p.id] = 1));
        return { ...it, shares: nextShares };
      })
    );
    // Auto-advance to the next card after brief visual confirmation
    if (!allOn) {
      setTimeout(() => {
        goNextRef.current(true);
      }, 240);
    }
  };

  const hasSelection = useMemo(() => {
    if (!currentItem) return false;
    return Object.values(currentItem.shares).some((v) => v > 0);
  }, [currentItem]);

  const triggerBlockedShake = () => {
    setCardShake(false);
    requestAnimationFrame(() => setCardShake(true));
    setTimeout(() => setCardShake(false), 380);
    setForceNameFinger(true);
    showToast('Pick who had this dish first');
  };

  const goNextRef = useRef<(allowEmpty?: boolean) => void>(() => {});

  const goNext = (allowEmpty = false) => {
    if (flyDir) return;
    if (!allowEmpty && !hasSelection) {
      triggerBlockedShake();
      return;
    }
    setForceNameFinger(false);
    setDragX(0);
    setFlyDir('next');
    playCardSwipeSound('next');
    setTimeout(() => {
      setFlyDir(null);
      if (currentIdx + 1 >= items.length) {
        setDeckPage('done');
      } else {
        setCurrentIdx((i) => i + 1);
      }
    }, 220);
  };
  goNextRef.current = goNext;

  const goPrev = () => {
    if (flyDir || currentIdx <= 0) return;
    setForceNameFinger(false);
    setDragX(0);
    setFlyDir('prev');
    playCardSwipeSound('prev');
    setTimeout(() => {
      setFlyDir(null);
      setCurrentIdx((i) => Math.max(0, i - 1));
    }, 220);
  };

  // Keyboard shortcuts (Left/Right arrows + Enter)
  useEffect(() => {
    if (viewMode !== 'deck' || items.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onPointerDown = (e: React.PointerEvent) => {
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !dragStartRef.current) return;
    const rawDx = e.clientX - dragStartRef.current.x;
    // Swipe RIGHT = Next (resist if no person chosen yet); Swipe LEFT = Back (resist on card 0)
    if (rawDx > 0 && !hasSelection) {
      setDragX(Math.min(28, rawDx * 0.22));
    } else if (rawDx < 0 && currentIdx === 0) {
      setDragX(Math.max(-28, rawDx * 0.22));
    } else {
      setDragX(rawDx);
    }
  };

  const onPointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    dragStartRef.current = null;
    if (dragX > 70 && hasSelection) {
      setHasSwipedOnce(true);
      goNext();
    } else if (dragX >= 18 && !hasSelection) {
      setDragX(0);
      triggerBlockedShake();
    } else if (dragX < -70 && currentIdx > 0) {
      setHasSwipedOnce(true);
      goPrev();
    } else {
      setDragX(0);
    }
  };

  const handleCopy = async () => {
    const active = calc.results.filter((r) => r.raw > 0);
    if (!active.length) return;
    const summary = [
      '*Split Bhejo*',
      `Paid ${formatINR(calc.paid, 0)}`,
      ...active.map((r) => `${r.person.name}: ${formatINR(r.final, 0)}`),
    ].join('\n');
    const breakdown = [
      '*Breakdown*',
      ...active.map(
        (r) =>
          `${r.person.name}: ${r.items
            .map((i) => i.itemName)
            .join(', ')}`
      ),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(`${summary}\n\n${breakdown}`);
      showToast('Copied split for WhatsApp');
    } catch {
      showToast('Could not copy');
    }
  };

  const allSelected =
    !!currentItem && people.every((p) => (currentItem.shares[p.id] || 0) > 0);

  const prevItem = currentIdx > 0 ? items[currentIdx - 1] : null;
  const nextItem = items[currentIdx + 1] ?? null;

  const activePeopleOnCurrent = currentItem
    ? people.filter((p) => (currentItem.shares[p.id] || 0) > 0)
    : [];
  const currentCardStyle = getCardOwnershipStyle(
    activePeopleOnCurrent,
    allSelected
  );

  const prevActivePeople = prevItem
    ? people.filter((p) => (prevItem.shares[p.id] || 0) > 0)
    : [];
  const prevAllSelected =
    !!prevItem && people.every((p) => (prevItem.shares[p.id] || 0) > 0);
  const prevCardStyle = getCardOwnershipStyle(prevActivePeople, prevAllSelected);

  const swipePeekProgress =
    flyDir === 'next'
      ? 1
      : dragX > 0 && hasSelection
      ? Math.min(1, dragX / 130)
      : 0;

  const backPullProgress =
    flyDir === 'prev'
      ? 1
      : dragX < 0 && currentIdx > 0
      ? Math.min(1, Math.abs(dragX) / 140)
      : 0;

  return (
    <div className={`deck-page${viewMode === 'deck' && items.length > 0 ? ' deck-locked-viewport' : ''}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) handleUpload(e.target.files);
          e.target.value = '';
        }}
      />

      <header className="deck-topbar">
        <Link href="/" className="deck-brand">
          <BrandMark size={26} />
          <span>Split Bhejo</span>
          <span className="deck-proto-badge">Deck Proto</span>
        </Link>

        {items.length > 0 && (
          <div className="deck-mode-toggle" role="tablist" aria-label="View mode">
            <button
              type="button"
              className={`deck-mode-btn${viewMode === 'deck' ? ' active' : ''}`}
              onClick={() => setDeckPage('deck')}
            >
              Deck
            </button>
            <button
              type="button"
              className={`deck-mode-btn${viewMode === 'list' ? ' active' : ''}`}
              onClick={() => setDeckPage('list')}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              className={`deck-mode-btn${viewMode === 'done' ? ' active' : ''}`}
              onClick={() => setDeckPage('done')}
            >
              Split
            </button>
          </div>
        )}
      </header>

      <main className="deck-shell">
        {items.length === 0 ? (
          <div className="deck-empty-card">
            <div className="deck-empty-title">Card-Deck Mode Prototype</div>
            <p className="deck-empty-sub">
              One dish at a time on top, big name buttons below. Tap who ate it, then
              swipe left or tap Next.
            </p>
            <button
              type="button"
              className="deck-next-btn"
              onClick={loadSampleBill}
            >
              Try Central Perk sample bill (6 friends)
            </button>
            <button
              type="button"
              className="deck-secondary-btn"
              disabled={scanning}
              onClick={() => fileInputRef.current?.click()}
            >
              {scanning ? 'Reading photo…' : 'Upload a real bill photo'}
            </button>
          </div>
        ) : viewMode === 'deck' && currentItem ? (
          <>
            <div className="deck-progress-bar-wrap">
              <div className="deck-progress-meta">
                <span>
                  Item <span className="deck-progress-count">{currentIdx + 1}</span> of{' '}
                  {items.length}
                </span>
                <span>{assignedCount} assigned · Swipe card ← / →</span>
              </div>
              <div className="deck-progress-track">
                <div
                  className="deck-progress-fill"
                  style={{ width: `${((currentIdx + 1) / items.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Angled Vertical Card Stack — Swipe Right = Next, Swipe Left = Return Previous */}
            <div className="deck-stage">
              {currentIdx + 2 < items.length && (
                <div className="deck-card-back deck-card-back-2" />
              )}

              {nextItem && (
                <div
                  className={`deck-card deck-card-peek${isDragging ? ' dragging' : ''}`}
                  aria-hidden="true"
                  style={{
                    background: '#FDFCFA',
                    borderColor: 'rgba(20, 20, 19, 0.12)',
                    transform: `translateY(${10 - swipePeekProgress * 10}px) scale(${
                      0.95 + swipePeekProgress * 0.05
                    })`,
                    opacity: 0.78 + swipePeekProgress * 0.22,
                  }}
                >
                  <div className="deck-card-top">
                    <span className="deck-card-index">
                      {currentIdx + 2} of {items.length}
                    </span>
                    {nextItem.taxPct ? (
                      <span className="deck-card-tax">+{nextItem.taxPct}% tax</span>
                    ) : null}
                  </div>
                  <div className="deck-card-center">
                    <div className="deck-card-name">{nextItem.name}</div>
                    <div className="deck-card-price">
                      {formatINR(nextItem.price, 0)}
                    </div>
                  </div>
                  <div className="deck-card-footer">
                    <span className="deck-unassigned-hint">
                      Tap who had this dish below
                    </span>
                  </div>
                </div>
              )}

              <div
                key={currentItem.id}
                className={`deck-card${isDragging ? ' dragging' : ''}${
                  flyDir === 'next' ? ' fly-next-right' : ''
                }${cardShake ? ' shake' : ''}${
                  !hasSwipedOnce &&
                  currentIdx === 0 &&
                  hasSelection &&
                  !isDragging &&
                  !flyDir
                    ? ' swipe-peek-right'
                    : ''
                }`}
                style={{
                  ...currentCardStyle,
                  transform:
                    flyDir === 'next'
                      ? undefined
                      : backPullProgress > 0
                      ? `translateY(${backPullProgress * 10}px) scale(${
                          1 - backPullProgress * 0.05
                        })`
                      : dragX > 0
                      ? `translateX(${dragX}px) rotate(${dragX * 0.045}deg)`
                      : undefined,
                  opacity: backPullProgress > 0 ? 1 - backPullProgress * 0.22 : 1,
                }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              >
                {dragX > 35 && hasSelection && (
                  <div className="deck-swipe-stamp">Next</div>
                )}

                <div className="deck-card-top">
                  <span className="deck-card-index">
                    {currentIdx + 1} of {items.length}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {allSelected && (
                      <span className="deck-shared-stamp">Shared</span>
                    )}
                    {expectedUnits > 1 && (
                      <span
                        className={`deck-unit-pill${
                          assignedUnits === expectedUnits ? ' matched' : ''
                        }`}
                      >
                        {assignedUnits}/{expectedUnits} qty
                      </span>
                    )}
                    {currentItem.taxPct ? (
                      <span className="deck-card-tax">
                        +{currentItem.taxPct}% tax
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="deck-card-center">
                  <div className="deck-card-name">{currentItem.name}</div>
                  <div className="deck-card-price">
                    {formatINR(currentItem.price, 0)}
                  </div>
                </div>

                <div className="deck-card-footer">
                  {activePeopleOnCurrent.length > 0 ? (
                    <div className="deck-assigned-pills">
                      {activePeopleOnCurrent.map((p) => {
                        const qty = currentItem.shares[p.id];
                        return (
                          <span
                            key={p.id}
                            className="deck-assigned-pill"
                            style={{ background: p.color }}
                          >
                            {p.name}
                            {qty > 1 ? ` ×${qty}` : ''}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="deck-unassigned-hint">
                      Tap who had this dish below
                    </span>
                  )}
                  {!hasSwipedOnce && currentIdx === 0 && (
                    <span
                      className={`deck-swipe-cue${hasSelection ? ' active' : ''}`}
                      aria-hidden="true"
                    >
                      <span>
                        {hasSelection ? 'Swipe right' : 'Pick a name to swipe'}
                      </span>
                      <svg
                        className="deck-swipe-cue-arrow"
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M5 12h14" />
                        <path d="m12 5 7 7-7 7" />
                      </svg>
                    </span>
                  )}
                </div>
              </div>

              {/* Previous card gliding smoothly back in from the right when swiping left / tapping Back */}
              {prevItem && (
                <div
                  className={`deck-card deck-card-returning${
                    isDragging ? ' dragging' : ''
                  }`}
                  aria-hidden="true"
                  style={{
                    ...prevCardStyle,
                    transform: `translateX(${
                      (1 - backPullProgress) * 115
                    }%) rotate(${(1 - backPullProgress) * 9}deg)`,
                    opacity:
                      backPullProgress > 0 ? 0.25 + backPullProgress * 0.75 : 0,
                  }}
                >
                  <div className="deck-card-top">
                    <span className="deck-card-index">
                      {currentIdx} of {items.length}
                    </span>
                    {prevAllSelected && (
                      <span className="deck-shared-stamp">Shared</span>
                    )}
                  </div>
                  <div className="deck-card-center">
                    <div className="deck-card-name">{prevItem.name}</div>
                    <div className="deck-card-price">
                      {formatINR(prevItem.price, 0)}
                    </div>
                  </div>
                  <div className="deck-card-footer">
                    <div className="deck-assigned-pills">
                      {prevActivePeople.map((p) => {
                        const qty = prevItem.shares[p.id];
                        return (
                          <span
                            key={p.id}
                            className="deck-assigned-pill"
                            style={{ background: p.color }}
                          >
                            {p.name}
                            {qty > 1 ? ` ×${qty}` : ''}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Thumb-Zone Person Pad */}
            <div className="deck-pad-head">
              <span className="deck-pad-label">Who ate this?</span>
              <button
                type="button"
                className={`deck-everyone-btn${allSelected ? ' active' : ''}`}
                onClick={toggleEveryone}
              >
                {allSelected && (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
                <span>{allSelected ? 'Everyone' : 'Everyone shared'}</span>
              </button>
            </div>

            <div
              className={`deck-people-grid${people.length >= 7 ? ' compact' : ''}`}
            >
              {people.map((p, idx) => {
                const qty = currentItem.shares[p.id] || 0;
                const isSelected = qty > 0;
                const softTint = tintForColor(p.color);
                const showNameFinger =
                  idx === 0 &&
                  !hasSelection &&
                  (forceNameFinger || (!hasPickedOnce && currentIdx === 0));
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`deck-person-tile${isSelected ? ' selected' : ''}${
                      showNameFinger ? ' finger-target' : ''
                    }`}
                    style={
                      isSelected
                        ? {
                            borderColor: p.color,
                            background: `linear-gradient(135deg, ${softTint} 0%, #FFFFFF 100%)`,
                            boxShadow: `0 6px 16px ${p.color}24`,
                          }
                        : {
                            borderColor: `${p.color}38`,
                            background: `linear-gradient(135deg, #FFFFFF 45%, ${softTint} 100%)`,
                          }
                    }
                    onClick={() => togglePerson(p.id)}
                  >
                    <span className="deck-person-left">
                      <span
                        className="person-dot"
                        style={{
                          background: p.color,
                          width: 9,
                          height: 9,
                        }}
                      />
                      <span
                        className="deck-person-name"
                        style={{ color: isSelected ? p.color : 'var(--ink)' }}
                      >
                        {p.name}
                      </span>
                    </span>

                    {showNameFinger && (
                      <>
                        <span className="deck-name-ripple" aria-hidden="true" />
                        <span className="deck-name-finger" aria-hidden="true">
                          <PointerHandIcon />
                        </span>
                      </>
                    )}

                    {isSelected && (
                      <span
                        className="deck-qty-stepper"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span
                          role="button"
                          tabIndex={0}
                          className="deck-qty-step-btn"
                          aria-label={`Decrease quantity for ${p.name}`}
                          onClick={(e) => adjustQty(e, p.id, -1)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              adjustQty(e as unknown as React.MouseEvent, p.id, -1);
                            }
                          }}
                        >
                          −
                        </span>
                        <span className="deck-qty-val" style={{ color: p.color }}>
                          {qty}×
                        </span>
                        <span
                          role="button"
                          tabIndex={0}
                          className="deck-qty-step-btn"
                          style={{
                            background: p.color,
                            color: '#ffffff',
                            borderColor: p.color,
                          }}
                          aria-label={`Increase quantity for ${p.name}`}
                          onClick={(e) => adjustQty(e, p.id, 1)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              adjustQty(e as unknown as React.MouseEvent, p.id, 1);
                            }
                          }}
                        >
                          +
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Bottom Controls */}
            <div className="deck-nav-row">
              <button
                type="button"
                className="deck-back-btn"
                disabled={currentIdx === 0}
                onClick={goPrev}
              >
                Back
              </button>
              <button
                type="button"
                className={`deck-next-btn${!hasSelection ? ' locked' : ''}`}
                onClick={() => goNext()}
              >
                {!hasSelection
                  ? 'Pick a person above'
                  : currentIdx + 1 >= items.length
                  ? 'See final split'
                  : 'Next dish'}
              </button>
            </div>
          </>
        ) : viewMode === 'list' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="deck-pad-label">
              Tap any dish to jump straight to its card
            </div>
            <div className="deck-list-card">
              {items.map((it, idx) => {
                const active = people.filter((p) => (it.shares[p.id] || 0) > 0);
                return (
                  <button
                    key={it.id}
                    type="button"
                    className="deck-list-row"
                    onClick={() => {
                      setCurrentIdx(idx);
                      setViewMode('deck');
                    }}
                  >
                    <div className="deck-list-left">
                      <span className="deck-list-name">{it.name}</span>
                      <div className="deck-assigned-pills">
                        {active.length > 0 ? (
                          active.map((p) => (
                            <span
                              key={p.id}
                              className="deck-assigned-pill"
                              style={{ background: p.color }}
                            >
                              {p.name}
                              {it.shares[p.id] > 1 ? ` ×${it.shares[p.id]}` : ''}
                            </span>
                          ))
                        ) : (
                          <span className="deck-unassigned-hint">Unassigned</span>
                        )}
                      </div>
                    </div>
                    <span className="deck-list-price">
                      {formatINR(it.price, 0)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="deck-summary-card">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ fontSize: 19, fontWeight: 700 }}>Final Split</div>
              <button
                type="button"
                className="deck-everyone-btn"
                onClick={() => {
                  setCurrentIdx(0);
                  setViewMode('deck');
                }}
              >
                Edit cards
              </button>
            </div>

            {unassignedIndices.length > 0 && (
              <div className="deck-unassigned-banner">
                <span>
                  {unassignedIndices.length}{' '}
                  {unassignedIndices.length === 1 ? 'dish' : 'dishes'} skipped
                </span>
                <button
                  type="button"
                  className="deck-everyone-btn"
                  onClick={() => {
                    setCurrentIdx(unassignedIndices[0]);
                    setViewMode('deck');
                  }}
                >
                  Review →
                </button>
              </div>
            )}

            <div className="deck-paid-box">
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>What you paid</div>
                <div style={{ fontSize: 12, color: 'var(--ink-tertiary)' }}>
                  Bill total {formatINR(calc.hasItemTaxes ? calc.taxedSubtotalAll : calc.subtotalAll, 0)}
                </div>
              </div>
              <div className="deck-paid-input-wrap">
                <span className="deck-paid-currency">₹</span>
                <input
                  type="number"
                  inputMode="decimal"
                  className="deck-paid-input"
                  value={paidAmount || ''}
                  onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>

            <div>
              {calc.results.map((r) => (
                <div key={r.person.id} className="deck-person-result">
                  <div className="deck-person-left">
                    <span
                      className="person-dot"
                      style={{ background: r.person.color, width: 10, height: 10 }}
                    />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>
                        {r.person.name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--ink-tertiary)' }}>
                        {r.items.length} {r.items.length === 1 ? 'dish' : 'dishes'}
                      </div>
                    </div>
                  </div>
                  <div className="deck-result-amount">
                    {formatINR(r.final, 0)}
                  </div>
                </div>
              ))}
            </div>

            <button type="button" className="deck-next-btn" onClick={handleCopy}>
              Copy for WhatsApp
            </button>
          </div>
        )}
      </main>

      {toast && <div className="deck-toast">{toast}</div>}
    </div>
  );
}
