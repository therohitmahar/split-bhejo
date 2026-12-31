'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BillItem,
  BillVerification,
  darkColorForColor,
  darkTintForColor,
  darkWashForColor,
  formatINR,
  isLikelyNonAlcoholDrink,
  isLikelyTipItem,
  Person,
  TaxRateBucket,
  tintForColor,
  washForColor,
} from '@/lib/split';
import PaidAmountStep from '@/components/PaidAmountStep';
import '@/app/deck/deck.css';

interface DeckViewProps {
  people: Person[];
  items: BillItem[];
  billTotal: number;
  taxBreakdown: TaxRateBucket[];
  billVerification?: BillVerification | null;
  paidAmount: number;
  paidConfigured: boolean;
  onConfirmPaidAmount: (amount: number) => void;
  onTogglePerson: (itemId: string, personId: string) => void;
  onAdjustQty: (itemId: string, personId: string, delta: number) => void;
  onSetEveryone: (itemId: string, enable: boolean) => void;
  onShareRest: (itemId: string, personIds: string[], remainingUnits: number) => void;
  onEditItemName: (itemId: string, name: string) => void;
  onEditItemPrice: (itemId: string, price: number) => void;
  onEditItemTax: (itemId: string, taxPct: number) => void;
  onDeleteItem: (itemId: string) => void;
  onAddItem: (name: string, price: number) => void;
  onAddPerson: () => void;
  onRenamePerson: (personId: string, name: string) => void;
  onFinishDeck: () => void;
  onNotify: (msg: string) => void;
}

function formatQtyNum(n: number): string {
  const nearest = Math.round(n);
  if (Math.abs(n - nearest) < 0.01) return String(nearest);
  return String(Number(n.toFixed(2)));
}

function PlateIcon({ size = 11 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
    </svg>
  );
}

function CupIcon({ size = 11 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 6h11v7a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V6Z" />
      <path d="M16 8h2a2.5 2.5 0 0 1 0 5h-2" />
    </svg>
  );
}

function AlcoholGlassIcon({ size = 11 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 22h8" />
      <path d="M12 11v11" />
      <path d="M19 3 12 11 5 3h14Z" />
    </svg>
  );
}

