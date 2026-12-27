'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BillItem, formatINR, Person, tintForColor } from '@/lib/split';
import '@/app/deck/deck.css';

interface DeckViewProps {
  people: Person[];
  items: BillItem[];
  onTogglePerson: (itemId: string, personId: string) => void;
  onAdjustQty: (itemId: string, personId: string, delta: number) => void;
  onSetEveryone: (itemId: string, enable: boolean) => void;
  onEditItemName: (itemId: string, name: string) => void;
  onEditItemPrice: (itemId: string, price: number) => void;
  onDeleteItem: (itemId: string) => void;
  onAddItem: (name: string, price: number) => void;
  onAddPerson: () => void;
  onRenamePerson: (personId: string, name: string) => void;
  onFinishDeck: () => void;
  onNotify: (msg: string) => void;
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
  const col = idx % cols;
  const x =
    cols === 3
      ? col === 0
        ? '14%'
        : col === 1
        ? '50%'
        : '86%'
      : col === 0
      ? '15%'
      : '85%';
  return { x, y: '100%' };
}

function getCardBorderStyle(
  activePeople: Person[],
  allSelected: boolean
): React.CSSProperties {
  if (activePeople.length === 0) {
    return {
      borderColor: 'rgba(20, 20, 19, 0.14)',
    };
  }
  return {
    borderColor: allSelected
      ? 'rgba(21, 122, 75, 0.55)'
      : `color-mix(in srgb, ${activePeople[0].color} 52%, rgba(20, 20, 19, 0.18))`,
  };
}