function MinusIcon({ size = 11 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function PlusIcon({ size = 11 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function CheckIcon({ size = 11 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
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

function getTileOrigin(idx: number, totalPeople: number): { x: string; y: string } {
  const cols = totalPeople >= 6 ? 3 : 2;
  const rows = Math.max(1, Math.ceil(totalPeople / cols));
  const col = idx % cols;
  const row = Math.floor(idx / cols);

  // Map directly to the person button's center inside the full card
  const x = `${Math.round(((col + 0.5) / cols) * 86 + 7)}%`;
  const y =
    rows === 1
      ? '78%'
      : `${Math.round(64 + ((row + 0.5) / rows) * 28)}%`;

  return { x, y };
}

function getCardBorderStyle(activePeople: Person[]): React.CSSProperties {
  if (activePeople.length === 0) {
    return {
      borderColor: 'var(--card-border)',
    };
  }
  return {
    borderColor: 'var(--card-border-active)',
  };
}

export default function DeckView({
  people,
  items,
  billTotal,
  taxBreakdown,
  billVerification,
  paidAmount,
  paidConfigured,
  onConfirmPaidAmount,
  onTogglePerson,
  onAdjustQty,
  onSetEveryone,
  onShareRest,
  onEditItemName,
  onEditItemPrice,
  onEditItemTax,
  onDeleteItem,
  onAddItem,
  onAddPerson,
  onRenamePerson,
  onFinishDeck,
  onNotify,
}: DeckViewProps) {
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [dragX, setDragX] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [flyDir, setFlyDir] = useState<'next' | 'prev' | null>(null);
  const [cardShake, setCardShake] = useState<boolean>(false);
  const [hasPickedOnce, setHasPickedOnce] = useState<boolean>(false);
  const [forceNameFinger, setForceNameFinger] = useState<boolean>(false);
  const [hasSwipedOnce, setHasSwipedOnce] = useState<boolean>(false);

  // Add-dish inline drawer
  const [addingDish, setAddingDish] = useState<boolean>(false);
  const [newDishName, setNewDishName] = useState<string>('');
  const [newDishPrice, setNewDishPrice] = useState<string>('');

  // Inline editing states (dish edit via pen button, people rename drawer)
  const [isEditingDish, setIsEditingDish] = useState<boolean>(false);
  const [dishNameDraft, setDishNameDraft] = useState<string>('');
  const [dishPriceDraft, setDishPriceDraft] = useState<string>('');
  const [isEditingPeople, setIsEditingPeople] = useState<boolean>(false);
  const [showTipStep, setShowTipStep] = useState<boolean>(false);
  const [tipCardDraft, setTipCardDraft] = useState<string>('');
  const [tipDragX, setTipDragX] = useState<number>(0);
  const [tipFlyDir, setTipFlyDir] = useState<'next' | 'prev' | null>(null);
  const tipDragRef = useRef<{
    x: number;
    y: number;
    pointerId: number;
    locked: boolean;
    startTime: number;
    dx: number;
  } | null>(null);
  const tipSuppressClickRef = useRef<boolean>(false);
  const [showPaidStep, setShowPaidStep] = useState<boolean>(false);
  const [paidStepDraft, setPaidStepDraft] = useState<string>('');
  const [showAllItems, setShowAllItems] = useState<boolean>(false);
  // Track per-dish selection order and persistent z-index so removing a color
  // shrinks smoothly on top instead of snapping behind other layers
  const [pickOrderByItem, setPickOrderByItem] = useState<Record<string, string[]>>({});
  const [layerZByItem, setLayerZByItem] = useState<Record<string, Record<string, number>>>({});
  const zCounterRef = useRef<number>(1);

  const dragStartRef = useRef<{
    x: number;
    y: number;
    pointerId: number;
    fromButton: boolean;
    locked: boolean;
    startTime: number;
    dx: number;
  } | null>(null);
  const suppressClickRef = useRef<boolean>(false);
  const renameInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const activeCardRef = useRef<HTMLDivElement | null>(null);

  // Clamp index if items shrink
  const safeIdx = Math.min(currentIdx, Math.max(0, items.length - 1));
  const currentItem = items[safeIdx] ?? null;
  const prevItem = safeIdx > 0 ? items[safeIdx - 1] : null;
  const nextItem = items[safeIdx + 1] ?? null;

  useEffect(() => {
    setIsEditingDish(false);
  }, [safeIdx]);

  useEffect(() => {
    if (paidConfigured && showPaidStep) {
      setShowPaidStep(false);
    }
  }, [paidConfigured, showPaidStep]);

  useEffect(() => {
    if (!showAllItems) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAllItems(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showAllItems]);

  const assignedCount = useMemo(
    () => items.filter((it) => Object.values(it.shares).some((v) => v > 0)).length,
    [items]
  );

  const hasSelection = useMemo(() => {
    if (!currentItem) return false;
    return Object.values(currentItem.shares).some((v) => v > 0);
  }, [currentItem]);

  const expectedUnits = useMemo(() => {
    if (!currentItem) return 1;
    const match = currentItem.name.match(/\(x(\d+)\)\s*$/i);
    return match ? Math.max(1, parseInt(match[1], 10)) : 1;
  }, [currentItem]);

  const assignedUnits = useMemo(() => {
    if (!currentItem) return 0;
    return Object.values(currentItem.shares).reduce((sum, v) => sum + (v || 0), 0);
  }, [currentItem]);

  const triggerBlockedShake = () => {
    setCardShake(false);
    requestAnimationFrame(() => setCardShake(true));
    setTimeout(() => setCardShake(false), 380);
    setForceNameFinger(true);
    onNotify('Pick who had this dish first');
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
    setTimeout(() => {
      setFlyDir(null);
      if (safeIdx + 1 >= items.length) {
        const hasTipCard = items.some(
          (it) => it.isTip || isLikelyTipItem(it.name)
        );
        if (!hasTipCard) {
          setTipCardDraft('');
          setShowTipStep(true);
        } else if (!paidConfigured) {
          const initial = paidAmount > 0 ? paidAmount : billTotal;
          setPaidStepDraft(initial > 0 ? String(Math.round(initial)) : '');
          setShowPaidStep(true);
        } else {
          onFinishDeck();
        }
      } else {
        setCurrentIdx(safeIdx + 1);
      }
    }, 260);
  };
  goNextRef.current = goNext;

  const goPrev = () => {
    if (flyDir || safeIdx <= 0) return;
    setForceNameFinger(false);
    setFlyDir('prev');
    setTimeout(() => {
      setDragX(0);
      setFlyDir(null);
      setCurrentIdx(Math.max(0, safeIdx - 1));
    }, 220);
  };

  const handleTogglePerson = (personId: string) => {
    if (!currentItem) return;
    setHasPickedOnce(true);
    setForceNameFinger(false);
    const wasSelected = (currentItem.shares[personId] || 0) > 0;
    if (!wasSelected) {
      const nextZ = ++zCounterRef.current;
      setLayerZByItem((prev) => ({
        ...prev,
        [currentItem.id]: {
          ...(prev[currentItem.id] ?? {}),
          [personId]: nextZ,
        },
      }));
    }
    setPickOrderByItem((prev) => {
      const existing = prev[currentItem.id] ?? [];
      const nextOrder = wasSelected
        ? existing.filter((id) => id !== personId)
        : [...existing.filter((id) => id !== personId), personId];
      return { ...prev, [currentItem.id]: nextOrder };
    });
    onTogglePerson(currentItem.id, personId);
  };

  const handleEveryone = () => {
    if (!currentItem || flyDir) return;
    setHasPickedOnce(true);
    setForceNameFinger(false);
    const allOn = people.every((p) => (currentItem.shares[p.id] || 0) > 0);
    if (!allOn) {
      const nextMap: Record<string, number> = {};
      for (const p of people) {
        nextMap[p.id] = ++zCounterRef.current;
      }
      setLayerZByItem((prev) => ({ ...prev, [currentItem.id]: nextMap }));
    }
    setPickOrderByItem((prev) => ({
      ...prev,
      [currentItem.id]: allOn ? [] : people.map((p) => p.id),
    }));
    onSetEveryone(currentItem.id, !allOn);
  };

  const handleShareRest = () => {
    if (!currentItem || flyDir) return;
    const remaining = expectedUnits - assignedUnits;
    const unselected = people.filter((p) => !(currentItem.shares[p.id] > 0));
    if (remaining <= 0.01 || unselected.length === 0) return;
    setHasPickedOnce(true);
    setForceNameFinger(false);
    const ids = unselected.map((p) => p.id);
    setLayerZByItem((prev) => {
      const nextMap = { ...(prev[currentItem.id] ?? {}) };
      for (const id of ids) nextMap[id] = ++zCounterRef.current;
      return { ...prev, [currentItem.id]: nextMap };
    });
    setPickOrderByItem((prev) => {
      const existing = prev[currentItem.id] ?? [];
      return {
        ...prev,
        [currentItem.id]: [...existing, ...ids.filter((id) => !existing.includes(id))],
      };
    });
    onShareRest(currentItem.id, ids, remaining);
  };

  useEffect(() => {
    const el = activeCardRef.current;
    if (!el) return;
    const preventScrollWhileSwiping = (e: TouchEvent) => {
      if (!isEditingDish && dragStartRef.current?.locked) {
        e.preventDefault();
      }
    };
    el.addEventListener('touchmove', preventScrollWhileSwiping, { passive: false });
    return () => {
      el.removeEventListener('touchmove', preventScrollWhileSwiping);
    };
  }, [isEditingDish, currentItem?.id]);

  const finishDrag = (cancelled = false) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start?.locked) {
      setIsDragging(false);
      return;
    }
    setIsDragging(false);
    setTimeout(() => {
      suppressClickRef.current = false;
    }, 80);

    if (cancelled) {
      setDragX(0);
      return;
    }

    const dx = start.dx;
    const elapsed = Math.max(16, Date.now() - start.startTime);
    const velocity = Math.abs(dx) / elapsed; // px per ms
    const isRightSwipe = dx > 58 || (dx > 30 && velocity > 0.32);
    const isLeftSwipe = dx < -58 || (dx < -30 && velocity > 0.32);

    if (isRightSwipe && hasSelection) {
      setHasSwipedOnce(true);
      goNext();
    } else if (dx >= 18 && !hasSelection) {
      setDragX(0);
      triggerBlockedShake();
    } else if (isLeftSwipe && safeIdx > 0) {
      setHasSwipedOnce(true);
      goPrev();
    } else {
      setDragX(0);
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (isEditingDish || isEditingPeople) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, select')) {
      return;
    }
    const fromButton = Boolean(target.closest('button, [role="button"]'));
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
      fromButton,
      locked: !fromButton,
      startTime: Date.now(),
      dx: 0,
    };
    if (!fromButton) {
      setIsDragging(true);
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic/unsupported pointer capture
      }
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const rawDx = e.clientX - start.x;
    const rawDy = e.clientY - start.y;

    if (!start.locked) {
      // Allow vertical scroll inside the people grid when dragging vertically (7+ people)
      if (people.length > 6 && Math.abs(rawDy) > 10 && Math.abs(rawDy) > Math.abs(rawDx)) {
        dragStartRef.current = null;
        return;
      }
      // Lock into horizontal card swipe once moving sideways >= 8px
      if (Math.abs(rawDx) >= 8 && Math.abs(rawDx) >= Math.abs(rawDy) * 0.9) {
        start.locked = true;
        suppressClickRef.current = true;
        setIsDragging(true);
      } else {
        return;
      }
    }

    let nextDx = rawDx;
    if (rawDx > 0 && !hasSelection) {
      nextDx = Math.min(28, rawDx * 0.22);
    } else if (rawDx < 0 && safeIdx === 0) {
      nextDx = Math.max(-28, rawDx * 0.22);
    }
    start.dx = nextDx;
    setDragX(nextDx);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (dragStartRef.current && dragStartRef.current.pointerId !== e.pointerId) return;
    finishDrag(false);
  };

  const onPointerCancel = (e: React.PointerEvent) => {
    if (dragStartRef.current && dragStartRef.current.pointerId !== e.pointerId) return;
    finishDrag(true);
  };

  const handleAddDishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDishName.trim();
    const price = parseFloat(newDishPrice);
    if (!trimmed || !Number.isFinite(price) || price <= 0) {
      onNotify('Enter both dish name and price');
      return;
    }
    onAddItem(trimmed, price);
    setNewDishName('');
    setNewDishPrice('');
    setAddingDish(false);
    setCurrentIdx(items.length);
  };

  if (!currentItem) {
    return (
      <div className="deck-embedded">
        <form className="deck-add-form empty-mode" onSubmit={handleAddDishSubmit}>
          <div className="deck-add-heading">Add your first dish</div>
          <div className="deck-add-row">
            <input
              type="text"
              className="deck-add-name"
              placeholder="Dish name"
              autoFocus
              value={newDishName}
              onChange={(e) => setNewDishName(e.target.value)}
            />
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="1"
              className="deck-add-price"
              placeholder="₹ 0"
              value={newDishPrice}
              onChange={(e) => setNewDishPrice(e.target.value)}
            />
            <button type="submit" className="deck-add-submit">
              Add
            </button>
          </div>
        </form>
      </div>
    );
  }

  const allSelected = people.every((p) => (currentItem.shares[p.id] || 0) > 0);
  const activePeopleOnCurrent = people.filter(
    (p) => (currentItem.shares[p.id] || 0) > 0
  );
  const currentCardStyle = getCardBorderStyle(activePeopleOnCurrent);

  const prevActivePeople = prevItem
    ? people.filter((p) => (prevItem.shares[p.id] || 0) > 0)
    : [];
  const prevAllSelected =
    !!prevItem && people.every((p) => (prevItem.shares[p.id] || 0) > 0);
  const prevCardStyle = getCardBorderStyle(prevActivePeople);

  const nextActivePeople = nextItem
    ? people.filter((p) => (nextItem.shares[p.id] || 0) > 0)
    : [];
  const nextAllSelected =
    !!nextItem && people.every((p) => (nextItem.shares[p.id] || 0) > 0);
  const nextCardStyle = getCardBorderStyle(nextActivePeople);

  const swipePeekProgress =
    flyDir === 'next'
      ? 1
      : dragX > 0 && hasSelection
      ? Math.min(1, dragX / 130)
      : 0;

  // Progress (0 -> 1) of pulling the previous card back in from the right when swiping left
  const backPullProgress =
    flyDir === 'prev'
      ? 1
      : dragX < 0 && safeIdx > 0
      ? Math.min(1, Math.abs(dragX) / 140)
      : 0;

  const openDishEdit = () => {
    if (!currentItem) return;
    setDishNameDraft(currentItem.name);
    setDishPriceDraft(String(currentItem.price));
    setIsEditingDish(true);
  };

  const commitDishEdit = () => {
    if (!currentItem) return;
    const trimmed = dishNameDraft.trim();
    if (trimmed && trimmed !== currentItem.name) {
      onEditItemName(currentItem.id, trimmed);
    }
    const val = parseFloat(dishPriceDraft);
    if (Number.isFinite(val) && val > 0 && val !== currentItem.price) {
      onEditItemPrice(currentItem.id, val);
    }
    setIsEditingDish(false);
  };

  // Global keyboard arrow navigation for desktop (works on dish cards & tip card)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (showPaidStep || showAllItems || isEditingDish) return;
      if (showTipStep) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setShowTipStep(false);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          const parsed = parseFloat(tipCardDraft);
          const valid = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : 0;
          if (!tipFlyDir) {
            setTipDragX(0);
            setTipFlyDir('next');
            setTimeout(() => {
              if (valid > 0) {
                onAddItem('Tip', valid);
                setCurrentIdx(items.length);
              }
              setShowTipStep(false);
              setTipDragX(0);
              setTipFlyDir(null);
              const isDesktop =
                typeof window !== 'undefined' && window.innerWidth >= 900;
              if (isDesktop) {
                if (valid > 0) {
                  onNotify(`Added ${formatINR(valid, 0)} tip — split updated`);
                }
                onFinishDeck();
                return;
              }
              if (!paidConfigured || valid > 0) {
                const base = paidAmount > 0 ? paidAmount : billTotal;
                const nextTotal = base + valid;
                setPaidStepDraft(nextTotal > 0 ? String(Math.round(nextTotal)) : '');
                setShowPaidStep(true);
              } else {
                onFinishDeck();
              }
            }, 220);
          }
        }
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key >= '1' && e.key <= '9' && currentItem) {
        const personIdx = parseInt(e.key, 10) - 1;
        const targetPerson = people[personIdx];
        if (targetPerson) {
          e.preventDefault();
          handleTogglePerson(targetPerson.id);
        }
      } else if ((e.key === '0' || e.key === 'a' || e.key === 'A') && currentItem) {
        e.preventDefault();
        handleEveryone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (showTipStep) {
    const parsedTip = parseFloat(tipCardDraft);
    const validTip =
      Number.isFinite(parsedTip) && parsedTip > 0
        ? Math.round(parsedTip * 100) / 100
        : 0;
    const perPersonTip =
      validTip > 0 && people.length > 0 ? validTip / people.length : 0;

    const proceedAfterTip = (tipToAdd: number) => {
      if (tipToAdd > 0) {
        onAddItem('Tip', tipToAdd);
        setCurrentIdx(items.length);
      }
      setShowTipStep(false);
      setTipDragX(0);
      setTipFlyDir(null);
      const isDesktop =
        typeof window !== 'undefined' && window.innerWidth >= 900;
      if (isDesktop) {
        if (tipToAdd > 0) {
          onNotify(`Added ${formatINR(tipToAdd, 0)} tip — split updated`);
        }
        onFinishDeck();
        return;
      }
      if (!paidConfigured || tipToAdd > 0) {
        const base = paidAmount > 0 ? paidAmount : billTotal;
        const nextTotal = base + tipToAdd;
        setPaidStepDraft(nextTotal > 0 ? String(Math.round(nextTotal)) : '');
        setShowPaidStep(true);
      } else {
        onFinishDeck();
      }
    };

    const swipeTipForward = () => {
      if (tipFlyDir) return;
      setTipDragX(0);
      setTipFlyDir('next');
      setTimeout(() => {
        proceedAfterTip(validTip);
      }, 240);
    };

    const onTipPointerDown = (e: React.PointerEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input')) return;
      tipDragRef.current = {
        x: e.clientX,
        y: e.clientY,
        pointerId: e.pointerId,
        locked: false,
        startTime: Date.now(),
        dx: 0,
      };
      tipSuppressClickRef.current = false;
    };

    const onTipPointerMove = (e: React.PointerEvent) => {
      const start = tipDragRef.current;
      if (!start || start.pointerId !== e.pointerId) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!start.locked) {
        if (Math.abs(dy) > 16 && Math.abs(dy) > Math.abs(dx) * 1.1) {
          tipDragRef.current = null;
          setTipDragX(0);
          return;
        }
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          start.locked = true;
          tipSuppressClickRef.current = true;
          try {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        } else {
          return;
        }
      }
      e.preventDefault();
      start.dx = dx;
      setTipDragX(dx);
    };

    const swipeTipBack = () => {
      if (tipFlyDir) return;
      setTipDragX(0);
      setTipFlyDir('prev');
      setTimeout(() => {
        setShowTipStep(false);
        setTipFlyDir(null);
      }, 200);
    };

    const onTipPointerUp = () => {
      const start = tipDragRef.current;
      if (!start) return;
      const dx = start.dx;
      const elapsed = Math.max(16, Date.now() - start.startTime);
      const velocity = Math.abs(dx) / elapsed;
      const wasLocked = start.locked;
      tipDragRef.current = null;

      if (wasLocked) {
        setTimeout(() => {
          tipSuppressClickRef.current = false;
        }, 60);
      }

      const isRightSwipe = dx > 58 || (dx > 30 && velocity > 0.32);
      const isLeftSwipe = dx < -58 || (dx < -30 && velocity > 0.32);

      if (wasLocked && isRightSwipe) {
        swipeTipForward();
      } else if (wasLocked && isLeftSwipe) {
        swipeTipBack();
      } else {
        setTipDragX(0);
      }
    };

    return (
      <div className="deck-embedded">
        <div className="deck-progress-bar-wrap">
          <div className="deck-progress-meta">
            <span>
              <span className="deck-progress-count">Extra</span> · Optional tip
            </span>
          </div>
          {items.length <= 23 ? (
            <div className="deck-progress-pips" aria-hidden="true">
              {items.map((it) => (
                <span key={it.id} className="deck-progress-pip assigned" />
              ))}
              <span className="deck-progress-pip current" />
            </div>
          ) : (
            <div className="deck-progress-track">
              <div className="deck-progress-fill" style={{ width: '100%' }} />
            </div>
          )}
        </div>

        <div className="deck-stage">
          <div
            className={`deck-card deck-ticket-card deck-tip-extra-card${
              tipDragX !== 0 ? ' dragging' : ''
            }${
              tipFlyDir === 'next'
                ? ' fly-next-right'
                : tipFlyDir === 'prev'
                ? ' fly-prev'
                : ''
            }`}
            style={{
              transform:
                tipFlyDir === 'next'
                  ? undefined
                  : tipDragX !== 0
                  ? `translateX(${tipDragX}px) rotate(${tipDragX * 0.045}deg)`
                  : undefined,
            }}
            onPointerDown={onTipPointerDown}
            onPointerMove={onTipPointerMove}
            onPointerUp={onTipPointerUp}
            onPointerCancel={onTipPointerUp}
            onClickCapture={(e) => {
              if (tipSuppressClickRef.current) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            {(tipFlyDir === 'next' || tipDragX > 35) && (
              <div className="deck-swipe-stamp">
                {validTip > 0 ? `+${formatINR(validTip, 0)}` : 'Skip'}
              </div>
            )}
            <div className="deck-ticket-dish deck-tip-extra-top">
              <div className="deck-card-top">
                <div className="deck-card-tags">
                  <span className="deck-vat-pill tip">
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                    </svg>
                    <span>TIP · SPLIT EQUALLY</span>
                  </span>
                </div>
              </div>

              <div className="deck-card-center">
                <h2 className="deck-card-name">Tip</h2>
                <label className="deck-tip-amount-box" htmlFor="deckExtraTipInput">
                  <span className="deck-tip-rupee mono">₹</span>
                  <input
                    id="deckExtraTipInput"
                    type="text"
                    inputMode="decimal"
                    className="deck-tip-amount-input mono"
                    placeholder="0"
                    value={tipCardDraft}
                    aria-label="Tip amount in rupees"
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^0-9.]/g, '');
                      setTipCardDraft(raw);
                    }}
                  />
                </label>
                <p className="deck-tip-sub-note">
                  {validTip > 0
                    ? `${formatINR(perPersonTip, 0)} each · swipe right to continue`
                    : 'Optional · swipe right to skip'}
                </p>
              </div>
            </div>

            <div className="deck-ticket-pad deck-tip-extra-pad">
              <div className="deck-pad-head">
                <span className="deck-pad-label">Quick pick</span>
              </div>
              <div className="deck-tip-preset-grid">
                <button
                  type="button"
                  className={`deck-tip-preset-btn${validTip === 0 ? ' active' : ''}`}
                  onClick={() => setTipCardDraft('')}
                >
                  <span className="deck-tip-preset-pct">No tip</span>
                  <span className="deck-tip-preset-amt mono">₹0</span>
                </button>
                {[5, 10, 15].map((pct) => {
                  const suggested = Math.max(10, Math.round((billTotal * pct) / 100));
                  const isPicked = Math.abs(validTip - suggested) < 1;
                  return (
                    <button
                      key={pct}
                      type="button"
                      className={`deck-tip-preset-btn${isPicked ? ' active' : ''}`}
                      onClick={() => setTipCardDraft(String(suggested))}
                    >
                      <span className="deck-tip-preset-pct">{pct}%</span>
                      <span className="deck-tip-preset-amt mono">
                        {formatINR(suggested, 0)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="deck-nav-row">
          <button
            type="button"
            className="deck-back-btn"
            disabled={Boolean(tipFlyDir)}
            onClick={swipeTipBack}
          >
            Back
          </button>
          <button
            type="button"
            className="deck-next-btn"
            disabled={Boolean(tipFlyDir)}
            onClick={swipeTipForward}
          >
            {validTip > 0
              ? `Add ${formatINR(validTip, 0)} tip`
              : 'Skip tip'}
          </button>
        </div>
      </div>
    );
  }

  if (showPaidStep) {
    return (
      <PaidAmountStep
        billTotal={billTotal}
        itemCount={items.length}
        initialDraft={paidStepDraft}
        onDraftChange={setPaidStepDraft}
        onBack={() => {
          setShowPaidStep(false);
          const hasTipCard = items.some(
            (it) => it.isTip || isLikelyTipItem(it.name)
          );
          if (!hasTipCard) {
            setShowTipStep(true);
          } else {
            setCurrentIdx(items.length - 1);
          }
        }}
        onConfirm={(amount) => {
          setShowPaidStep(false);
          onConfirmPaidAmount(amount);
        }}
      />
    );
  }

  const renderCategoryBadge = (item: BillItem) => {
    if (item.isTip || isLikelyTipItem(item.name)) {
      return (
        <span className="deck-vat-pill tip">
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          </svg>
          <span>TIP · SPLIT EQUALLY</span>
        </span>
      );
    }
    const tax = Number(item.taxPct) || 0;
    const isAlc = tax > 5 || Boolean(item.isAlcohol);
    if (isAlc) {
      return (
        <span className="deck-vat-pill alcohol">
          <AlcoholGlassIcon size={11} />
          <span>{tax > 0 ? `ALCOHOL · ${tax}% VAT` : 'ALCOHOL'}</span>
        </span>
      );
    }
    const isDrink = isLikelyNonAlcoholDrink(item.name);
    return (
      <span className="deck-vat-pill">
        {isDrink ? <CupIcon size={11} /> : <PlateIcon size={11} />}
        <span>{tax > 0 ? `FOOD · ${tax}% GST` : 'FOOD'}</span>
      </span>
    );
  };

  return (
    <div className="deck-embedded">
      <div className="deck-progress-bar-wrap">
        <div className="deck-progress-meta">
          <span>
            <span className="deck-progress-count">
              {safeIdx + 1} / {items.length}
            </span>{' '}
            · {assignedCount === 0 ? 'Start assigning' : `${assignedCount} assigned`}
          </span>
          <div className="deck-meta-actions">
            {addingDish ? (
              <button
                type="button"
                className="deck-add-toggle-btn"
                onClick={() => setAddingDish(false)}
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                className={`deck-items-drawer-btn${showAllItems ? ' active' : ''}`}
                aria-label="View all scanned items"
                title="View all items"
                onClick={() => setShowAllItems(true)}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="8" y1="6" x2="21" y2="6" />
                  <line x1="8" y1="12" x2="21" y2="12" />
                  <line x1="8" y1="18" x2="21" y2="18" />
                  <circle cx="4" cy="6" r="1" fill="currentColor" stroke="none" />
                  <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
                  <circle cx="4" cy="18" r="1" fill="currentColor" stroke="none" />
                </svg>
                <span>All</span>
              </button>
            )}
          </div>
        </div>
        {items.length <= 24 ? (
          <div className="deck-progress-pips" role="tablist" aria-label="Dish progress">
            {items.map((it, idx) => {
              const isCur = idx === safeIdx;
              const isAssigned = Object.values(it.shares).some((w) => w > 0);
              const isPassed = idx < safeIdx;
              return (
                <button
                  key={it.id}
                  type="button"
                  role="tab"
                  aria-selected={isCur}
                  aria-label={`Dish ${idx + 1}: ${it.name}`}
                  className={`deck-progress-pip${isCur ? ' current' : ''}${
                    isAssigned ? ' assigned' : isPassed ? ' passed' : ''
                  }`}
                  onClick={() => setCurrentIdx(idx)}
                />
              );
            })}
          </div>
        ) : (
          <div className="deck-progress-track">
            <div
              className="deck-progress-fill"
              style={{ width: `${((safeIdx + 1) / items.length) * 100}%` }}
            />
          </div>
        )}
      </div>

      {addingDish && (
        <form className="deck-add-form" onSubmit={handleAddDishSubmit}>
          <div className="deck-add-row">
            <input
              type="text"
              className="deck-add-name"
              placeholder="Dish name"
              autoFocus
              value={newDishName}
              onChange={(e) => setNewDishName(e.target.value)}
            />
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="1"
              className="deck-add-price"
              placeholder="₹ 0"
              value={newDishPrice}
              onChange={(e) => setNewDishPrice(e.target.value)}
            />
            <button type="submit" className="deck-add-submit">
              Add
            </button>
          </div>
        </form>
      )}

      {/* Angled Vertical Card Stack — Swipe Right = Next, Swipe Left = Return Previous */}
      <div className="deck-stage">
        {safeIdx + 2 < items.length && (
          <div className="deck-card-back deck-card-back-2" />
        )}

        {nextItem && (() => {
          const nextQtyMatch = nextItem.name.match(/\(x(\d+)\)\s*$/i);
          const nextExpectedUnits = nextQtyMatch
            ? Math.max(1, parseInt(nextQtyMatch[1], 10))
            : 1;
          const nextIsMulti = nextExpectedUnits > 1;
          return (
          <div
            key={`peek-${nextItem.id}`}
            className={`deck-card deck-ticket-card deck-card-peek${isDragging ? ' dragging' : ''}`}
            aria-hidden="true"
            style={{
              ...nextCardStyle,
              transform: `translateY(${12 - swipePeekProgress * 12}px) scale(${
                0.96 + swipePeekProgress * 0.04
              })`,
              opacity: 1,
            }}
          >
            <div className="deck-ink-canvas" aria-hidden="true">
              {(() => {
                const rawOrder = pickOrderByItem[nextItem.id] ?? [];
                const activeIds = nextActivePeople.map((p) => p.id);
                const orderedNext = [
                  ...rawOrder.filter((id) => activeIds.includes(id)),
                  ...activeIds.filter((id) => !rawOrder.includes(id)),
                ];
                const totalNext = orderedNext.length;
                const zMap = layerZByItem[nextItem.id] ?? {};
                const firstColor =
                  people.find((p) => p.id === orderedNext[0])?.color ??
                  nextActivePeople[0]?.color;
                const lastColor =
                  people.find((p) => p.id === orderedNext[orderedNext.length - 1])?.color ??
                  nextActivePeople[nextActivePeople.length - 1]?.color;
                return (
                  <>
                    {orderedNext.map((pid, orderIdx) => {
                      const idx = people.findIndex((x) => x.id === pid);
                      const p = people[idx];
                      if (!p) return null;
                      const origin = getTileOrigin(idx, people.length);
                      const radius =
                        orderIdx === 0
                          ? '145%'
                          : totalNext === 2
                          ? '56%'
                          : totalNext === 3
                          ? '46%'
                          : totalNext === 4
                          ? '40%'
                          : '34%';
                      return (
                        <span
                          key={p.id}
                          className={`deck-ink-drop active static${
                            orderIdx === 0 ? ' primary' : ''
                          }`}
                          style={
                            {
                              '--ink-color': p.color,
                              '--ink-wash': washForColor(p.color),
                              '--ink-dark-wash': darkWashForColor(p.color),
                              '--ink-ox': origin.x,
                              '--ink-oy': origin.y,
                              '--ink-radius': radius,
                              zIndex: orderIdx === 0 ? 1 : zMap[p.id] ?? orderIdx + 2,
                            } as React.CSSProperties
                          }
                        />
                      );
                    })}
                    {firstColor && lastColor && (
                      <span
                        className="deck-disco-sweep"
                        style={{
                          background: `conic-gradient(from 0deg at 50% 30%, transparent 0deg, ${darkWashForColor(firstColor)} 28deg, transparent 62deg, ${darkWashForColor(lastColor)} 195deg, transparent 235deg)`,
                        }}
                      />
                    )}
                  </>
                );
              })()}
            </div>
            <div className="deck-ticket-dish">
              <div className="deck-card-top">
                <div className="deck-card-tags">
                  {renderCategoryBadge(nextItem)}
                  {nextAllSelected && <span className="deck-shared-stamp">Shared</span>}
                </div>
                <span className="deck-card-action-btn">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                </span>
              </div>
              <div className="deck-card-center">
                <div className="deck-card-name">{nextItem.name}</div>
                <div className="deck-card-price-row">
                  <div className="deck-card-price">
                    {formatINR(nextItem.price, 0)}
                  </div>
                  {nextIsMulti && (() => {
                    const asg = Object.values(nextItem.shares).reduce(
                      (s, v) => s + (v || 0),
                      0
                    );
                    const matched = Math.abs(asg - nextExpectedUnits) < 0.02;
                    return (
                      <span
                        className={`deck-unit-pill${matched ? ' matched' : ''}`}
                      >
                        <span>
                          {formatQtyNum(asg)}/{nextExpectedUnits}
                        </span>
                        {matched ? <CheckIcon size={10} /> : <span>qty</span>}
                      </span>
                    );
                  })()}
                </div>
              </div>
            </div>
            <div className="deck-ticket-pad">
              <div className="deck-pad-head">
                <div className="deck-pad-title-group">
                  <span className="deck-pad-label">Who ate?</span>
                  <span className="deck-people-edit-btn">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    <span>Edit</span>
                  </span>
                </div>
                <div className="deck-pad-actions">
                  {(() => {
                    const asg = Object.values(nextItem.shares).reduce((s, v) => s + (v || 0), 0);
                    const showRest = nextIsMulti && asg > 0 && nextExpectedUnits - asg > 0.01 && nextActivePeople.length < people.length;
                    return showRest ? (
                      <span className="deck-share-rest-btn">
                        Share rest ({formatQtyNum(nextExpectedUnits - asg)})
                      </span>
                    ) : null;
                  })()}
                  <span className={`deck-everyone-btn${nextAllSelected ? ' active' : ''}`}>
                    {nextAllSelected && <CheckIcon size={12} />}
                    <span>Everyone</span>
                  </span>
                </div>
              </div>
              <div className={`deck-people-grid${people.length >= 6 ? ' compact' : ''}${nextIsMulti ? ' multi-qty' : ''}`}>
                {people.map((p) => {
                  const qty = nextItem.shares[p.id] || 0;
                  const isSel = qty > 0;
                  return (
                    <div
                      key={p.id}
                      className={`deck-person-tile${isSel ? ' selected' : ''}`}
                      style={
                        {
                          '--tile-color': p.color,
                          '--tile-dark-color': darkColorForColor(p.color),
                          '--tile-tint': tintForColor(p.color),
                          '--tile-dark-tint': darkTintForColor(p.color),
                        } as React.CSSProperties
                      }
                    >
                      <span className="deck-person-left">
                        <span className="deck-person-name">{p.name}</span>
                      </span>
                      {isSel && (
                        <span className="deck-qty-stepper">
                          <span className="deck-qty-step-btn">
                            <MinusIcon size={10} />
                          </span>
                          <span className="deck-qty-val" style={{ color: p.color }}>
                            {formatQtyNum(qty)}×
                          </span>
                          <span
                            className="deck-qty-step-btn"
                            style={{
                              background: p.color,
                              color: '#ffffff',
                              borderColor: p.color,
                            }}
                          >
                            <PlusIcon size={10} />
                          </span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          );
        })()}

        {/* Peeking Tip card behind the last dish so swiping flows into Tip in one go */}
        {!nextItem &&
          !items.some((it) => it.isTip || isLikelyTipItem(it.name)) && (
            <div
              className="deck-card deck-peek-next deck-ticket-card deck-tip-extra-card"
              style={{
                transform: `scale(${0.95 + swipePeekProgress * 0.05}) translateY(${
                  10 - swipePeekProgress * 10
                }px)`,
                opacity: 0.55 + swipePeekProgress * 0.45,
                transition:
                  flyDir === 'next'
                    ? 'transform 280ms var(--ease-out), opacity 240ms ease'
                    : dragX === 0
                    ? 'transform 200ms var(--ease-out), opacity 200ms ease'
                    : 'none',
              }}
              aria-hidden="true"
            >
              <div className="deck-ticket-dish deck-tip-extra-top">
                <div className="deck-card-top">
                  <div className="deck-card-tags">
                    <span className="deck-vat-pill tip">
                      <span>TIP · SPLIT EQUALLY</span>
                    </span>
                  </div>
                </div>
                <div className="deck-card-center">
                  <h2 className="deck-card-name">Tip</h2>
                  <div className="deck-tip-amount-box">
                    <span className="deck-tip-rupee mono">₹</span>
                    <span className="deck-tip-amount-input mono">0</span>
                  </div>
                </div>
              </div>
              <div className="deck-ticket-pad deck-tip-extra-pad">
                <div className="deck-pad-head">
                  <span className="deck-pad-label">Quick pick</span>
                </div>
                <div className="deck-tip-preset-grid">
                  <span className="deck-tip-preset-btn active">
                    <span className="deck-tip-preset-pct">No tip</span>
                    <span className="deck-tip-preset-amt mono">₹0</span>
                  </span>
                  {[5, 10, 15].map((pct) => (
                    <span key={pct} className="deck-tip-preset-btn">
                      <span className="deck-tip-preset-pct">{pct}%</span>
                      <span className="deck-tip-preset-amt mono">
                        {formatINR(Math.max(10, Math.round((billTotal * pct) / 100)), 0)}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

        <div
          ref={activeCardRef}
          key={currentItem.id}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              goNext();
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              goPrev();
            }
          }}
          className={`deck-card deck-ticket-card${isDragging ? ' dragging' : ''}${
            flyDir === 'next' ? ' fly-next-right' : ''
          }${cardShake ? ' shake' : ''}${
            hasSelection && !isDragging && !flyDir && !isEditingDish && !isEditingPeople
              ? !hasSwipedOnce && safeIdx === 0
                ? ' swipe-peek-right'
                : ' swipe-peek-right slow'
              : ''
          }`}
          style={{
            ...currentCardStyle,
            transform:
              flyDir === 'next'
                ? undefined
                : backPullProgress > 0
                ? `translateY(${backPullProgress * 10}px) scale(${
                    1 - backPullProgress * 0.04
                  })`
                : dragX > 0
                ? `translateX(${dragX}px) rotate(${dragX * 0.045}deg)`
                : undefined,
            opacity: 1,
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onClickCapture={(e) => {
            if (suppressClickRef.current) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
        >
          <div className="deck-ink-canvas" aria-hidden="true">
            {(() => {
              const rawOrder = pickOrderByItem[currentItem.id] ?? [];
              const activeIds = activePeopleOnCurrent.map((p) => p.id);
              const orderedActive = [
                ...rawOrder.filter((id) => activeIds.includes(id)),
                ...activeIds.filter((id) => !rawOrder.includes(id)),
              ];
              const totalActive = orderedActive.length;
              const zMap = layerZByItem[currentItem.id] ?? {};
              const firstColor = activePeopleOnCurrent[0]?.color;
              const lastColor =
                activePeopleOnCurrent[activePeopleOnCurrent.length - 1]?.color;
              return (
                <>
                  {people.map((p, idx) => {
                    const orderIdx = orderedActive.indexOf(p.id);
                    const isSelected = orderIdx !== -1;
                    const origin = getTileOrigin(idx, people.length);
                    const radius = !isSelected
                      ? '0%'
                      : orderIdx === 0
                      ? '145%'
                      : totalActive === 2
                      ? '56%'
                      : totalActive === 3
                      ? '46%'
                      : totalActive === 4
                      ? '40%'
                      : '34%';
                    return (
                      <span
                        key={p.id}
                        className={`deck-ink-drop${isSelected ? ' active' : ''}${
                          isSelected && orderIdx === 0 ? ' primary' : ''
                        }`}
                        style={
                          {
                            '--ink-color': p.color,
                            '--ink-wash': washForColor(p.color),
                            '--ink-dark-wash': darkWashForColor(p.color),
                            '--ink-ox': origin.x,
                            '--ink-oy': origin.y,
                            '--ink-radius': radius,
                            zIndex:
                              isSelected && orderIdx === 0
                                ? 1
                                : zMap[p.id] ?? (isSelected ? orderIdx + 2 : 0),
                          } as React.CSSProperties
                        }
                      />
                    );
                  })}
                  {firstColor && lastColor && (
                    <span
                      className="deck-disco-sweep"
                      style={{
                        background: `conic-gradient(from 0deg at 50% 30%, transparent 0deg, ${darkWashForColor(firstColor)} 28deg, transparent 62deg, ${darkWashForColor(lastColor)} 195deg, transparent 235deg)`,
                      }}
                    />
                  )}
                </>
              );
            })()}
          </div>

          <div className="deck-ticket-dish">
            {(flyDir === 'next' || (dragX > 35 && hasSelection)) && (
              <div className="deck-swipe-stamp">Next</div>
            )}

            {hasSelection &&
              !isDragging &&
              !flyDir &&
              !isEditingDish &&
              !isEditingPeople && (
                <div
                  key={`hint-${currentItem.id}-${activePeopleOnCurrent.length}`}
                  className={`deck-thumb-swipe-hint${
                    !hasSwipedOnce && safeIdx === 0 ? '' : ' slow'
                  }`}
                  aria-hidden="true"
                >
                  <span className="deck-thumb-swipe-trail" />
                  <span className="deck-thumb-swipe-hand">
                    <PointerHandIcon />
                  </span>
                </div>
              )}

            <div className="deck-card-top">
              <div className="deck-card-tags">
                {renderCategoryBadge(currentItem)}
                {allSelected && <span className="deck-shared-stamp">Shared</span>}
              </div>
              <button
                type="button"
                className={`deck-card-action-btn${isEditingDish ? ' active' : ''}`}
                aria-label={isEditingDish ? 'Done editing dish' : 'Edit dish name and price'}
                title={isEditingDish ? 'Done' : 'Edit dish'}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isEditingDish) commitDishEdit();
                  else openDishEdit();
                }}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </button>
            </div>

          <div className="deck-card-center">
            {isEditingDish ? (
              <div
                className="deck-dish-edit-form"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <input
                  type="text"
                  className="deck-inline-title-input"
                  value={dishNameDraft}
                  autoFocus
                  aria-label="Edit dish name"
                  placeholder="Dish name"
                  onChange={(e) => setDishNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitDishEdit();
                    }
                    if (e.key === 'Escape') setIsEditingDish(false);
                  }}
                />
                <div className="deck-dish-edit-bottom">
                  <div className="deck-inline-price-wrap">
                    <span>₹</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="1"
                      className="deck-inline-price-input"
                      value={dishPriceDraft}
                      aria-label="Edit dish price"
                      onChange={(e) => setDishPriceDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitDishEdit();
                        }
                        if (e.key === 'Escape') setIsEditingDish(false);
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="deck-dish-edit-done"
                    onClick={commitDishEdit}
                  >
                    Done
                  </button>
                </div>
                <div className="deck-tax-pills" role="group" aria-label="Dish tax rate">
                  {(() => {
                    const curTax = Number(currentItem.taxPct) || 0;
                    const presets: Array<{ pct: number; label: string }> = [
                      { pct: 0, label: 'No tax' },
                      { pct: 5, label: '5% GST' },
                      { pct: 10, label: '10% VAT' },
                    ];
                    if (
                      curTax > 0 &&
                      !presets.some((p) => Math.abs(p.pct - curTax) < 0.05)
                    ) {
                      presets.push({ pct: curTax, label: `${curTax}%` });
                    }
                    return presets.map((opt) => {
                      const active = Math.abs(curTax - opt.pct) < 0.05;
                      return (
                        <button
                          key={opt.pct}
                          type="button"
                          className={`deck-tax-pill${active ? ' active' : ''}`}
                          onClick={() => onEditItemTax(currentItem.id, opt.pct)}
                        >
                          {opt.pct > 5 && <AlcoholGlassIcon size={10} />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    });
                  })()}
                </div>
              </div>
            ) : (
              <>
                <div className="deck-card-name">{currentItem.name}</div>
                <div className="deck-card-price-row">
                  <div className="deck-card-price">
                    {formatINR(currentItem.price, 0)}
                  </div>
                  {expectedUnits > 1 && (() => {
                    const qtyMatched = Math.abs(assignedUnits - expectedUnits) < 0.02;
                    return (
                      <span
                        className={`deck-unit-pill${qtyMatched ? ' matched' : ''}`}
                      >
                        <span>
                          {formatQtyNum(assignedUnits)}/{expectedUnits}
                        </span>
                        {qtyMatched ? <CheckIcon size={10} /> : <span>qty</span>}
                      </span>
                    );
                  })()}
                </div>
              </>
            )}
          </div>

          {!hasSwipedOnce && safeIdx === 0 && hasSelection && (
            <div className="deck-card-footer">
              <span />
              <span className="deck-swipe-cue active" aria-hidden="true">
                <span>Swipe right</span>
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
            </div>
          )}
          </div>

          {/* Person Picker Pad inside the unified swipeable ticket card */}
          <div className="deck-ticket-pad">
            <div className="deck-pad-head">
              <div className="deck-pad-title-group">
                <span className="deck-pad-label">
                  {isEditingPeople
                    ? 'Edit names'
                    : currentItem.isTip || isLikelyTipItem(currentItem.name)
                    ? 'Split equally'
                    : 'Who ate?'}
                </span>
                {!isEditingPeople && (
                  <button
                    type="button"
                    className="deck-people-edit-btn"
                    aria-label="Edit people names"
                    title="Edit people names"
                    onClick={() => setIsEditingPeople(true)}
                  >
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    <span>Edit</span>
                  </button>
                )}
              </div>
              {isEditingPeople ? (
                <button
                  type="button"
                  className="deck-dish-edit-done"
                  onClick={() => setIsEditingPeople(false)}
                >
                  Done
                </button>
              ) : (() => {
                const showShareRest =
                  expectedUnits > 1 &&
                  assignedUnits > 0 &&
                  expectedUnits - assignedUnits > 0.01 &&
                  activePeopleOnCurrent.length < people.length;
                return (
                  <div className="deck-pad-actions">
                    {showShareRest && (
                      <button
                        type="button"
                        className="deck-share-rest-btn"
                        onClick={handleShareRest}
                      >
                        Share rest ({formatQtyNum(expectedUnits - assignedUnits)})
                      </button>
                    )}
                    <button
                      type="button"
                      className={`deck-everyone-btn${allSelected ? ' active' : ''}`}
                      title="Toggle Everyone (Key 0 or A)"
                      onClick={handleEveryone}
                    >
                      {allSelected && <CheckIcon size={12} />}
                      <kbd className="kbd-num-badge mono" aria-hidden="true">0</kbd>
                      <span>Everyone</span>
                    </button>
                  </div>
                );
              })()}
            </div>

            <div
              className={`deck-people-grid${people.length >= 6 ? ' compact' : ''}${
                expectedUnits > 1 ? ' multi-qty' : ''
              }`}
            >
              {people.map((p, idx) => {
                const qty = currentItem.shares[p.id] || 0;
                const isSelected = qty > 0;
                const softTint = tintForColor(p.color);
                const showNameFinger =
                  idx === 0 &&
                  !hasSelection &&
                  !isEditingPeople &&
                  (forceNameFinger || (!hasPickedOnce && safeIdx === 0));

                if (isEditingPeople) {
                  return (
                    <div
                      key={p.id}
                      className="deck-person-tile deck-person-editing"
                      style={
                        {
                          '--tile-color': p.color,
                          '--tile-dark-color': darkColorForColor(p.color),
                          '--tile-tint': softTint,
                          '--tile-dark-tint': darkTintForColor(p.color),
                        } as React.CSSProperties
                      }
                    >
                      <input
                        ref={(el) => {
                          renameInputRefs.current[idx] = el;
                        }}
                        type="text"
                        enterKeyHint={idx < people.length - 1 ? 'next' : 'done'}
                        className="deck-person-rename-input"
                        defaultValue={p.name}
                        placeholder={`Person ${idx + 1}`}
                        aria-label={`Rename ${p.name}`}
                        autoFocus={idx === 0}
                        onFocus={(e) => {
                          if (/^person\s*\d+$/i.test(e.currentTarget.value.trim())) {
                            e.currentTarget.value = '';
                          }
                        }}
                        onBlur={(e) => {
                          const trimmed = e.target.value.trim();
                          if (trimmed && trimmed !== p.name) {
                            onRenamePerson(p.id, trimmed);
                          } else if (!trimmed) {
                            e.target.value = p.name;
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const trimmed = e.currentTarget.value.trim();
                            if (trimmed && trimmed !== p.name) {
                              onRenamePerson(p.id, trimmed);
                            } else if (!trimmed) {
                              e.currentTarget.value = p.name;
                            }
                            const nextInput = renameInputRefs.current[idx + 1];
                            if (nextInput) {
                              nextInput.focus();
                            } else {
                              setIsEditingPeople(false);
                            }
                          }
                          if (e.key === 'Escape') setIsEditingPeople(false);
                        }}
                      />
                    </div>
                  );
                }

                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`deck-person-tile${isSelected ? ' selected' : ''}${
                      showNameFinger ? ' finger-target' : ''
                    }`}
                    style={
                      {
                        '--tile-color': p.color,
                        '--tile-dark-color': darkColorForColor(p.color),
                        '--tile-tint': softTint,
                        '--tile-dark-tint': darkTintForColor(p.color),
                      } as React.CSSProperties
                    }
                    onClick={() => handleTogglePerson(p.id)}
                  >
                    <span className="deck-person-left">
                      {idx < 9 && (
                        <kbd className="kbd-num-badge mono" aria-hidden="true">
                          {idx + 1}
                        </kbd>
                      )}
                      <span className="deck-person-name">{p.name}</span>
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
                          onClick={(e) => {
                            e.stopPropagation();
                            onAdjustQty(currentItem.id, p.id, -1);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              onAdjustQty(currentItem.id, p.id, -1);
                            }
                          }}
                        >
                          <MinusIcon size={10} />
                        </span>
                        <span className="deck-qty-val" style={{ color: p.color }}>
                          {formatQtyNum(qty)}×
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
                          onClick={(e) => {
                            e.stopPropagation();
                            onAdjustQty(currentItem.id, p.id, 1);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              onAdjustQty(currentItem.id, p.id, 1);
                            }
                          }}
                        >
                          <PlusIcon size={10} />
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}

              {isEditingPeople && people.length < 30 && (
                <button
                  type="button"
                  className="deck-add-person-tile"
                  onClick={onAddPerson}
                >
                  <PlusIcon size={12} />
                  <span>Person</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Previous card gliding smoothly back in from the right when swiping left / tapping Back */}
        {prevItem && (() => {
          const prevQtyMatch = prevItem.name.match(/\(x(\d+)\)\s*$/i);
          const prevExpectedUnits = prevQtyMatch
            ? Math.max(1, parseInt(prevQtyMatch[1], 10))
            : 1;
          const prevIsMulti = prevExpectedUnits > 1;
          return (
          <div
            key={`ret-${prevItem.id}`}
            className={`deck-card deck-ticket-card deck-card-returning${
              isDragging ? ' dragging' : ''
            }`}
            aria-hidden="true"
            style={{
              ...prevCardStyle,
              transform: `translateX(${(1 - backPullProgress) * 115}%) rotate(${
                (1 - backPullProgress) * 7
              }deg)`,
              opacity: backPullProgress > 0 ? 1 : 0,
              visibility: backPullProgress > 0 ? 'visible' : 'hidden',
            }}
          >
            <div className="deck-ink-canvas" aria-hidden="true">
              {(() => {
                const rawOrder = pickOrderByItem[prevItem.id] ?? [];
                const activeIds = prevActivePeople.map((p) => p.id);
                const orderedPrev = [
                  ...rawOrder.filter((id) => activeIds.includes(id)),
                  ...activeIds.filter((id) => !rawOrder.includes(id)),
                ];
                const totalPrev = orderedPrev.length;
                const zMap = layerZByItem[prevItem.id] ?? {};
                const firstColor =
                  people.find((p) => p.id === orderedPrev[0])?.color ??
                  prevActivePeople[0]?.color;
                const lastColor =
                  people.find((p) => p.id === orderedPrev[orderedPrev.length - 1])?.color ??
                  prevActivePeople[prevActivePeople.length - 1]?.color;
                return (
                  <>
                    {orderedPrev.map((pid, orderIdx) => {
                      const idx = people.findIndex((x) => x.id === pid);
                      const p = people[idx];
                      if (!p) return null;
                      const origin = getTileOrigin(idx, people.length);
                      const radius =
                        orderIdx === 0
                          ? '145%'
                          : totalPrev === 2
                          ? '56%'
                          : totalPrev === 3
                          ? '46%'
                          : totalPrev === 4
                          ? '40%'
                          : '34%';
                      return (
                        <span
                          key={p.id}
                          className={`deck-ink-drop active static${
                            orderIdx === 0 ? ' primary' : ''
                          }`}
                          style={
                            {
                              '--ink-color': p.color,
                              '--ink-wash': washForColor(p.color),
                              '--ink-dark-wash': darkWashForColor(p.color),
                              '--ink-ox': origin.x,
                              '--ink-oy': origin.y,
                              '--ink-radius': radius,
                              zIndex: orderIdx === 0 ? 1 : zMap[p.id] ?? orderIdx + 2,
                            } as React.CSSProperties
                          }
                        />
                      );
                    })}
                    {firstColor && lastColor && (
                      <span
                        className="deck-disco-sweep"
                        style={{
                          background: `conic-gradient(from 0deg at 50% 30%, transparent 0deg, ${darkWashForColor(firstColor)} 28deg, transparent 62deg, ${darkWashForColor(lastColor)} 195deg, transparent 235deg)`,
                        }}
                      />
                    )}
                  </>
                );
              })()}
            </div>
            <div className="deck-ticket-dish">
              <div className="deck-card-top">
                <div className="deck-card-tags">
                  {renderCategoryBadge(prevItem)}
                  {prevAllSelected && <span className="deck-shared-stamp">Shared</span>}
                </div>
                <span className="deck-card-action-btn">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                </span>
              </div>
              <div className="deck-card-center">
                <div className="deck-card-name">{prevItem.name}</div>
                <div className="deck-card-price-row">
                  <div className="deck-card-price">
                    {formatINR(prevItem.price, 0)}
                  </div>
                  {prevIsMulti && (() => {
                    const asg = Object.values(prevItem.shares).reduce(
                      (s, v) => s + (v || 0),
                      0
                    );
                    const matched = Math.abs(asg - prevExpectedUnits) < 0.02;
                    return (
                      <span
                        className={`deck-unit-pill${matched ? ' matched' : ''}`}
                      >
                        <span>
                          {formatQtyNum(asg)}/{prevExpectedUnits}
                        </span>
                        {matched ? <CheckIcon size={10} /> : <span>qty</span>}
                      </span>
                    );
                  })()}
                </div>
              </div>
            </div>
            <div className="deck-ticket-pad">
              <div className="deck-pad-head">
                <div className="deck-pad-title-group">
                  <span className="deck-pad-label">Who ate?</span>
                  <span className="deck-people-edit-btn">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    <span>Edit</span>
                  </span>
                </div>
                <div className="deck-pad-actions">
                  {(() => {
                    const asg = Object.values(prevItem.shares).reduce((s, v) => s + (v || 0), 0);
                    const showRest = prevIsMulti && asg > 0 && prevExpectedUnits - asg > 0.01 && prevActivePeople.length < people.length;
                    return showRest ? (
                      <span className="deck-share-rest-btn">
                        Share rest ({formatQtyNum(prevExpectedUnits - asg)})
                      </span>
                    ) : null;
                  })()}
                  <span className={`deck-everyone-btn${prevAllSelected ? ' active' : ''}`}>
                    {prevAllSelected && <CheckIcon size={12} />}
                    <span>Everyone</span>
                  </span>
                </div>
              </div>
              <div className={`deck-people-grid${people.length >= 6 ? ' compact' : ''}${prevIsMulti ? ' multi-qty' : ''}`}>
                {people.map((p) => {
                  const qty = prevItem.shares[p.id] || 0;
                  const isSel = qty > 0;
                  return (
                    <div
                      key={p.id}
                      className={`deck-person-tile${isSel ? ' selected' : ''}`}
                      style={
                        {
                          '--tile-color': p.color,
                          '--tile-dark-color': darkColorForColor(p.color),
                          '--tile-tint': tintForColor(p.color),
                          '--tile-dark-tint': darkTintForColor(p.color),
                        } as React.CSSProperties
                      }
                    >
                      <span className="deck-person-left">
                        <span className="deck-person-name">{p.name}</span>
                      </span>
                      {isSel && (
                        <span className="deck-qty-stepper">
                          <span className="deck-qty-step-btn">
                            <MinusIcon size={10} />
                          </span>
                          <span className="deck-qty-val" style={{ color: p.color }}>
                            {formatQtyNum(qty)}×
                          </span>
                          <span
                            className="deck-qty-step-btn"
                            style={{
                              background: p.color,
                              color: '#ffffff',
                              borderColor: p.color,
                            }}
                          >
                            <PlusIcon size={10} />
                          </span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          );
        })()}
      </div>

      {/* Bottom Controls */}
      <div className="deck-nav-row">
        <button
          type="button"
          className="deck-back-btn"
          disabled={safeIdx === 0}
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
            ? 'Select who ate this'
            : safeIdx + 1 >= items.length
            ? 'See final split'
            : 'Next dish'}
        </button>
      </div>

      {showAllItems && (
        <div
          className="deck-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="All bill items"
          onClick={() => setShowAllItems(false)}
        >
          <div
            className="deck-items-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="deck-drawer-head">
              <div>
                <h3 className="deck-drawer-title">All items ({items.length})</h3>
                <p className="deck-drawer-sub">
                  Menu {formatINR(items.reduce((s, i) => s + (Number(i.price) || 0), 0), 0)} ·{' '}
                  {assignedCount}/{items.length} assigned
                </p>
              </div>
              <button
                type="button"
                className="deck-drawer-close"
                aria-label="Close items list"
                onClick={() => setShowAllItems(false)}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="deck-drawer-list">
              {items.map((it, idx) => {
                const assigned = people.filter((p) => (it.shares[p.id] || 0) > 0);
                const isCurrent = idx === safeIdx;
                return (
                  <button
                    key={it.id}
                    type="button"
                    className={`deck-drawer-row${isCurrent ? ' current' : ''}`}
                    onClick={() => {
                      setCurrentIdx(idx);
                      setShowAllItems(false);
                    }}
                  >
                    <span className="deck-drawer-idx">{idx + 1}</span>
                    <div className="deck-drawer-main">
                      <div className="deck-drawer-name-line">
                        <span className="deck-drawer-name">{it.name}</span>
                        {((it.taxPct || 0) > 5 || it.isAlcohol) && (
                          <span className="deck-drawer-vat">
                            <AlcoholGlassIcon size={10} />
                            <span>
                              {(it.taxPct || 0) > 0 ? `${it.taxPct}% VAT` : 'Alcohol'}
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="deck-drawer-meta">
                        {assigned.length > 0 ? (
                          <span className="deck-drawer-people">
                            {assigned.map((p) => (
                              <span
                                key={p.id}
                                className="deck-drawer-dot"
                                style={{ background: p.color }}
                                title={p.name}
                              />
                            ))}
                            <span>
                              {assigned.length === people.length
                                ? 'Everyone'
                                : assigned.map((p) => p.name).join(', ')}
                            </span>
                          </span>
                        ) : (
                          <span className="deck-drawer-unassigned">Assign</span>
                        )}
                      </div>
                    </div>
                    <span className="deck-drawer-price">
                      {formatINR(it.price, 0)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="deck-drawer-foot">
              {(() => {
                const menuSubtotal = items.reduce(
                  (s, i) => s + (Number(i.price) || 0),
                  0
                );
                const receiptLines = billVerification?.taxLines ?? [];
                const showBreakup =
                  taxBreakdown.length > 0 || receiptLines.length > 0;
                return (
                  <>
                    {showBreakup && (
                      <div className="deck-drawer-breakup">
                        <div className="deck-drawer-breakup-row">
                          <span>Sub Total</span>
                          <span className="mono">{formatINR(menuSubtotal, 0)}</span>
                        </div>
                        {receiptLines.length > 0
                          ? receiptLines.map((tl, idx) => (
                              <div key={idx} className="deck-drawer-breakup-row">
                                <span>{tl.label}</span>
                                <span className="mono">
                                  {tl.amount < 0
                                    ? `−${formatINR(Math.abs(tl.amount), 2)}`
                                    : `+${formatINR(tl.amount, 2)}`}
                                </span>
                              </div>
                            ))
                          : taxBreakdown.map((b) => (
                              <div key={b.rate} className="deck-drawer-breakup-row">
                                <span>
                                  {b.label} · on {formatINR(b.taxableAmount, 0)}
                                </span>
                                <span className="mono">
                                  +{formatINR(b.taxAmount, 2)}
                                </span>
                              </div>
                            ))}
                      </div>
                    )}
                    <div className="deck-drawer-foot-bar">
                      <div className="deck-drawer-foot-total">
                        <span>Bill total</span>
                        <strong className="mono">{formatINR(billTotal, 0)}</strong>
                      </div>
                      <button
                        type="button"
                        className="deck-drawer-add-btn"
                        onClick={() => {
                          setShowAllItems(false);
                          setAddingDish(true);
                        }}
                      >
                        <PlusIcon size={12} />
                        <span>Add missing item</span>
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