export default function DeckView({
  people,
  items,
  onTogglePerson,
  onAdjustQty,
  onSetEveryone,
  onEditItemName,
  onEditItemPrice,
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

  // Inline editing states (dish name, dish price, person name)
  const [editingField, setEditingField] = useState<'name' | 'price' | null>(null);
  const [editDraft, setEditDraft] = useState<string>('');
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [personDraft, setPersonDraft] = useState<string>('');

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => cancelLongPress();
  }, []);

  // Clamp index if items shrink
  const safeIdx = Math.min(currentIdx, Math.max(0, items.length - 1));
  const currentItem = items[safeIdx] ?? null;
  const prevItem = safeIdx > 0 ? items[safeIdx - 1] : null;
  const nextItem = items[safeIdx + 1] ?? null;

  useEffect(() => {
    setEditingField(null);
  }, [safeIdx]);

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
        onFinishDeck();
      } else {
        setCurrentIdx(safeIdx + 1);
      }
    }, 220);
  };
  goNextRef.current = goNext;

  const goPrev = () => {
    if (flyDir || safeIdx <= 0) return;
    setForceNameFinger(false);
    setDragX(0);
    setFlyDir('prev');
    setTimeout(() => {
      setFlyDir(null);
      setCurrentIdx(Math.max(0, safeIdx - 1));
    }, 220);
  };

  const handleTogglePerson = (personId: string) => {
    if (!currentItem) return;
    setHasPickedOnce(true);
    setForceNameFinger(false);
    onTogglePerson(currentItem.id, personId);
  };

  const handleEveryone = () => {
    if (!currentItem || flyDir) return;
    setHasPickedOnce(true);
    setForceNameFinger(false);
    const allOn = people.every((p) => (currentItem.shares[p.id] || 0) > 0);
    onSetEveryone(currentItem.id, !allOn);
    if (!allOn) {
      setTimeout(() => {
        goNextRef.current(true);
      }, 240);
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (editingField) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !dragStartRef.current) return;
    const rawDx = e.clientX - dragStartRef.current.x;
    if (rawDx > 0 && !hasSelection) {
      setDragX(Math.min(28, rawDx * 0.22));
    } else if (rawDx < 0 && safeIdx === 0) {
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
    } else if (dragX < -70 && safeIdx > 0) {
      setHasSwipedOnce(true);
      goPrev();
    } else {
      setDragX(0);
    }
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
  const currentCardStyle = getCardBorderStyle(
    activePeopleOnCurrent,
    allSelected
  );

  const prevActivePeople = prevItem
    ? people.filter((p) => (prevItem.shares[p.id] || 0) > 0)
    : [];
  const prevAllSelected =
    !!prevItem && people.every((p) => (prevItem.shares[p.id] || 0) > 0);
  const prevCardStyle = getCardBorderStyle(prevActivePeople, prevAllSelected);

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

  const commitDishEdit = () => {
    if (editingField === 'name') {
      const trimmed = editDraft.trim();
      if (trimmed) onEditItemName(currentItem.id, trimmed);
    } else if (editingField === 'price') {
      const val = parseFloat(editDraft);
      if (Number.isFinite(val) && val > 0) onEditItemPrice(currentItem.id, val);
    }
    setEditingField(null);
  };

  const commitPersonRename = (personId: string) => {
    const trimmed = personDraft.trim();
    if (trimmed) onRenamePerson(personId, trimmed);
    setEditingPersonId(null);
  };

  return (
    <div className="deck-embedded">
      <div className="deck-progress-bar-wrap">
        <div className="deck-progress-meta">
          <span>
            Dish <span className="deck-progress-count">{safeIdx + 1}</span> of{' '}
            {items.length} · {assignedCount} assigned
          </span>
          <button
            type="button"
            className="deck-add-toggle-btn"
            onClick={() => setAddingDish((v) => !v)}
          >
            {addingDish ? 'Cancel' : '+ Add dish'}
          </button>
        </div>
        <div className="deck-progress-track">
          <div
            className="deck-progress-fill"
            style={{ width: `${((safeIdx + 1) / items.length) * 100}%` }}
          />
        </div>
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
                {safeIdx + 2} of {items.length}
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
            safeIdx === 0 &&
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
          <div
            className={`deck-ink-canvas${
              activePeopleOnCurrent.length >= 5
                ? ' layout-mosaic'
                : activePeopleOnCurrent.length >= 3
                ? ' layout-quad'
                : ''
            }`}
            aria-hidden="true"
          >
            {people.map((p, idx) => {
              const isSelected = (currentItem.shares[p.id] || 0) > 0;
              const origin = getTileOrigin(idx, people.length);
              return (
                <span
                  key={p.id}
                  className={`deck-ink-band${isSelected ? ' active' : ''}`}
                  style={
                    {
                      '--ink-color': p.color,
                      '--ink-ox': origin.x,
                      '--ink-oy': origin.y,
                    } as React.CSSProperties
                  }
                />
              );
            })}
          </div>

          {dragX > 35 && hasSelection && (
            <div className="deck-swipe-stamp">Next</div>
          )}

          <div className="deck-card-top">
            <span className="deck-card-index">
              {safeIdx + 1} of {items.length}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {allSelected && <span className="deck-shared-stamp">Shared</span>}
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
                <span className="deck-card-tax">+{currentItem.taxPct}% tax</span>
              ) : null}
              <button
                type="button"
                className="deck-card-delete-btn"
                aria-label={`Delete ${currentItem.name}`}
                title="Delete dish"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteItem(currentItem.id);
                }}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
              </button>
            </div>
          </div>

          <div className="deck-card-center">
            {editingField === 'name' ? (
              <input
                type="text"
                className="deck-inline-title-input"
                value={editDraft}
                autoFocus
                aria-label="Edit dish name"
                onPointerDown={(e) => e.stopPropagation()}
                onChange={(e) => setEditDraft(e.target.value)}
                onBlur={commitDishEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitDishEdit();
                  }
                  if (e.key === 'Escape') setEditingField(null);
                }}
              />
            ) : (
              <button
                type="button"
                className="deck-card-name deck-editable-btn"
                title="Tap to edit dish name"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setEditingField('name');
                  setEditDraft(currentItem.name);
                }}
              >
                {currentItem.name}
              </button>
            )}

            {editingField === 'price' ? (
              <div
                className="deck-inline-price-wrap"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <span>₹</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  className="deck-inline-price-input"
                  value={editDraft}
                  autoFocus
                  aria-label="Edit dish price"
                  onChange={(e) => setEditDraft(e.target.value)}
                  onBlur={commitDishEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitDishEdit();
                    }
                    if (e.key === 'Escape') setEditingField(null);
                  }}
                />
              </div>
            ) : (
              <button
                type="button"
                className="deck-card-price deck-editable-btn"
                title="Tap to edit dish price"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setEditingField('price');
                  setEditDraft(String(currentItem.price));
                }}
              >
                {formatINR(currentItem.price, 0)}
              </button>
            )}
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
            {!hasSwipedOnce && safeIdx === 0 && (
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
              transform: `translateX(${(1 - backPullProgress) * 115}%) rotate(${
                (1 - backPullProgress) * 9
              }deg)`,
              opacity: backPullProgress > 0 ? 0.25 + backPullProgress * 0.75 : 0,
            }}
          >
            <div
              className={`deck-ink-canvas${
                prevActivePeople.length >= 5
                  ? ' layout-mosaic'
                  : prevActivePeople.length >= 3
                  ? ' layout-quad'
                  : ''
              }`}
              aria-hidden="true"
            >
              {prevActivePeople.map((p) => {
                const idx = people.findIndex((x) => x.id === p.id);
                const origin = getTileOrigin(Math.max(0, idx), people.length);
                return (
                  <span
                    key={p.id}
                    className="deck-ink-band active static"
                    style={
                      {
                        '--ink-color': p.color,
                        '--ink-ox': origin.x,
                        '--ink-oy': origin.y,
                      } as React.CSSProperties
                    }
                  />
                );
              })}
            </div>
            <div className="deck-card-top">
              <span className="deck-card-index">
                {safeIdx} of {items.length}
              </span>
              {prevAllSelected && <span className="deck-shared-stamp">Shared</span>}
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

      {/* Person Picker Pad with inline rename + Add person */}
      <div className="deck-pad-head">
        <span className="deck-pad-label">Who ate this?</span>
        <button
          type="button"
          className={`deck-everyone-btn${allSelected ? ' active' : ''}`}
          onClick={handleEveryone}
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
        className={`deck-people-grid${people.length >= 6 ? ' compact' : ''}`}
      >
        {people.map((p, idx) => {
          const qty = currentItem.shares[p.id] || 0;
          const isSelected = qty > 0;
          const softTint = tintForColor(p.color);
          const showNameFinger =
            idx === 0 &&
            !hasSelection &&
            (forceNameFinger || (!hasPickedOnce && safeIdx === 0));
          const isEditingThisPerson = editingPersonId === p.id;

          if (isEditingThisPerson) {
            return (
              <div
                key={p.id}
                className="deck-person-tile deck-person-editing"
                style={{ borderColor: p.color, background: '#FFFFFF' }}
              >
                <input
                  type="text"
                  className="deck-person-rename-input"
                  value={personDraft}
                  autoFocus
                  aria-label={`Rename ${p.name}`}
                  onChange={(e) => setPersonDraft(e.target.value)}
                  onBlur={() => commitPersonRename(p.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitPersonRename(p.id);
                    }
                    if (e.key === 'Escape') setEditingPersonId(null);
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
              onPointerDown={() => {
                longPressTriggeredRef.current = false;
                cancelLongPress();
                longPressTimerRef.current = window.setTimeout(() => {
                  longPressTriggeredRef.current = true;
                  setEditingPersonId(p.id);
                  setPersonDraft(p.name);
                }, 480);
              }}
              onPointerUp={cancelLongPress}
              onPointerCancel={cancelLongPress}
              onPointerLeave={cancelLongPress}
              onDoubleClick={(e) => {
                e.preventDefault();
                cancelLongPress();
                setEditingPersonId(p.id);
                setPersonDraft(p.name);
              }}
              onClick={() => {
                if (longPressTriggeredRef.current) {
                  longPressTriggeredRef.current = false;
                  return;
                }
                handleTogglePerson(p.id);
              }}
            >
              <span className="deck-person-left">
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
                    +
                  </span>
                </span>
              )}
            </button>
          );
        })}

        {people.length < 30 && (
          <button
            type="button"
            className="deck-add-person-tile"
            onClick={onAddPerson}
          >
            + Person
          </button>
        )}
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
            ? 'Pick a person above'
            : safeIdx + 1 >= items.length
            ? 'See final split'
            : 'Next dish'}
        </button>
      </div>
    </div>
  );
}
