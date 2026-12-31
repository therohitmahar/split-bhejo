'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  BillItem,
  BillVerification,
  computeSplit,
  darkColorForColor,
  formatINR,
  formatWhatsAppSplit,
  inferBillTaxRates,
  isLikelyAlcoholItem,
  isLikelyTipItem,
  Person,
  PERSON_COLORS,
  tintForColor,
} from '@/lib/split';
import { scanReceiptPhotos } from '@/lib/ocr-client';
import BrandMark from '@/components/BrandMark';
import DeckView from '@/components/DeckView';
import PaidAmountStep from '@/components/PaidAmountStep';
import LandingDemo from '@/components/LandingDemo';
import AnimatedINR from '@/components/AnimatedINR';
import { playPaperTearSound } from '@/lib/sound';
import { initAnalytics, track, trackPageView } from '@/lib/analytics';

const DEFAULT_PEOPLE: Person[] = [
  { id: 'p1', name: 'Person 1', color: PERSON_COLORS[0] },
  { id: 'p2', name: 'Person 2', color: PERSON_COLORS[1] },
  { id: 'p3', name: 'Person 3', color: PERSON_COLORS[2] },
  { id: 'p4', name: 'Person 4', color: PERSON_COLORS[3] },
];

const FRIENDS_DEMO_PEOPLE: Person[] = [
  { id: 'f1', name: 'Rachel', color: PERSON_COLORS[0] },
  { id: 'f2', name: 'Monica', color: PERSON_COLORS[1] },
  { id: 'f3', name: 'Phoebe', color: PERSON_COLORS[2] },
  { id: 'f4', name: 'Joey', color: PERSON_COLORS[3] },
  { id: 'f5', name: 'Chandler', color: PERSON_COLORS[4] },
  { id: 'f6', name: 'Ross', color: PERSON_COLORS[5] },
];

const FRIENDS_DEMO_ITEMS: BillItem[] = [
  { id: 'fi1', name: 'Central Perk Cappuccino (x3)', price: 780, taxPct: 5, shares: {} },
  { id: 'fi2', name: 'Joey’s Meatball Sub', price: 420, taxPct: 5, shares: {} },
  { id: 'fi3', name: 'Blueberry Muffins (x4)', price: 640, taxPct: 5, shares: {} },
  { id: 'fi4', name: 'Moist Maker Sandwich', price: 390, taxPct: 5, shares: {} },
  { id: 'fi5', name: 'Phoebe’s Chamomile Tea', price: 220, taxPct: 5, shares: {} },
  { id: 'fi6', name: 'Mama’s Little Bakery Cheesecake (x2)', price: 720, taxPct: 5, shares: {} },
  { id: 'fi7', name: 'Iced Caramel Latte (x2)', price: 540, taxPct: 5, shares: {} },
];

const ONBOARD_KEY = 'tab_onboard_done_v1';
const DRAFT_KEY = 'tab_current_draft_v1';
const HISTORY_KEY = 'tab_saved_splits_v1';

function createSplitId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `split_${crypto.randomUUID()}`;
  }
  return `split_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

interface SavedSplit {
  id: string;
  savedAt: string;
  title: string;
  people: Person[];
  items: BillItem[];
  paidAmount: number;
  billVerification?: BillVerification | null;
}

interface UploadedPhoto {
  name: string;
  url: string;
}

type DragPayload =
  | { type: 'person'; id: string }
  | { type: 'item'; id: string }
  | null;

function ReceiptZigZag({ flip = false }: { flip?: boolean }) {
  // Authentic 80mm thermal POS tear-bar serration (36 fine teeth across 360px)
  const teeth = 36;
  const step = 360 / teeth;
  const points: string[] = [];
  if (flip) {
    points.push('M0,0 L360,0 L360,1');
    for (let i = teeth - 1; i >= 0; i--) {
      const mid = i * step + step / 2;
      const left = i * step;
      points.push(`L${mid},7 L${left},1`);
    }
    points.push('Z');
  } else {
    points.push('M0,7 L0,6');
    for (let i = 0; i < teeth; i++) {
      const mid = i * step + step / 2;
      const right = (i + 1) * step;
      points.push(`L${mid},0 L${right},6`);
    }
    points.push('L360,7 Z');
  }
  return (
    <svg
      className={flip ? 'receipt-zig-bottom' : 'receipt-zig'}
      viewBox="0 0 360 7"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path fill="currentColor" d={points.join(' ')} />
    </svg>
  );
}

function capitalizeFirst(s: string) {
  const trimmed = s.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : '';
}

function GripIcon() {
  return (
    <span className="drag-grip" aria-hidden="true">
      <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor">
        <circle cx="3" cy="3" r="1.15" />
        <circle cx="7" cy="3" r="1.15" />
        <circle cx="3" cy="7" r="1.15" />
        <circle cx="7" cy="7" r="1.15" />
        <circle cx="3" cy="11" r="1.15" />
        <circle cx="7" cy="11" r="1.15" />
      </svg>
    </span>
  );
}

export default function BillSplitter() {
  const [people, setPeople] = useState<Person[]>(DEFAULT_PEOPLE);
  const peopleRef = useRef<Person[]>(people);
  peopleRef.current = people;
  const [items, setItems] = useState<BillItem[]>([]);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [paidInputDraft, setPaidInputDraft] = useState<string>('');
  const paidInputFocusedRef = useRef<boolean>(false);
  const [activeBrush, setActiveBrush] = useState<string>('p1');
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [editingNameDraft, setEditingNameDraft] = useState<string>('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingItemDraft, setEditingItemDraft] = useState<string>('');
  const [focusedListItemId, setFocusedListItemId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'bill' | 'split'>('bill');
  const [billMode, setBillMode] = useState<'deck' | 'list'>('deck');
  const [forceLanding, setForceLanding] = useState<boolean>(false);
  const [expandedPeople, setExpandedPeople] = useState<Set<string>>(new Set());
  const [hasExpandedPersonOnce, setHasExpandedPersonOnce] = useState<boolean>(false);
  const [savedSplits, setSavedSplits] = useState<SavedSplit[]>([]);
  const [currentSplitId, setCurrentSplitId] = useState<string>(() => createSplitId());
  const [paidConfigured, setPaidConfigured] = useState<boolean>(false);
  const [billVerification, setBillVerification] = useState<BillVerification | null>(null);
  const [showTaxBreakdown, setShowTaxBreakdown] = useState<boolean>(false);
  const [taxDrawerDragY, setTaxDrawerDragY] = useState<number>(0);
  const taxDrawerStartYRef = useRef<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [manualMode, setManualMode] = useState<boolean>(false);

  // Filter / Search (special large-bill behavior)
  const [itemFilter, setItemFilter] = useState<'all' | 'unassigned' | 'active'>('all');
  const [itemSearch, setItemSearch] = useState<string>('');

  // Quick-add form
  const [newItemName, setNewItemName] = useState<string>('');
  const [newItemPrice, setNewItemPrice] = useState<string>('');

  // Photos & scanning modal
  const [uploadedPhotos, setUploadedPhotos] = useState<UploadedPhoto[]>([]);
  const uploadedFilesRef = useRef<File[]>([]);
  const scanRunIdRef = useRef<number>(0);
  const [lightboxPhoto, setLightboxPhoto] = useState<UploadedPhoto | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [editPaidOpen, setEditPaidOpen] = useState<boolean>(false);
  const [editPaidDraft, setEditPaidDraft] = useState<string>('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [printedSubtotalCheck, setPrintedSubtotalCheck] = useState<number | null>(null);
  const [scanModalState, setScanModalState] = useState<{
    open: boolean;
    scanning: boolean;
    message: string;
    progress: number;
    foundCount: number;
  }>({ open: false, scanning: false, message: '', progress: 0, foundCount: 0 });
  const modalCountPickedRef = useRef<boolean>(false);
  const modalAutoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [modalAutoAdvancing, setModalAutoAdvancing] = useState<boolean>(false);
  const [tearOverlay, setTearOverlay] = useState<{ active: boolean; label: string }>({
    active: false,
    label: '',
  });
  const tearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerBillTear = (itemCount: number) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    playPaperTearSound();
    if (tearTimerRef.current) clearTimeout(tearTimerRef.current);
    setTearOverlay({
      active: true,
      label: `${itemCount} ${itemCount === 1 ? 'dish' : 'dishes'} ready`,
    });
    tearTimerRef.current = setTimeout(() => {
      setTearOverlay((t) => ({ ...t, active: false }));
      tearTimerRef.current = null;
    }, 1420);
  };

  const cancelModalAutoAdvance = () => {
    if (modalAutoCloseTimerRef.current) {
      clearTimeout(modalAutoCloseTimerRef.current);
      modalAutoCloseTimerRef.current = null;
    }
    setModalAutoAdvancing(false);
  };

  // Drag & Drop state
  const dragPayloadRef = useRef<DragPayload>(null);
  const [activeDragType, setActiveDragType] = useState<'person' | 'item' | null>(null);
  const [dropTargetItemId, setDropTargetItemId] = useState<string | null>(null);
  const [dropTargetPersonId, setDropTargetPersonId] = useState<string | null>(null);
  const [isFileDragOver, setIsFileDragOver] = useState<boolean>(false);
  const fileDragDepthRef = useRef<number>(0);

  // Compact floating pill drag image so dragged items never cover drop targets
  const setCompactDragGhost = (
    e: React.DragEvent,
    label: string,
    accentColor?: string
  ) => {
    const ghost = document.createElement('div');
    ghost.textContent = label;
    Object.assign(ghost.style, {
      position: 'fixed',
      top: '-999px',
      left: '-999px',
      padding: '6px 12px',
      borderRadius: '999px',
      background: accentColor || '#141413',
      color: '#FFFFFF',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12.5px',
      fontWeight: '600',
      whiteSpace: 'nowrap',
      maxWidth: '210px',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      boxShadow: '0 6px 16px rgba(20, 20, 19, 0.24)',
      pointerEvents: 'none',
    });
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 18, 16);
    requestAnimationFrame(() => ghost.remove());
  };

  // Toast & Reactive Onboarding Nudge
  const [toastMsg, setToastMsg] = useState<string>('');
  const [toastVisible, setToastVisible] = useState<boolean>(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [nudge, setNudge] = useState<{ visible: boolean; title: string; body: string }>({
    visible: false,
    title: '',
    body: '',
  });
  const onboardRef = useRef({
    done: false,
    hasInteractedBill: false,
    hasVisitedSplit: false,
    timerId: null as ReturnType<typeof setTimeout> | null,
  });

  // Theme state (synced with data-theme on <html> & localStorage)
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const themeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    if (current === 'dark' || current === 'light') {
      setTheme(current);
    } else if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      document.documentElement.dataset.theme = 'dark';
      setTheme('dark');
    }
  }, []);

  const toggleTheme = () => {
    const next: 'light' | 'dark' = theme === 'dark' ? 'light' : 'dark';
    track('theme_toggled', { theme: next });
    const applyTheme = () => {
      document.documentElement.dataset.theme = next;
      flushSync(() => setTheme(next));
      try {
        localStorage.setItem('split_bhejo_theme', next);
      } catch {
        // ignore storage quota errors
      }
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'dark' ? '#111D18' : '#F8F7F0');
    };

    const prefersReduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => {
        ready: Promise<void>;
        finished: Promise<void>;
      };
    };

    if (!docWithVT.startViewTransition || prefersReduced || !themeBtnRef.current) {
      applyTheme();
      return;
    }

    const { top, left, width, height } =
      themeBtnRef.current.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const viewportW = Math.max(window.innerWidth, document.documentElement.clientWidth);
    const viewportH = Math.max(window.innerHeight, document.documentElement.clientHeight);
    const maxRadius =
      Math.hypot(Math.max(x, viewportW - x), Math.max(y, viewportH - y)) * 1.15;

    document.documentElement.classList.add('theme-transitioning');

    const transition = docWithVT.startViewTransition(() => {
      applyTheme();
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 450,
            easing: 'ease-in-out',
            fill: 'forwards',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        // fallback already applied inside callback
      });

    transition.finished
      .finally(() => {
        document.documentElement.classList.remove('theme-transitioning');
      })
      .catch(() => {});
  };

  // Refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const newItemNameRef = useRef<HTMLInputElement | null>(null);
  const modalNameInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const scanDialogRef = useRef<HTMLDialogElement | null>(null);
  const lightboxDialogRef = useRef<HTMLDialogElement | null>(null);
  const shortcutsDialogRef = useRef<HTMLDialogElement | null>(null);
  const paidEditorDialogRef = useRef<HTMLDialogElement | null>(null);
  const historyDialogRef = useRef<HTMLDialogElement | null>(null);
  const idCounterRef = useRef<number>(100);
  const uid = (prefix: string) => `${prefix}${++idCounterRef.current}`;

  const pushPageQuery = (
    page: 'home' | 'deck' | 'list' | 'split',
    replace = false
  ) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const current = url.searchParams.get('page') || 'home';
    if (current === page && !replace) return;
    if (page === 'home') url.searchParams.delete('page');
    else url.searchParams.set('page', page);
    if (replace) {
      window.history.replaceState({ page }, '', url.pathname + url.search);
    } else {
      window.history.pushState({ page }, '', url.pathname + url.search);
    }
  };

  const navigateToPage = (
    page: 'home' | 'deck' | 'list' | 'split',
    options?: { replace?: boolean; skipHistory?: boolean }
  ) => {
    if (page === 'home') {
      setForceLanding(true);
      setManualMode(false);
      setMobileView('bill');
    } else if (page === 'deck') {
      setForceLanding(false);
      setMobileView('bill');
      setBillMode('deck');
    } else if (page === 'list') {
      setForceLanding(false);
      setMobileView('bill');
      setBillMode('list');
    } else if (page === 'split') {
      setForceLanding(false);
      setMobileView('split');
      markSplitInteraction();
    }
    if (!options?.skipHistory) {
      pushPageQuery(page, options?.replace);
    }
    trackPageView(page);
  };

  // Initialize PostHog analytics once on mount (no-op on localhost/dev)
  useEffect(() => {
    initAnalytics();
    const params = new URLSearchParams(window.location.search);
    const initial = params.get('page');
    trackPageView(
      initial === 'deck' || initial === 'split' || initial === 'list'
        ? initial
        : 'home'
    );
  }, []);

  // Hydrate saved history, in-progress draft, and ?page= query on mount
  useEffect(() => {
    let loadedItemsCount = 0;
    try {
      const rawHistory = localStorage.getItem(HISTORY_KEY);
      if (rawHistory) {
        const parsed = JSON.parse(rawHistory);
        if (Array.isArray(parsed)) {
          // Ensure every history entry has a guaranteed unique ID (migrates any legacy colliding IDs)
          const seenIds = new Set<string>();
          let migrated = false;
          const normalized: SavedSplit[] = parsed.map((entry: SavedSplit) => {
            let id = typeof entry.id === 'string' && entry.id.trim() ? entry.id : '';
            if (!id || seenIds.has(id)) {
              id = createSplitId();
              migrated = true;
            }
            seenIds.add(id);
            return { ...entry, id };
          });
          setSavedSplits(normalized);
          if (migrated) {
            localStorage.setItem(HISTORY_KEY, JSON.stringify(normalized));
          }
        }
      }
      const rawDraft = localStorage.getItem(DRAFT_KEY);
      if (rawDraft) {
        const d = JSON.parse(rawDraft);
        if (typeof d.id === 'string' && d.id.trim()) {
          setCurrentSplitId(d.id);
        }
        if (Array.isArray(d.people) && d.people.length > 0) {
          setPeople(d.people);
          setActiveBrush(d.people[0].id);
        }
        if (Array.isArray(d.items)) {
          setItems(d.items);
          loadedItemsCount = d.items.length;
        }
        if (typeof d.paidAmount === 'number') setPaidAmount(d.paidAmount);
        if (typeof d.paidConfigured === 'boolean') setPaidConfigured(d.paidConfigured);
        if (d.billVerification && typeof d.billVerification === 'object') {
          setBillVerification(d.billVerification);
        }
      }
    } catch {
      // Ignore corrupt storage
    }

    if (typeof window !== 'undefined') {
      const qp = new URLSearchParams(window.location.search).get('page');
      if (qp === 'deck' || qp === 'bill') {
        setBillMode('deck');
        setMobileView('bill');
        setForceLanding(false);
        if (loadedItemsCount === 0) setManualMode(true);
      } else if (qp === 'split' && loadedItemsCount > 0) {
        setBillMode('deck');
        setMobileView('split');
        setForceLanding(false);
      } else if (loadedItemsCount > 0 && !qp) {
        // Fresh visit to "/" with an existing bill: show Landing so user can choose
        // "Continue last bill" (with paper-tear transition) or start a new one.
        setBillMode('deck');
        setForceLanding(true);
      } else {
        setBillMode('deck');
      }
    }

    setHydrated(true);
  }, []);

  // Support browser Back / Forward navigation across ?page=home | deck | list | split
  useEffect(() => {
    const onPopState = () => {
      const qp = new URLSearchParams(window.location.search).get('page');
      if (qp === 'deck') {
        navigateToPage('deck', { skipHistory: true });
      } else if (qp === 'list') {
        setManualMode(true);
        navigateToPage('list', { skipHistory: true });
      } else if (qp === 'split') {
        navigateToPage('split', { skipHistory: true });
      } else {
        navigateToPage('home', { skipHistory: true });
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Auto-save active draft to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          id: currentSplitId,
          people,
          items,
          paidAmount,
          paidConfigured,
          billVerification,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [hydrated, currentSplitId, people, items, paidAmount, paidConfigured, billVerification]);

  // Keep the paid-amount text field synced when paidAmount updates externally (scan, demo, reset, history)
  useEffect(() => {
    if (paidInputFocusedRef.current) return;
    setPaidInputDraft(paidAmount > 0 ? String(paidAmount) : '');
  }, [paidAmount]);

  // Sync native <dialog> for History
  useEffect(() => {
    const dlg = historyDialogRef.current;
    if (!dlg) return;
    if (historyOpen && !dlg.open) dlg.showModal();
    if (!historyOpen && dlg.open) dlg.close();
  }, [historyOpen]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastVisible(false), 2200);
  };

  // Sync native <dialog> open/close for Upload Modal
  useEffect(() => {
    const dlg = scanDialogRef.current;
    if (!dlg) return;
    if (scanModalState.open && !dlg.open) dlg.showModal();
    if (!scanModalState.open && dlg.open) dlg.close();
  }, [scanModalState.open]);

  // Sync native <dialog> open/close for Photo Lightbox
  useEffect(() => {
    const dlg = paidEditorDialogRef.current;
    if (!dlg) return;
    if (editPaidOpen && !dlg.open) dlg.showModal();
    if (!editPaidOpen && dlg.open) dlg.close();
  }, [editPaidOpen]);

  useEffect(() => {
    const dlg = shortcutsDialogRef.current;
    if (!dlg) return;
    if (shortcutsOpen && !dlg.open) dlg.showModal();
    if (!shortcutsOpen && dlg.open) dlg.close();
  }, [shortcutsOpen]);

  // Close tax breakdown drawer on Esc
  useEffect(() => {
    if (!showTaxBreakdown) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowTaxBreakdown(false);
        setTaxDrawerDragY(0);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [showTaxBreakdown]);

  // Global '?' shortcut to toggle personalized keyboard shortcuts guide on desktop
  useEffect(() => {
    const onHelpKey = (e: KeyboardEvent) => {
      if (e.key !== '?') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      setShortcutsOpen((prev) => !prev);
    };
    window.addEventListener('keydown', onHelpKey);
    return () => window.removeEventListener('keydown', onHelpKey);
  }, []);

  useEffect(() => {
    const dlg = lightboxDialogRef.current;
    if (!dlg) return;
    if (lightboxPhoto && !dlg.open) dlg.showModal();
    if (!lightboxPhoto && dlg.open) dlg.close();
  }, [lightboxPhoto]);

  // Reactive Onboarding (7s idle nudge for first-time users, pauses when tab hidden)
  const scheduleIdleNudge = () => {
    const ob = onboardRef.current;
    if (ob.timerId) clearTimeout(ob.timerId);
    if (ob.done || typeof document === 'undefined' || document.hidden) return;
    ob.timerId = setTimeout(() => {
      if (ob.done || document.hidden) return;
      if (!ob.hasInteractedBill) {
        setNudge({
          visible: true,
          title: 'Start here',
          body: 'Upload a bill photo, then tap who had each dish.',
        });
      } else if (!ob.hasVisitedSplit) {
        const isMobile = window.innerWidth < 900;
        setNudge({
          visible: true,
          title: 'Ready for the split?',
          body: isMobile
            ? 'Switch to 2. Split above to enter what you paid and send on WhatsApp.'
            : 'Enter what you actually paid on the right to update everyone’s share.',
        });
      }
    }, 7000);
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith('image/')
      );
      if (files.length > 0) {
        e.preventDefault();
        handleImageFiles(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  useEffect(() => {
    onboardRef.current.done = localStorage.getItem(ONBOARD_KEY) === '1';
    scheduleIdleNudge();
    const onVis = () => {
      if (document.hidden) {
        if (onboardRef.current.timerId) clearTimeout(onboardRef.current.timerId);
      } else {
        scheduleIdleNudge();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      if (onboardRef.current.timerId) clearTimeout(onboardRef.current.timerId);
    };
  }, []);

  const markBillInteraction = () => {
    onboardRef.current.hasInteractedBill = true;
    setNudge((n) => (n.visible ? { ...n, visible: false } : n));
    scheduleIdleNudge();
  };

  const markSplitInteraction = () => {
    onboardRef.current.hasVisitedSplit = true;
    onboardRef.current.done = true;
    localStorage.setItem(ONBOARD_KEY, '1');
    if (onboardRef.current.timerId) clearTimeout(onboardRef.current.timerId);
    setNudge((n) => (n.visible ? { ...n, visible: false } : n));
  };

  // Cleanup photo object URLs on unmount
  useEffect(() => {
    return () => {
      uploadedPhotos.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [uploadedPhotos]);

  // Derived split math
  const calc = useMemo(
    () => computeSplit(people, items, paidAmount),
    [people, items, paidAmount]
  );

  const decimals = calc.precision === 100 ? 2 : 0;
  const isLargeGroup = people.length >= 7;
  const activePerson = people.find((p) => p.id === activeBrush);
  const brushColor = activeBrush === 'ALL' ? '#141413' : activePerson?.color ?? '#1D63DC';
  const brushTint = activeBrush === 'ALL' ? '#F3F2EE' : tintForColor(brushColor);

  const itemCountByPerson = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of people) counts[p.id] = 0;
    for (const it of items) {
      for (const p of people) {
        if ((it.shares[p.id] || 0) > 0) counts[p.id] += 1;
      }
    }
    return counts;
  }, [people, items]);

  const unassignedCount = calc.unassignedItems.length;
  const activePersonDishCount =
    activeBrush === 'ALL'
      ? items.filter(
          (it) => people.length > 0 && people.every((p) => (it.shares[p.id] || 0) > 0)
        ).length
      : itemCountByPerson[activeBrush] || 0;

  // Special large-bill filter bar: only shown when 10+ items or unassigned items exist
  const showFilterBar = items.length >= 10 || unassignedCount > 0 || itemFilter !== 'all';

  const visibleItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q)) return false;
      const activePeople = people.filter((p) => (item.shares[p.id] || 0) > 0);
      if (itemFilter === 'unassigned') return activePeople.length === 0;
      if (itemFilter === 'active') {
        return activeBrush === 'ALL'
          ? people.length > 0 && activePeople.length === people.length
          : (item.shares[activeBrush] || 0) > 0;
      }
      return true;
    });
  }, [items, people, itemFilter, itemSearch, activeBrush]);

  // People count helpers (used by both main stepper & upload modal)
  const setPeopleCount = (targetCount: number) => {
    const clamped = Math.max(1, Math.min(30, targetCount));
    setPeople((prev) => {
      if (clamped === prev.length) return prev;
      if (clamped > prev.length) {
        const next = [...prev];
        const addedIds: string[] = [];
        for (let i = prev.length; i < clamped; i++) {
          const newId = uid('p');
          addedIds.push(newId);
          next.push({
            id: newId,
            name: `Person ${i + 1}`,
            color: PERSON_COLORS[i % PERSON_COLORS.length],
          });
        }
        // Keep pre-split Tip cards split equally across newly added people
        const prevIds = prev.map((p) => p.id);
        setItems((curItems) =>
          curItems.map((it) => {
            if (!it.isTip && !isLikelyTipItem(it.name)) return it;
            const allPrevIn =
              prevIds.length > 0 && prevIds.every((id) => (it.shares[id] || 0) > 0);
            if (!allPrevIn) return it;
            const nextShares = { ...it.shares };
            addedIds.forEach((id) => {
              nextShares[id] = 1;
            });
            return { ...it, shares: nextShares };
          })
        );
        return next;
      } else {
        const kept = prev.slice(0, clamped);
        const removedIds = new Set(prev.slice(clamped).map((p) => p.id));
        setItems((curItems) =>
          curItems.map((it) => {
            const nextShares = { ...it.shares };
            for (const rid of removedIds) delete nextShares[rid];
            return { ...it, shares: nextShares };
          })
        );
        if (activeBrush !== 'ALL' && removedIds.has(activeBrush)) {
          setActiveBrush(kept[kept.length - 1]?.id ?? 'ALL');
        }
        return kept;
      }
    });
    markBillInteraction();
  };

  // Multi-photo upload -> opens People Count & Guide modal while scanning!
  const handleImageFiles = async (
    fileList: FileList | File[],
    append = false
  ) => {
    const incoming = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/')
    );
    if (!append && incoming.length > 0) {
      if (items.length > 0) saveCurrentSplit(true);
      setCurrentSplitId(createSplitId());
      setPaidConfigured(false);
    }
    if (!incoming.length) {
      showToast('Select one or more bill photos');
      return;
    }

    const files = append
      ? [...uploadedFilesRef.current, ...incoming].slice(0, 4)
      : incoming.slice(0, 4);
    uploadedFilesRef.current = files;
    const runId = ++scanRunIdRef.current;

    markBillInteraction();
    setScanError(null);
    setMobileView('bill');
    if (!append) {
      modalCountPickedRef.current = false;
    }
    cancelModalAutoAdvance();

    uploadedPhotos.forEach((p) => URL.revokeObjectURL(p.url));
    setUploadedPhotos(
      files.map((f) => ({ name: f.name, url: URL.createObjectURL(f) }))
    );

    setScanModalState({
      open: true,
      scanning: true,
      message: `Reading ${files.length} ${files.length === 1 ? 'photo' : 'photos'}…`,
      progress: 12,
      foundCount: 0,
    });

    try {
      const scanRes = await scanReceiptPhotos(files, (msg, pct) => {
        if (runId !== scanRunIdRef.current) return;
        setScanModalState((prev) => ({ ...prev, message: msg, progress: pct }));
      });
      if (runId !== scanRunIdRef.current) return;

      if (scanRes.items.length > 0) {
        const newItems: BillItem[] = scanRes.items.map((e) => ({
          id: uid('i'),
          name: capitalizeFirst(e.name),
          price: e.price,
          taxPct: e.taxPct ?? 0,
          isAlcohol: Boolean(e.isAlcohol) || (e.taxPct ?? 0) > 5 || isLikelyAlcoholItem(e.name),
          shares: {},
        }));

        // If the receipt shows a Tip / Service Charge / Gratuity, add it directly as a card pre-split equally
        const rawTaxLines = Array.isArray(scanRes.taxLines) ? scanRes.taxLines : [];
        const tipLines = rawTaxLines.filter(
          (l) =>
            l.amount > 0 &&
            (l.kind === 'service' || isLikelyTipItem(l.label || ''))
        );
        if (tipLines.length > 0) {
          const equalShares: Record<string, number> = {};
          peopleRef.current.forEach((p) => {
            equalShares[p.id] = 1;
          });
          for (const tl of tipLines) {
            const cleanLabel = capitalizeFirst((tl.label || 'Tip').trim());
            const alreadyInItems = newItems.some(
              (it) =>
                (it.isTip || isLikelyTipItem(it.name)) &&
                Math.abs(it.price - tl.amount) <= 1
            );
            if (!alreadyInItems) {
              newItems.push({
                id: uid('i'),
                name: cleanLabel || 'Tip',
                price: Number(tl.amount.toFixed(2)),
                taxPct: 0,
                isAlcohol: false,
                isTip: true,
                shares: { ...equalShares },
              });
            }
          }
        }

        const itemsSum = Math.round(newItems.reduce((s, i) => s + i.price, 0));
        setItems(newItems);
        const autoPaid =
          scanRes.printedTotal && scanRes.printedTotal > 0
            ? Math.round(scanRes.printedTotal)
            : itemsSum;
        setPaidAmount(autoPaid);
        setPrintedSubtotalCheck(scanRes.printedSubtotal ?? null);
        setBillVerification({
          printedSubtotal: scanRes.printedSubtotal ?? null,
          printedTotal: scanRes.printedTotal ?? null,
          foodTaxPct: scanRes.foodTaxPct ?? null,
          alcoholTaxPct: scanRes.alcoholTaxPct ?? null,
          taxLines: Array.isArray(scanRes.taxLines) ? scanRes.taxLines : [],
        });
        setShowTaxBreakdown(false);
        setItemFilter('all');
        setItemSearch('');
        setScanModalState({
          open: true,
          scanning: false,
          message: `Found ${newItems.length} items on your bill`,
          progress: 100,
          foundCount: newItems.length,
        });
        navigateToPage('deck');
      } else {
        setScanModalState((prev) => ({ ...prev, open: false, scanning: false }));
        setScanError(
          "Couldn't read that photo clearly. Try another shot, or type items below."
        );
      }
    } catch {
      if (runId !== scanRunIdRef.current) return;
      setScanModalState((prev) => ({ ...prev, open: false, scanning: false }));
      setScanError(
        'Something went wrong reading that photo. Try again, or add items below one by one.'
      );
    }
  };

  // Item interactions
  const toggleActiveBrushOnItem = (itemId: string) => {
    markBillInteraction();
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        if (activeBrush === 'ALL') {
          const allOn = people.every((p) => (it.shares[p.id] || 0) > 0);
          const nextShares: Record<string, number> = {};
          if (!allOn) people.forEach((p) => (nextShares[p.id] = 1));
          return { ...it, shares: nextShares };
        }
        const nextShares = { ...it.shares };
        if (nextShares[activeBrush] > 0) delete nextShares[activeBrush];
        else nextShares[activeBrush] = 1;
        return { ...it, shares: nextShares };
      })
    );
  };

  const assignPersonToItem = (personId: string, itemId: string) => {
    markBillInteraction();
    const targetItem = items.find((x) => x.id === itemId);
    if (!targetItem) return;
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        if (personId === 'ALL') {
          const nextShares: Record<string, number> = {};
          people.forEach((p) => (nextShares[p.id] = 1));
          return { ...it, shares: nextShares };
        }
        return { ...it, shares: { ...it.shares, [personId]: it.shares[personId] || 1 } };
      })
    );
    if (personId === 'ALL') {
      showToast(`Split "${targetItem.name}" among everyone`);
    } else {
      const person = people.find((p) => p.id === personId);
      if (person) showToast(`Assigned "${targetItem.name}" to ${person.name}`);
    }
  };

  const removePersonFromItem = (itemId: string, personId: string) => {
    markBillInteraction();
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const nextShares = { ...it.shares };
        delete nextShares[personId];
        return { ...it, shares: nextShares };
      })
    );
  };

  const cyclePersonQty = (itemId: string, personId: string) => {
    markBillInteraction();
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const cur = it.shares[personId] || 1;
        const next = cur >= 5 ? 1 : cur + 1;
        return { ...it, shares: { ...it.shares, [personId]: next } };
      })
    );
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = capitalizeFirst(newItemName);
    const price = parseFloat(newItemPrice);
    if (!name || !Number.isFinite(price) || price <= 0) {
      showToast('Enter both an item name and price');
      return;
    }
    const shares: Record<string, number> = {};
    if (activeBrush === 'ALL') people.forEach((p) => (shares[p.id] = 1));
    else if (activeBrush) shares[activeBrush] = 1;

    const isAlc = isLikelyAlcoholItem(name);
    const { foodTaxPct, alcoholTaxPct } = inferBillTaxRates(items);
    const inferredTax =
      foodTaxPct > 0 || alcoholTaxPct > 0
        ? isAlc
          ? alcoholTaxPct
          : foodTaxPct
        : 0;

    setItems((prev) => [
      ...prev,
      { id: uid('i'), name, price, taxPct: inferredTax, isAlcohol: isAlc, shares },
    ]);
    setNewItemName('');
    setNewItemPrice('');
    newItemNameRef.current?.focus();
    markBillInteraction();
  };

  const persistHistory = (next: SavedSplit[]) => {
    setSavedSplits(next);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  const saveCurrentSplit = (silent = false) => {
    if (items.length === 0) {
      if (!silent) showToast('Add items before saving');
      return false;
    }
    const firstItems = items
      .slice(0, 2)
      .map((i) => i.name)
      .join(', ');
    const title =
      items.length > 2 ? `${firstItems} +${items.length - 2} more` : firstItems;

    const entry: SavedSplit = {
      id: currentSplitId,
      savedAt: new Date().toISOString(),
      title,
      people: people.map((p) => ({ ...p })),
      items: items.map((it) => ({ ...it, shares: { ...it.shares } })),
      paidAmount,
      billVerification,
    };

    const alreadyExists = savedSplits.some((s) => s.id === currentSplitId);
    const next = [
      entry,
      ...savedSplits.filter((s) => s.id !== currentSplitId),
    ].slice(0, 30);
    persistHistory(next);

    if (!silent) {
      track('split_saved', {
        people_count: people.length,
        item_count: items.length,
        updated: alreadyExists,
      });
      showToast(alreadyExists ? 'Updated in history' : 'Split saved to history');
    }
    return true;
  };

  const loadSavedSplit = (split: SavedSplit) => {
    setCurrentSplitId(split.id);
    setPeople(split.people.map((p) => ({ ...p })));
    setItems(split.items.map((it) => ({ ...it, shares: { ...it.shares } })));
    setPaidAmount(split.paidAmount);
    setPaidConfigured(true);
    setActiveBrush(split.people[0]?.id ?? 'ALL');
    setUploadedPhotos([]);
    uploadedFilesRef.current = [];
    setScanError(null);
    setPrintedSubtotalCheck(split.billVerification?.printedSubtotal ?? null);
    setBillVerification(split.billVerification ?? null);
    setShowTaxBreakdown(false);
    setExpandedPeople(new Set());
    setItemFilter('all');
    setItemSearch('');
    setManualMode(false);
    setHistoryOpen(false);
    navigateToPage('deck');
    triggerBillTear(split.items.length);
    showToast('Loaded past split');
  };

  const handleCopyWhatsApp = async () => {
    const activeResults = calc.results.filter((r) => r.raw > 0);
    if (activeResults.length === 0) {
      showToast('Assign dishes to people before copying');
      return;
    }

    const text = formatWhatsAppSplit(calc);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      saveCurrentSplit(true);
      track('split_copied', {
        people_count: activeResults.length,
        item_count: items.length,
        paid_amount: calc.paid,
        bill_total: calc.hasItemTaxes
          ? Math.round(calc.taxedSubtotalAll)
          : calc.subtotalAll,
        has_discount: calc.paid < (calc.hasItemTaxes ? calc.taxedSubtotalAll : calc.subtotalAll) - 1,
      });
      showToast('Copied & saved to history');
    } catch {
      showToast('Could not access clipboard');
    }
  };

  const loadFriendsDemo = () => {
    if (items.length > 0) saveCurrentSplit(true);
    track('demo_loaded', { demo: 'friends' });
    setCurrentSplitId(createSplitId());
    setPaidConfigured(false);
    setPeople(FRIENDS_DEMO_PEOPLE.map((p) => ({ ...p })));
    setActiveBrush(FRIENDS_DEMO_PEOPLE[0].id);
    setItems(FRIENDS_DEMO_ITEMS.map((it) => ({ ...it, shares: {} })));
    setPaidAmount(3250);
    setUploadedPhotos([]);
    uploadedFilesRef.current = [];
    setScanError(null);
    setPrintedSubtotalCheck(null);
    setBillVerification(null);
    setShowTaxBreakdown(false);
    setItemFilter('all');
    setItemSearch('');
    setManualMode(false);
    navigateToPage('deck');
    triggerBillTear(FRIENDS_DEMO_ITEMS.length);
    showToast('Loaded Central Perk demo (6 friends)');
  };

  const handleRestart = () => {
    const hadItems = items.length > 0;
    if (hadItems) {
      saveCurrentSplit(true);
    }
    setCurrentSplitId(createSplitId());
    setPaidConfigured(false);
    setPeople(DEFAULT_PEOPLE.map((p) => ({ ...p })));
    setActiveBrush('p1');
    setItems([]);
    setPaidAmount(0);
    uploadedPhotos.forEach((p) => URL.revokeObjectURL(p.url));
    setUploadedPhotos([]);
    uploadedFilesRef.current = [];
    setScanError(null);
    setPrintedSubtotalCheck(null);
    setBillVerification(null);
    setShowTaxBreakdown(false);
    setItemFilter('all');
    setItemSearch('');
    setExpandedPeople(new Set());
    setManualMode(false);
    navigateToPage('home');
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Ignore
    }
    showToast(hadItems ? 'Saved to history & restarted' : 'Restarted with a clean bill');
  };

  const commitRename = (personId: string) => {
    const formatted = capitalizeFirst(editingNameDraft);
    if (formatted) {
      setPeople((prev) =>
        prev.map((p) => (p.id === personId ? { ...p, name: formatted } : p))
      );
    }
    setEditingPersonId(null);
  };

  // Factor strip state (uses verified tax-inclusive bill total when per-item taxes exist)
  const billBasis = calc.hasItemTaxes ? calc.taxedSubtotalAll : calc.subtotalAll;
  const diffPct =
    billBasis > 0 ? ((calc.paid - billBasis) / billBasis) * 100 : 0;
  const absDiff = Math.abs(calc.paid - billBasis);
  const factorClass =
    billBasis <= 0 || Math.abs(diffPct) <= 0.05
      ? 'neutral'
      : diffPct > 0.05
      ? 'surcharge'
      : '';

  const isLanding = forceLanding || (items.length === 0 && !manualMode && !scanError);

  // Keyboard shortcuts in Desktop List mode: 1-9 toggle people, 0/A toggle Everyone, Up/Down move rows
  useEffect(() => {
    if (isLanding || billMode !== 'list' || items.length === 0) return;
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
      if (document.querySelector('dialog[open]') || lightboxPhoto) return;

      const list = visibleItems.length > 0 ? visibleItems : items;
      if (list.length === 0) return;

      const currentIdx = Math.max(
        0,
        list.findIndex((it) => it.id === focusedListItemId)
      );
      const activeItem = list[currentIdx] ?? list[0];

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = list[Math.min(list.length - 1, currentIdx + 1)];
        if (next) setFocusedListItemId(next.id);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = list[Math.max(0, currentIdx - 1)];
        if (prev) setFocusedListItemId(prev.id);
      } else if (e.key >= '1' && e.key <= '9' && activeItem) {
        const p = people[parseInt(e.key, 10) - 1];
        if (p) {
          e.preventDefault();
          setFocusedListItemId(activeItem.id);
          markBillInteraction();
          setItems((prev) =>
            prev.map((it) => {
              if (it.id !== activeItem.id) return it;
              const nextShares = { ...it.shares };
              if (nextShares[p.id] > 0) delete nextShares[p.id];
              else nextShares[p.id] = 1;
              return { ...it, shares: nextShares };
            })
          );
        }
      } else if ((e.key === '0' || e.key === 'a' || e.key === 'A') && activeItem) {
        e.preventDefault();
        setFocusedListItemId(activeItem.id);
        markBillInteraction();
        setItems((prev) =>
          prev.map((it) => {
            if (it.id !== activeItem.id) return it;
            const allOn = people.every((p) => (it.shares[p.id] || 0) > 0);
            const nextShares: Record<string, number> = {};
            if (!allOn) people.forEach((p) => (nextShares[p.id] = 1));
            return { ...it, shares: nextShares };
          })
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isLanding,
    billMode,
    items,
    visibleItems,
    focusedListItemId,
    people,
    lightboxPhoto,
  ]);
  const isMobileAppLocked =
    !isLanding &&
    items.length > 0 &&
    (mobileView === 'split' || (mobileView === 'bill' && billMode === 'deck'));

  return (
    <div
      className={isMobileAppLocked ? 'app-mobile-deck-lock' : undefined}
      style={
        {
          '--brush-color': brushColor,
          '--brush-tint': brushTint,
        } as React.CSSProperties
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) {
            track('bill_photo_uploaded', {
              source: 'upload',
              photo_count: e.target.files.length,
            });
            handleImageFiles(e.target.files, scanModalState.open);
          }
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          if (e.target.files?.length) {
            track('bill_photo_uploaded', {
              source: 'camera',
              photo_count: e.target.files.length,
            });
            handleImageFiles(e.target.files, scanModalState.open);
          }
          e.target.value = '';
        }}
      />

      <header className="topbar">
        <div className="brand">
          <BrandMark size={28} />
          <span className="brand-name">Split Bhejo</span>
        </div>

        <div className="topbar-actions">
          {savedSplits.length > 0 && (
            <button
              type="button"
              className="nav-icon-btn nav-history-btn"
              aria-label={`Past splits (${savedSplits.length})`}
              title="Past splits"
              onClick={() => setHistoryOpen(true)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M12 7v5l4 2" />
              </svg>
              <span className="nav-badge mono">{savedSplits.length}</span>
            </button>
          )}
          <button
            type="button"
            className="nav-icon-btn desktop-kbd-trigger mono"
            aria-label="Keyboard shortcuts (?)"
            title="Keyboard shortcuts (?)"
            onClick={() => setShortcutsOpen(true)}
          >
            ?
          </button>
          <button
            ref={themeBtnRef}
            type="button"
            className="nav-icon-btn"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? (
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2" />
                <path d="M12 20v2" />
                <path d="m4.93 4.93 1.41 1.41" />
                <path d="m17.66 17.66 1.41 1.41" />
                <path d="M2 12h2" />
                <path d="M20 12h2" />
                <path d="m6.34 17.66-1.41 1.41" />
                <path d="m19.07 4.93-1.41 1.41" />
              </svg>
            ) : (
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
          </button>
          {!isLanding && (
            <button
              type="button"
              className="nav-new-btn"
              onClick={handleRestart}
            >
              New
            </button>
          )}
        </div>
      </header>

      {isLanding ? (
        <main
          className="landing-wrap landing-fresh"
          onDragEnter={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              fileDragDepthRef.current += 1;
              setIsFileDragOver(true);
            }
          }}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) e.preventDefault();
          }}
          onDragLeave={() => {
            fileDragDepthRef.current = Math.max(0, fileDragDepthRef.current - 1);
            if (fileDragDepthRef.current === 0) setIsFileDragOver(false);
          }}
          onDrop={(e) => {
            fileDragDepthRef.current = 0;
            setIsFileDragOver(false);
            if (e.dataTransfer.files?.length) {
              e.preventDefault();
              handleImageFiles(e.dataTransfer.files);
            }
          }}
        >
          {isFileDragOver && (
            <div className="file-drop-overlay" aria-hidden="true">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span>Drop bill photo(s) here</span>
            </div>
          )}

          <div className="landing-web-grid">
            {/* Desktop / Web Left Column: Editorial Hero + Drag/Drop/Paste Upload */}
            <div className="landing-web-left">
              <div className="landing-web-copy">
                <h1 className="landing-web-title">
                  Snap the bill.
                  <br />
                  <span className="landing-web-accent">Send the split.</span>
                </h1>
                <p className="landing-web-sub">
                  Assign dishes, isolate alcohol VAT, scale app discounts, and share on WhatsApp.
                </p>
              </div>

              <div
                className="landing-web-dropzone"
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                aria-label="Upload or drop a bill photo"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
              >
                <span className="landing-petal-btn landing-web-upload-btn">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  Upload bill photo
                </span>
                <span className="landing-web-drop-hint mono">
                  Drop a receipt here or press <kbd>⌘V</kbd> to paste
                </span>
              </div>

              <div className="landing-web-secondary">
                <button
                  type="button"
                  className="landing-demo-btn"
                  onClick={loadFriendsDemo}
                >
                  Try demo bill
                </button>
                <button
                  type="button"
                  className="landing-manual-pill"
                  onClick={() => {
                    if (items.length > 0) saveCurrentSplit(true);
                    setCurrentSplitId(createSplitId());
                    setPeople(DEFAULT_PEOPLE.map((p) => ({ ...p })));
                    setItems([]);
                    setPaidAmount(0);
                    setManualMode(true);
                    navigateToPage('deck');
                  }}
                >
                  Enter manually
                </button>
              </div>

              <p className="landing-web-kbd-hint mono">
                Use ← → arrow keys to flip dishes · Works with screenshots &amp; photos ·{' '}
                <a href="/guides" className="landing-guides-link">
                  Guides
                </a>
              </p>
            </div>

            {/* Minimalist Forest & Petal 80mm Thermal Receipt Ticket (Right col on web, full card on mobile) */}
            <div className="landing-receipt-shell landing-min-shell">
              <ReceiptZigZag />
              <section className="landing-min-card landing-min-ticket" aria-label="Start splitting a bill">
                {/* Desktop-only authentic 80mm thermal receipt header */}
                <div className="landing-web-receipt-head mono" aria-hidden="true">
                  <span>SPLIT BHEJO · POS SLIP</span>
                  <span>6 GUESTS</span>
                </div>

                {/* Mobile-only Forest hero header */}
                <div className="landing-min-head">
                  <h1 className="landing-min-title">
                    Snap the bill.{' '}
                    <span className="landing-petal-accent" style={{ whiteSpace: 'nowrap' }}>
                      Send the split.
                    </span>
                  </h1>
                  <p className="landing-min-sub">
                    Assign dishes, isolate alcohol VAT, scale app discounts, and share on WhatsApp.
                  </p>
                </div>

                <div className="landing-min-body">
                  <LandingDemo />

                  {/* Desktop-only receipt footer meta */}
                  <div className="landing-web-receipt-foot mono" aria-hidden="true">
                    <span>5% GST · 10% VAT ISOLATED</span>
                    <span>TAP TO PAUSE</span>
                  </div>

                  {/* Mobile-only CTAs inside ticket */}
                  <div className="landing-cta-row">
                    <button
                      type="button"
                      className="landing-petal-btn"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="17 8 12 3 7 8" />
                        <line x1="12" y1="3" x2="12" y2="15" />
                      </svg>
                      Upload bill photo
                    </button>
                    <button
                      type="button"
                      className="landing-camera-btn"
                      aria-label="Open camera to snap bill"
                      title="Snap photo"
                      onClick={() => cameraInputRef.current?.click()}
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" />
                        <circle cx="12" cy="13" r="3.5" />
                      </svg>
                      <span>Snap</span>
                    </button>
                  </div>

                  <div className="landing-secondary-actions">
                    <button
                      type="button"
                      className="landing-demo-btn"
                      onClick={loadFriendsDemo}
                    >
                      Try demo
                    </button>
                    <button
                      type="button"
                      className="landing-manual-pill"
                      onClick={() => {
                        if (items.length > 0) saveCurrentSplit(true);
                        setCurrentSplitId(createSplitId());
                        setPeople(DEFAULT_PEOPLE.map((p) => ({ ...p })));
                        setItems([]);
                        setPaidAmount(0);
                        setManualMode(true);
                        navigateToPage('deck');
                      }}
                    >
                      Enter manually
                    </button>
                  </div>
                </div>
              </section>
              <ReceiptZigZag flip />
            </div>
          </div>
        </main>
      ) : (
        <main
          className={`workbench${
            items.length > 0 &&
            (mobileView === 'split' ||
              (mobileView === 'bill' && billMode === 'deck'))
              ? ' workbench-deck-mobile'
              : ''
          }`}
        >
        {/* SHARED MOBILE TOP TABS — full-width 2-step segmented bar so users clearly see where they are */}
        {items.length > 0 && (
          <div className="mobile-sheet-header">
            <div
              className={`deck-mode-toggle mobile-full-tabs${
                mobileView === 'split' ? ' is-split' : ''
              }`}
              role="tablist"
              aria-label="Bill and split tabs"
            >
              <span className="deck-mode-thumb" aria-hidden="true" />
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === 'bill'}
                className={`deck-mode-btn${mobileView === 'bill' ? ' active' : ''}`}
                onClick={() => navigateToPage('deck')}
              >
                <span>1. Dishes</span>
                <span className="tab-meta mono">{items.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === 'split'}
                className={`deck-mode-btn${mobileView === 'split' ? ' active' : ''}`}
                onClick={() => {
                  navigateToPage('split');
                  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                }}
              >
                <span>2. Split</span>
                <span className="tab-meta mono">
                  {formatINR(calc.paid || Math.round(billBasis), 0)}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 1 (Mobile) / LEFT COLUMN (Desktop): THE BILL */}
        <section
          className={`receipt${mobileView !== 'bill' ? ' mobile-hidden' : ''}`}
          aria-label="Bill receipt"
          onDragEnter={(e) => {
            if (dragPayloadRef.current) return;
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              fileDragDepthRef.current += 1;
              setIsFileDragOver(true);
            }
          }}
          onDragOver={(e) => {
            if (dragPayloadRef.current) return;
            if (e.dataTransfer.types.includes('Files')) e.preventDefault();
          }}
          onDragLeave={() => {
            if (dragPayloadRef.current) return;
            fileDragDepthRef.current = Math.max(0, fileDragDepthRef.current - 1);
            if (fileDragDepthRef.current === 0) setIsFileDragOver(false);
          }}
          onDrop={(e) => {
            if (dragPayloadRef.current) return;
            fileDragDepthRef.current = 0;
            setIsFileDragOver(false);
            if (e.dataTransfer.files?.length) {
              e.preventDefault();
              handleImageFiles(e.dataTransfer.files);
            }
          }}
        >
          {isFileDragOver && (
            <div className="file-drop-overlay" aria-hidden="true">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span>Drop bill photo(s) here</span>
            </div>
          )}

          <div className={`receipt-header${items.length > 0 ? ' desktop-only-header' : ''}`}>
            <div className="receipt-heading">
              <h1>The Bill</h1>
              <p className="receipt-subhead">
                {items.length} {items.length === 1 ? 'item' : 'items'} · Menu{' '}
                {formatINR(calc.subtotalAll, 0)}
              </p>
            </div>
            <div className="receipt-header-actions">
              <button
                type="button"
                className="btn-upload-compact"
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadedPhotos.length > 0 ? '+ Add photo' : 'Upload photo'}
              </button>
            </div>
          </div>

          {(() => {
            if (printedSubtotalCheck === null || items.length === 0) return null;
            const nonTipSubtotal = items
              .filter((it) => !it.isTip && !isLikelyTipItem(it.name))
              .reduce((sum, it) => sum + (Number(it.price) || 0), 0);
            if (Math.abs(nonTipSubtotal - printedSubtotalCheck) <= 2) return null;
            return (
              <div className="scan-error-banner" role="status">
                <span>
                  Receipt subtotal is {formatINR(printedSubtotalCheck, 0)}, items add up
                  to {formatINR(nonTipSubtotal, 0)}. Check for missed lines or
                  quantities.
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setPrintedSubtotalCheck(null)}
                >
                  Dismiss
                </button>
              </div>
            );
          })()}

          {billMode === 'deck' ? (
            <DeckView
              people={people}
              items={items}
              billTotal={Math.round(billBasis)}
              taxBreakdown={calc.taxBreakdown}
              billVerification={billVerification}
              paidAmount={paidAmount}
              paidConfigured={paidConfigured}
              onConfirmPaidAmount={(val) => {
                setPaidAmount(val);
                setPaidConfigured(true);
                markSplitInteraction();
                navigateToPage('split');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onTogglePerson={(itemId, personId) => {
                markBillInteraction();
                setItems((prev) =>
                  prev.map((it) => {
                    if (it.id !== itemId) return it;
                    const nextShares = { ...it.shares };
                    if (nextShares[personId] > 0) delete nextShares[personId];
                    else nextShares[personId] = 1;
                    return { ...it, shares: nextShares };
                  })
                );
              }}
              onAdjustQty={(itemId, personId, delta) => {
                markBillInteraction();
                setItems((prev) =>
                  prev.map((it) => {
                    if (it.id !== itemId) return it;
                    const nextShares = { ...it.shares };
                    const nextVal = (nextShares[personId] || 0) + delta;
                    if (nextVal <= 0.01) delete nextShares[personId];
                    else nextShares[personId] = Math.min(20, Math.round(nextVal * 100) / 100);
                    return { ...it, shares: nextShares };
                  })
                );
              }}
              onShareRest={(itemId, personIds, remainingUnits) => {
                if (personIds.length === 0 || remainingUnits <= 0) return;
                markBillInteraction();
                const each = remainingUnits / personIds.length;
                setItems((prev) =>
                  prev.map((it) => {
                    if (it.id !== itemId) return it;
                    const nextShares = { ...it.shares };
                    for (const pid of personIds) {
                      nextShares[pid] = each;
                    }
                    return { ...it, shares: nextShares };
                  })
                );
              }}
              onSetEveryone={(itemId, enable) => {
                markBillInteraction();
                setItems((prev) =>
                  prev.map((it) => {
                    if (it.id !== itemId) return it;
                    const nextShares: Record<string, number> = {};
                    if (enable) people.forEach((p) => (nextShares[p.id] = 1));
                    return { ...it, shares: nextShares };
                  })
                );
              }}
              onEditItemName={(itemId, name) => {
                const formatted = capitalizeFirst(name);
                if (!formatted) return;
                setItems((prev) =>
                  prev.map((it) => (it.id === itemId ? { ...it, name: formatted } : it))
                );
              }}
              onEditItemPrice={(itemId, price) => {
                setItems((prev) =>
                  prev.map((it) => (it.id === itemId ? { ...it, price } : it))
                );
              }}
              onEditItemTax={(itemId, taxPct) => {
                setItems((prev) =>
                  prev.map((it) =>
                    it.id === itemId
                      ? { ...it, taxPct, isAlcohol: taxPct > 5 ? true : false }
                      : it
                  )
                );
              }}
              onDeleteItem={(itemId) => {
                setItems((prev) => prev.filter((it) => it.id !== itemId));
                showToast('Dish removed');
              }}
              onAddItem={(name, price) => {
                const formatted = capitalizeFirst(name);
                if (!formatted) return;
                const isTip = isLikelyTipItem(formatted);
                const isAlc = !isTip && isLikelyAlcoholItem(formatted);
                const { foodTaxPct, alcoholTaxPct } = inferBillTaxRates(items);
                const inferredTax = isTip
                  ? 0
                  : foodTaxPct > 0 || alcoholTaxPct > 0
                  ? isAlc
                    ? alcoholTaxPct
                    : foodTaxPct
                  : 0;
                const initialShares: Record<string, number> = {};
                if (isTip) {
                  people.forEach((p) => {
                    initialShares[p.id] = 1;
                  });
                  if (price > 0) {
                    setPaidAmount((prev) =>
                      prev > 0 ? Math.round((prev + price) * 100) / 100 : prev
                    );
                  }
                }
                setItems((prev) => [
                  ...prev,
                  {
                    id: uid('i'),
                    name: formatted,
                    price,
                    taxPct: inferredTax,
                    isAlcohol: isAlc,
                    isTip,
                    shares: initialShares,
                  },
                ]);
                markBillInteraction();
              }}
              onAddPerson={() => setPeopleCount(people.length + 1)}
              onRenamePerson={(personId, name) => {
                const formatted = capitalizeFirst(name);
                if (!formatted) return;
                setPeople((prev) =>
                  prev.map((p) => (p.id === personId ? { ...p, name: formatted } : p))
                );
              }}
              onFinishDeck={() => {
                navigateToPage('split');
              }}
              onNotify={showToast}
            />
          ) : (
            <>

          {uploadedPhotos.length > 0 && (
            <div className="receipt-drawer">
              <div className="photo-strip">
                {uploadedPhotos.map((p, idx) => (
                  <button
                    key={p.url}
                    type="button"
                    className="photo-thumb-btn"
                    onClick={() => setLightboxPhoto(p)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={`Bill photo ${idx + 1}`} />
                    <span>Photo {idx + 1}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {scanError && (
            <div className="scan-error-banner" role="alert">
              <span>{scanError}</span>
              <div className="scan-error-actions">
                <button
                  type="button"
                  className="btn-retry"
                  onClick={() => {
                    setScanError(null);
                    fileInputRef.current?.click();
                  }}
                >
                  Try again
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setScanError(null);
                    newItemNameRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'center',
                    });
                    newItemNameRef.current?.focus();
                  }}
                >
                  Add one by one
                </button>
              </div>
            </div>
          )}

          {/* Sticky Person Highlighter Rail */}
          <div className="brush-rail">
            <div className="brush-rail-top">
              <span className="brush-prompt">
                {activeBrush === 'ALL' ? (
                  <>
                    Tap dishes shared by <strong>Everyone</strong>
                  </>
                ) : (
                  <>
                    Tap dishes for{' '}
                    <strong style={{ color: activePerson?.color }}>
                      {activePerson?.name}
                    </strong>
                  </>
                )}
              </span>

              <div className="people-stepper" role="group" aria-label="Number of people">
                <button
                  type="button"
                  className="stepper-btn"
                  aria-label="Remove last person"
                  disabled={people.length <= 1}
                  onClick={() => setPeopleCount(people.length - 1)}
                >
                  −
                </button>
                <span className="stepper-count">
                  {people.length} {people.length === 1 ? 'person' : 'people'}
                </span>
                <button
                  type="button"
                  className="stepper-btn"
                  aria-label="Add a person"
                  onClick={() => setPeopleCount(people.length + 1)}
                >
                  +
                </button>
              </div>
            </div>

            <div className={`people-rail${isLargeGroup ? ' large-group' : ''}`}>
              <div
                className={`brush-chip all-brush${activeBrush === 'ALL' ? ' active' : ''}${
                  activeDragType === 'item' ? ' drop-ready' : ''
                }${dropTargetPersonId === 'ALL' ? ' drop-over' : ''}`}
                draggable
                onDragStart={(e) => {
                  dragPayloadRef.current = { type: 'person', id: 'ALL' };
                  setActiveDragType('person');
                  e.dataTransfer.effectAllowed = 'copy';
                  e.dataTransfer.setData('text/plain', 'ALL');
                  setCompactDragGhost(e, 'Everyone (All)', '#141413');
                }}
                onDragEnd={() => {
                  dragPayloadRef.current = null;
                  setActiveDragType(null);
                  setDropTargetItemId(null);
                  setDropTargetPersonId(null);
                }}
                onDragOver={(e) => {
                  if (dragPayloadRef.current?.type !== 'item') return;
                  e.preventDefault();
                  setDropTargetPersonId('ALL');
                }}
                onDragLeave={() => setDropTargetPersonId(null)}
                onDrop={(e) => {
                  setDropTargetPersonId(null);
                  setActiveDragType(null);
                  if (dragPayloadRef.current?.type === 'item') {
                    e.preventDefault();
                    assignPersonToItem('ALL', dragPayloadRef.current.id);
                  }
                  dragPayloadRef.current = null;
                }}
              >
                <button
                  type="button"
                  className="brush-select-btn"
                  aria-pressed={activeBrush === 'ALL'}
                  onClick={() => {
                    setActiveBrush('ALL');
                    markBillInteraction();
                  }}
                >
                  <GripIcon />
                  <span>All</span>
                </button>
              </div>

              {people.map((p) => {
                const isActive = activeBrush === p.id;
                const isEditing = editingPersonId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`brush-chip${isActive ? ' active' : ''}${
                      activeDragType === 'item' ? ' drop-ready' : ''
                    }${dropTargetPersonId === p.id ? ' drop-over' : ''}`}
                    draggable={!isEditing}
                    onDragStart={(e) => {
                      dragPayloadRef.current = { type: 'person', id: p.id };
                      setActiveDragType('person');
                      e.dataTransfer.effectAllowed = 'copy';
                      e.dataTransfer.setData('text/plain', p.id);
                      setCompactDragGhost(e, p.name, p.color);
                    }}
                    onDragEnd={() => {
                      dragPayloadRef.current = null;
                      setActiveDragType(null);
                      setDropTargetItemId(null);
                      setDropTargetPersonId(null);
                    }}
                    onDragOver={(e) => {
                      if (dragPayloadRef.current?.type !== 'item') return;
                      e.preventDefault();
                      setDropTargetPersonId(p.id);
                    }}
                    onDragLeave={() => setDropTargetPersonId(null)}
                    onDrop={(e) => {
                      setDropTargetPersonId(null);
                      setActiveDragType(null);
                      if (dragPayloadRef.current?.type === 'item') {
                        e.preventDefault();
                        assignPersonToItem(p.id, dragPayloadRef.current.id);
                      }
                      dragPayloadRef.current = null;
                    }}
                  >
                    {isEditing ? (
                      <input
                        type="text"
                        className="brush-rename-input"
                        value={editingNameDraft}
                        autoFocus
                        aria-label="Rename person"
                        onChange={(e) => setEditingNameDraft(e.target.value)}
                        onBlur={() => commitRename(p.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitRename(p.id);
                          }
                          if (e.key === 'Escape') setEditingPersonId(null);
                        }}
                      />
                    ) : (
                      <>
                        <button
                          type="button"
                          className="brush-select-btn"
                          aria-pressed={isActive}
                          title="Tap to select · Drag onto a dish · Double-tap to rename"
                          onClick={() => {
                            setActiveBrush(p.id);
                            markBillInteraction();
                          }}
                          onDoubleClick={() => {
                            setEditingPersonId(p.id);
                            setEditingNameDraft(p.name);
                          }}
                        >
                          <GripIcon />
                          <span
                            className="person-dot"
                            style={{
                              background: p.color,
                              boxShadow: isActive
                                ? '0 0 0 1.5px rgba(255,255,255,0.85)'
                                : undefined,
                            }}
                          />
                          <span>{p.name}</span>
                          <span className="chip-item-count">
                            {itemCountByPerson[p.id] || 0}
                          </span>
                        </button>
                        {isActive && (
                          <button
                            type="button"
                            className="brush-rename-btn"
                            aria-label={`Rename ${p.name}`}
                            title={`Rename ${p.name}`}
                            onClick={() => {
                              setEditingPersonId(p.id);
                              setEditingNameDraft(p.name);
                            }}
                          >
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                            </svg>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Special Large-Bill Filter & Search Bar (only shown on 10+ items or unassigned) */}
          {showFilterBar && (
            <div className="filter-bar">
              <div className="filter-pills" role="tablist" aria-label="Filter dishes">
                <button
                  type="button"
                  className={`filter-pill${itemFilter === 'all' ? ' active' : ''}`}
                  onClick={() => setItemFilter('all')}
                >
                  All ({items.length})
                </button>
                <button
                  type="button"
                  className={`filter-pill${unassignedCount > 0 ? ' warn-pill' : ''}${
                    itemFilter === 'unassigned' ? ' active' : ''
                  }`}
                  onClick={() => setItemFilter('unassigned')}
                >
                  Unassigned ({unassignedCount})
                </button>
                <button
                  type="button"
                  className={`filter-pill${itemFilter === 'active' ? ' active' : ''}`}
                  onClick={() => setItemFilter('active')}
                >
                  {activeBrush === 'ALL'
                    ? 'Shared by all'
                    : activePerson?.name ?? 'Active'}{' '}
                  ({activePersonDishCount})
                </button>
              </div>
              {items.length >= 10 && (
                <input
                  type="search"
                  className="filter-search"
                  placeholder="Search dish…"
                  aria-label="Search dishes"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                />
              )}
            </div>
          )}

          {/* Dish Rows */}
          <div className="item-list">
            {items.length === 0 ? (
              <div className="empty-bill-state">
                <div className="empty-bill-title">No items yet</div>
                <div className="empty-bill-sub">
                  Upload a bill photo above, or type items below.
                </div>
              </div>
            ) : visibleItems.length === 0 ? (
              <div
                style={{
                  padding: '28px 20px',
                  textAlign: 'center',
                  color: 'var(--ink-tertiary)',
                  fontSize: '13.5px',
                }}
              >
                No matching dishes.{' '}
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ textDecoration: 'underline' }}
                  onClick={() => {
                    setItemFilter('all');
                    setItemSearch('');
                  }}
                >
                  Show all
                </button>
              </div>
            ) : (
              visibleItems.map((item) => {
                const activePeople = people.filter((p) => (item.shares[p.id] || 0) > 0);
                const isUnassigned = activePeople.length === 0;
                const isAllSelected =
                  people.length > 0 && activePeople.length === people.length;
                const isAllEqualCollapse =
                  isLargeGroup &&
                  isAllSelected &&
                  activePeople.every((p) => item.shares[p.id] === 1);
                const hasActiveBrush =
                  activeBrush === 'ALL'
                    ? isAllSelected
                    : (item.shares[activeBrush] || 0) > 0;

                return (
                  <div
                    key={item.id}
                    className={`item-row${
                      isUnassigned
                        ? ' unassigned'
                        : hasActiveBrush
                        ? ' has-active-brush'
                        : ''
                    }${focusedListItemId === item.id ? ' kbd-focused' : ''}${
                      dropTargetItemId === item.id ? ' drop-over' : ''
                    }`}
                    draggable
                    onMouseEnter={() => setFocusedListItemId(item.id)}
                    onClick={(e) => {
                      setFocusedListItemId(item.id);
                      if ((e.target as HTMLElement).closest('input, button')) return;
                      toggleActiveBrushOnItem(item.id);
                    }}
                    onDragStart={(e) => {
                      if ((e.target as HTMLElement).closest('input')) {
                        e.preventDefault();
                        return;
                      }
                      dragPayloadRef.current = { type: 'item', id: item.id };
                      setActiveDragType('item');
                      e.dataTransfer.effectAllowed = 'copy';
                      e.dataTransfer.setData('text/plain', item.id);
                      setCompactDragGhost(
                        e,
                        `${item.name} · ${formatINR(item.price, 0)}`,
                        '#141413'
                      );
                    }}
                    onDragEnd={() => {
                      dragPayloadRef.current = null;
                      setActiveDragType(null);
                      setDropTargetItemId(null);
                      setDropTargetPersonId(null);
                    }}
                    onDragOver={(e) => {
                      if (dragPayloadRef.current?.type !== 'person') return;
                      e.preventDefault();
                      setDropTargetItemId(item.id);
                    }}
                    onDragLeave={() => setDropTargetItemId(null)}
                    onDrop={(e) => {
                      setDropTargetItemId(null);
                      setActiveDragType(null);
                      if (dragPayloadRef.current?.type === 'person') {
                        e.preventDefault();
                        assignPersonToItem(dragPayloadRef.current.id, item.id);
                      }
                      dragPayloadRef.current = null;
                    }}
                  >
                    <GripIcon />

                    <div className="item-check" aria-hidden="true">
                      {hasActiveBrush && (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </div>

                    <div className="item-main">
                      <div className="item-name-wrap">
                        {editingItemId === item.id ? (
                          <input
                            type="text"
                            className="item-name-input"
                            value={editingItemDraft}
                            autoFocus
                            aria-label="Edit item name"
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setEditingItemDraft(e.target.value)}
                            onBlur={() => {
                              const formatted = capitalizeFirst(editingItemDraft);
                              if (formatted) {
                                setItems((prev) =>
                                  prev.map((x) =>
                                    x.id === item.id ? { ...x, name: formatted } : x
                                  )
                                );
                              }
                              setEditingItemId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const formatted = capitalizeFirst(editingItemDraft);
                                if (formatted) {
                                  setItems((prev) =>
                                    prev.map((x) =>
                                      x.id === item.id ? { ...x, name: formatted } : x
                                    )
                                  );
                                }
                                setEditingItemId(null);
                              }
                              if (e.key === 'Escape') setEditingItemId(null);
                            }}
                          />
                        ) : (
                          <span
                            className="item-name-text"
                            title="Tap name to edit"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingItemId(item.id);
                              setEditingItemDraft(item.name);
                            }}
                          >
                            {item.name}
                          </span>
                        )}
                      </div>
                      <div className="item-claimants">
                        {isUnassigned ? (
                          <span className="unassigned-label">Tap to assign</span>
                        ) : isAllEqualCollapse ? (
                          <span className="claimant-summary-pill">
                            Everyone ({people.length})
                          </span>
                        ) : activePeople.length > 4 && isLargeGroup ? (
                          <>
                            {activePeople.slice(0, 3).map((p) => {
                              const w = item.shares[p.id];
                              return (
                                <span key={p.id} className="claimant-pill">
                                  <button
                                    type="button"
                                    className="claimant-qty-btn"
                                    title={`Tap to cycle ${p.name}'s share (1× → 2× → 3×)`}
                                    onClick={() => cyclePersonQty(item.id, p.id)}
                                  >
                                    <span
                                      className="person-dot"
                                      style={{ background: p.color, width: 7, height: 7 }}
                                    />
                                    <span>{p.name}</span>
                                    {w > 1 && <span className="qty-tag">{w}×</span>}
                                  </button>
                                  <button
                                    type="button"
                                    className="claimant-remove-btn"
                                    aria-label={`Remove ${p.name} from ${item.name}`}
                                    onClick={() => removePersonFromItem(item.id, p.id)}
                                  >
                                    <svg
                                      width="10"
                                      height="10"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2.5"
                                      strokeLinecap="round"
                                    >
                                      <line x1="18" y1="6" x2="6" y2="18" />
                                      <line x1="6" y1="6" x2="18" y2="18" />
                                    </svg>
                                  </button>
                                </span>
                              );
                            })}
                            <span className="claimant-summary-pill">
                              +{activePeople.length - 3} more
                            </span>
                          </>
                        ) : (
                          activePeople.map((p) => {
                            const w = item.shares[p.id];
                            return (
                              <span key={p.id} className="claimant-pill">
                                <button
                                  type="button"
                                  className="claimant-qty-btn"
                                  title={`Tap to cycle ${p.name}'s share (1× → 2× → 3×)`}
                                  onClick={() => cyclePersonQty(item.id, p.id)}
                                >
                                  <span
                                    className="person-dot"
                                    style={{ background: p.color, width: 7, height: 7 }}
                                  />
                                  <span>{p.name}</span>
                                  {w > 1 && <span className="qty-tag">{w}×</span>}
                                </button>
                                <button
                                  type="button"
                                  className="claimant-remove-btn"
                                  aria-label={`Remove ${p.name} from ${item.name}`}
                                  onClick={() => removePersonFromItem(item.id, p.id)}
                                >
                                  <svg
                                    width="10"
                                    height="10"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                  >
                                    <line x1="18" y1="6" x2="6" y2="18" />
                                    <line x1="6" y1="6" x2="18" y2="18" />
                                  </svg>
                                </button>
                              </span>
                            );
                          })
                        )}
                      </div>
                      {/* Desktop inline clickable person buttons (1-9 shortcuts + All) */}
                      <div className="list-inline-people" role="group" aria-label={`Assign ${item.name}`}>
                        <button
                          type="button"
                          className={`list-inline-btn all${
                            people.length > 0 &&
                            people.every((p) => (item.shares[p.id] || 0) > 0)
                              ? ' active'
                              : ''
                          }`}
                          title="Toggle Everyone (Key 0 or A)"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFocusedListItemId(item.id);
                            markBillInteraction();
                            setItems((prev) =>
                              prev.map((it) => {
                                if (it.id !== item.id) return it;
                                const allOn = people.every(
                                  (p) => (it.shares[p.id] || 0) > 0
                                );
                                const nextShares: Record<string, number> = {};
                                if (!allOn) people.forEach((p) => (nextShares[p.id] = 1));
                                return { ...it, shares: nextShares };
                              })
                            );
                          }}
                        >
                          All
                        </button>
                        {people.map((p, pIdx) => {
                          const qty = item.shares[p.id] || 0;
                          const isOn = qty > 0;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              className={`list-inline-btn${isOn ? ' active' : ''}`}
                              style={
                                {
                                  '--p-c': p.color,
                                  '--p-dc': darkColorForColor(p.color),
                                } as React.CSSProperties
                              }
                              title={`Toggle ${p.name}${pIdx < 9 ? ` (Key ${pIdx + 1})` : ''}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setFocusedListItemId(item.id);
                                markBillInteraction();
                                setItems((prev) =>
                                  prev.map((it) => {
                                    if (it.id !== item.id) return it;
                                    const nextShares = { ...it.shares };
                                    if (nextShares[p.id] > 0) delete nextShares[p.id];
                                    else nextShares[p.id] = 1;
                                    return { ...it, shares: nextShares };
                                  })
                                );
                              }}
                            >
                              {pIdx < 9 && (
                                <kbd className="kbd-num-badge mono" aria-hidden="true">
                                  {pIdx + 1}
                                </kbd>
                              )}
                              <span>{p.name}</span>
                              {qty > 1 && <span className="qty-tag">{qty}×</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="item-right">
                      <div className="item-price-wrap">
                        <span className="currency-prefix mono">₹</span>
                        <input
                          type="number"
                          className="item-price-input"
                          value={item.price}
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          aria-label="Item price"
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            setItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id ? { ...x, price: val } : x
                              )
                            );
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        className="item-delete"
                        aria-label={`Delete ${item.name}`}
                        onClick={() =>
                          setItems((prev) => prev.filter((x) => x.id !== item.id))
                        }
                      >
                        <svg
                          width="15"
                          height="15"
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
                );
              })
            )}
          </div>

          <form className="add-item-form" onSubmit={handleAddItem}>
            <input
              ref={newItemNameRef}
              type="text"
              className="add-item-name"
              placeholder="+ Add item"
              aria-label="New item name"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
            />
            <input
              type="number"
              className="add-item-price"
              placeholder="₹ 0"
              min="0"
              step="0.01"
              inputMode="decimal"
              aria-label="New item price"
              value={newItemPrice}
              onChange={(e) => setNewItemPrice(e.target.value)}
            />
            <button type="submit" className="btn-add-subtle">
              Add
            </button>
            {items.length > 0 &&
              !items.some((it) => it.isTip || isLikelyTipItem(it.name)) && (
                <button
                  type="button"
                  className="btn-add-subtle"
                  title="Add 10% tip split equally"
                  onClick={() => {
                    const suggested = Math.max(10, Math.round((billBasis * 10) / 100));
                    const equalShares: Record<string, number> = {};
                    people.forEach((p) => {
                      equalShares[p.id] = 1;
                    });
                    setItems((prev) => [
                      ...prev,
                      {
                        id: uid('i'),
                        name: 'Tip',
                        price: suggested,
                        taxPct: 0,
                        isAlcohol: false,
                        isTip: true,
                        shares: equalShares,
                      },
                    ]);
                    markBillInteraction();
                    showToast(`Added ${formatINR(suggested, 0)} tip (split equally)`);
                  }}
                >
                  + Tip
                </button>
              )}
          </form>
            </>
          )}

          {items.length > 0 && (
            <button
              type="button"
              className="desktop-shortcut-strip mono"
              onClick={() => setShortcutsOpen(true)}
            >
              <span>
                <kbd>1</kbd>–<kbd>{Math.min(9, people.length)}</kbd> person
              </span>
              <span>
                <kbd>0</kbd> everyone
              </span>
              <span>
                <kbd>←</kbd> <kbd>→</kbd> dish
              </span>
              <span className="desktop-shortcut-more">
                <kbd>?</kbd> all shortcuts
              </span>
            </button>
          )}
        </section>

        {/* TAB 2 (Mobile) / RIGHT COLUMN (Desktop): PAYMENT SLIP */}
        <aside
          className={`slip${mobileView !== 'split' ? ' mobile-hidden' : ''}`}
          aria-label="Final split summary"
        >
          <div className="slip-list-wrap">
            {unassignedCount > 0 && (
              <div className="slip-warning slip-warning-top" role="status">
                <span>
                  {unassignedCount} {unassignedCount === 1 ? 'dish' : 'dishes'} (
                  {formatINR(
                    calc.unassignedItems.reduce((s, i) => s + (Number(i.price) || 0), 0)
                  )}
                  ) left to split
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigateToPage('deck');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  Split dishes
                </button>
              </div>
            )}

            <div className={`settlement-list${isLargeGroup ? ' large-group' : ''}`}>
              {[...calc.results]
                .sort((a, b) => b.final - a.final)
                .map((r, rowIdx) => {
                const isExpanded = expandedPeople.has(r.person.id);
                const showTapHint =
                  rowIdx === 0 && !hasExpandedPersonOnce && r.items.length > 0;
                const hasDelta = Math.abs(r.diff) >= 0.5 && r.raw > 0;
                const diffText =
                  r.raw <= 0
                    ? 'no items'
                    : r.diff < -0.5
                    ? `−${formatINR(Math.abs(r.diff), decimals)}`
                    : r.diff > 0.5
                    ? `+${formatINR(r.diff, decimals)}`
                    : '';
                const isSurcharge = r.diff > 0.5;
                const itemCountLabel =
                  r.items.length === 0
                    ? 'No items'
                    : `${r.items.length} ${r.items.length === 1 ? 'item' : 'items'}`;

                return (
                  <div
                    key={r.person.id}
                    className={`person-settlement${isExpanded ? ' expanded' : ''}`}
                    style={
                      {
                        '--ps-c': r.person.color,
                        '--ps-dc': darkColorForColor(r.person.color),
                      } as React.CSSProperties
                    }
                  >
                    <button
                      type="button"
                      className={`person-settlement-head${showTapHint ? ' has-tap-hint' : ''}`}
                      aria-expanded={isExpanded}
                      onClick={() => {
                        setHasExpandedPersonOnce(true);
                        setExpandedPeople((prev) => {
                          const next = new Set(prev);
                          if (next.has(r.person.id)) next.delete(r.person.id);
                          else next.add(r.person.id);
                          return next;
                        });
                      }}
                    >
                      <div className="ps-left">
                        <span
                          className="ps-dot"
                          style={
                            {
                              '--dot-c': r.person.color,
                              '--dot-dc': darkColorForColor(r.person.color),
                            } as React.CSSProperties
                          }
                          aria-hidden="true"
                        />
                        <div className="ps-name-col">
                          <div className="ps-name">{r.person.name}</div>
                          <div className="ps-sub">
                            <span>{itemCountLabel}</span>
                            {r.raw > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{Math.round(r.pct)}%</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="ps-right-wrap">
                        {showTapHint && (
                          <span className="ps-tap-hint" aria-hidden="true">
                            <span className="ps-tap-ripple" />
                            <svg
                              className="ps-tap-finger"
                              width="20"
                              height="20"
                              viewBox="0 0 24 24"
                              fill="none"
                            >
                              <path
                                d="M9.5 11.5V5.75a1.25 1.25 0 0 1 2.5 0V10m0 0V8.75a1.25 1.25 0 0 1 2.5 0V10.5m0 0v-.75a1.25 1.25 0 0 1 2.5 0v1.25m0 0v-.25a1.25 1.25 0 0 1 2.5 0V14.5c0 3.59-2.46 6.5-5.75 6.5h-1.5c-2.2 0-3.85-1.15-4.95-2.9l-2.1-3.35a1.2 1.2 0 0 1 .4-1.66 1.2 1.2 0 0 1 1.62.35L9.5 15.5v-4Z"
                                fill="currentColor"
                                stroke="var(--paper)"
                                strokeWidth="1.2"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </span>
                        )}
                        <div className="ps-right">
                          <div className="ps-amount">
                            <AnimatedINR value={r.final} decimals={decimals} />
                          </div>
                          {hasDelta && (
                            <div className={`ps-delta${isSurcharge ? ' surcharge' : ''}`}>
                              {diffText}
                            </div>
                          )}
                        </div>
                        <svg
                          className={`ps-chevron${isExpanded ? ' open' : ''}`}
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="ps-details">
                        {r.items.length > 0 ? (
                          r.items.map((it, idx) => (
                            <div key={idx} className="ps-detail-row">
                              <span>
                                <strong>{it.itemName}</strong>
                                {it.totalWeight > 1.001
                                  ? ` (${
                                      Math.abs(it.weight - Math.round(it.weight)) < 0.01
                                        ? Math.round(it.weight)
                                        : Number(it.weight.toFixed(2))
                                    }/${
                                      Math.abs(it.totalWeight - Math.round(it.totalWeight)) < 0.01
                                        ? Math.round(it.totalWeight)
                                        : Number(it.totalWeight.toFixed(2))
                                    })`
                                  : ''}
                                {(it.taxPct > 5 || it.isAlcohol) && (
                                  <span className="ps-tax-tag">
                                    <svg
                                      width="10"
                                      height="10"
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
                                    <span>{it.taxPct > 0 ? `${it.taxPct}% VAT` : 'Alcohol'}</span>
                                  </span>
                                )}
                              </span>
                              <span className="mono">{formatINR(it.rawAmount, 0)}</span>
                            </div>
                          ))
                        ) : (
                          <div className="ps-detail-row">
                            <span>No items assigned</span>
                            <span className="mono">₹0</span>
                          </div>
                        )}

                        {r.raw > 0 && (
                          <div className="ps-detail-calc">
                            <div className="ps-detail-sub">
                              <span>Items subtotal</span>
                              <span className="mono">{formatINR(r.raw, 0)}</span>
                            </div>
                            {r.taxDetails.map((td) => (
                              <div
                                key={td.rate}
                                className={`ps-detail-sub${td.rate > 5 ? ' ps-sub-vat' : ''}`}
                              >
                                <span>{td.label}</span>
                                <span className="mono">+{formatINR(td.taxAmount, 2)}</span>
                              </div>
                            ))}
                            {Math.abs(r.diff) >= 0.5 && (
                              <div
                                className={`ps-detail-sub${
                                  r.diff < 0 ? ' ps-sub-discount' : ' ps-sub-surcharge'
                                }`}
                              >
                                <span>
                                  {r.diff < 0 ? 'Discount share' : 'Extra / Service share'}
                                </span>
                                <span className="mono">
                                  {r.diff < 0
                                    ? `−${formatINR(Math.abs(r.diff), decimals)}`
                                    : `+${formatINR(r.diff, decimals)}`}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="ps-detail-total">
                          <span>Final share</span>
                          <strong>{formatINR(r.final, decimals)}</strong>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="slip-bottom-dock">
              <div className="slip-hero">
                {(calc.hasItemTaxes || billVerification) && items.length > 0 && (() => {
                  const printedSub = billVerification?.printedSubtotal ?? null;
                  const printedTot = billVerification?.printedTotal ?? null;
                  const receiptHasServiceLine = (billVerification?.taxLines ?? []).some(
                    (l) => l.kind === 'service' && l.amount > 0
                  );
                  const userTipTotal = receiptHasServiceLine
                    ? 0
                    : items
                        .filter((it) => it.isTip || isLikelyTipItem(it.name))
                        .reduce((s, it) => s + (Number(it.price) || 0), 0);
                  const nonTipSubtotal = Math.max(0, calc.subtotalAll - userTipTotal);
                  const nonTipTaxedTotal = Math.max(0, calc.taxedSubtotalAll - userTipTotal);
                  const subMatches =
                    printedSub === null || Math.abs(nonTipSubtotal - printedSub) <= 3;
                  const totMatches =
                    printedTot === null || Math.abs(nonTipTaxedTotal - printedTot) <= 3;
                  const hasReceiptRef = printedSub !== null || printedTot !== null;
                  const isVerified = hasReceiptRef && subMatches && totMatches;
                  const hasAlcoholVat = calc.taxBreakdown.some((b) => b.rate > 5);
                  const extraLines = (billVerification?.taxLines ?? []).filter(
                    (l) => l.kind === 'service' || l.kind === 'discount' || l.kind === 'other'
                  );
                  const printedTaxLines = (billVerification?.taxLines ?? []).filter(
                    (l) => l.kind === 'gst' || l.kind === 'vat'
                  );

                  return (
                    <div className={`bill-verify-box${showTaxBreakdown ? ' open' : ''}`}>
                      {showTaxBreakdown && (
                        <div
                          className="bill-drawer-scrim"
                          aria-hidden="true"
                          onClick={() => {
                            setShowTaxBreakdown(false);
                            setTaxDrawerDragY(0);
                          }}
                        />
                      )}
                      <div
                        className={`bill-drawer-mask${showTaxBreakdown ? ' open' : ''}`}
                        aria-hidden={!showTaxBreakdown}
                      >
                        <div
                          className={`bill-verify-panel bill-verify-popover${
                            showTaxBreakdown ? ' open' : ''
                          }${taxDrawerDragY > 0 ? ' dragging' : ''}`}
                          style={
                            taxDrawerDragY > 0
                              ? { transform: `translateY(${taxDrawerDragY}px)` }
                              : undefined
                          }
                          onPointerDown={(e) => {
                            taxDrawerStartYRef.current = e.clientY;
                          }}
                          onPointerMove={(e) => {
                            if (taxDrawerStartYRef.current === null) return;
                            const dy = Math.max(0, e.clientY - taxDrawerStartYRef.current);
                            if (dy > 4) setTaxDrawerDragY(dy);
                          }}
                          onPointerUp={() => {
                            if (taxDrawerStartYRef.current === null) return;
                            const dy = taxDrawerDragY;
                            taxDrawerStartYRef.current = null;
                            if (dy > 44) {
                              setShowTaxBreakdown(false);
                            }
                            setTaxDrawerDragY(0);
                          }}
                          onPointerCancel={() => {
                            taxDrawerStartYRef.current = null;
                            setTaxDrawerDragY(0);
                          }}
                        >
                          <ReceiptZigZag />
                          <div className="bill-verify-popover-body">
                            <button
                              type="button"
                              className="bill-drawer-handle-btn"
                              aria-label="Close bill and tax drawer"
                              onClick={() => {
                                setShowTaxBreakdown(false);
                                setTaxDrawerDragY(0);
                              }}
                            >
                              <span className="bill-drawer-handle" aria-hidden="true" />
                            </button>
                          {(() => {
                            const tipItems = items.filter(
                              (it) => it.isTip || isLikelyTipItem(it.name)
                            );
                            const tipSum = tipItems.reduce(
                              (s, it) => s + (Number(it.price) || 0),
                              0
                            );
                            const dishCount = items.length - tipItems.length;
                            const dishSubtotal = Math.max(0, calc.subtotalAll - tipSum);
                            return (
                              <>
                                <div className="bill-verify-row">
                                  <span>
                                    Items subtotal ({tipSum > 0 ? dishCount : items.length})
                                  </span>
                                  <span className="mono">
                                    {formatINR(tipSum > 0 ? dishSubtotal : calc.subtotalAll, 0)}
                                  </span>
                                </div>

                                {printedSub !== null && !subMatches && (
                                  <>
                                    <div className="bill-verify-row warn">
                                      <span>Receipt Sub Total</span>
                                      <span className="mono">{formatINR(printedSub, 0)}</span>
                                    </div>
                                    <div className="bill-verify-row warn">
                                      <span>
                                        {dishSubtotal < printedSub
                                          ? 'Missing from scan'
                                          : 'Extra in items'}
                                      </span>
                                      <span className="mono">
                                        {formatINR(Math.abs(printedSub - dishSubtotal), 0)}
                                      </span>
                                    </div>
                                  </>
                                )}

                                {calc.taxBreakdown.map((bucket) => (
                                  <div key={bucket.rate} className="bill-verify-row">
                                    <span>
                                      {bucket.label} · on {formatINR(bucket.taxableAmount, 0)}
                                    </span>
                                    <span className="mono">
                                      +{formatINR(bucket.taxAmount, 2)}
                                    </span>
                                  </div>
                                ))}

                                {tipSum > 0 && (() => {
                                  const firstTip = tipItems[0];
                                  const tipWeights = firstTip
                                    ? people
                                        .map((p) => firstTip.shares[p.id] || 0)
                                        .filter((w) => w > 0)
                                    : [];
                                  const isEqualAll =
                                    tipItems.length === 1 &&
                                    tipWeights.length === people.length &&
                                    tipWeights.every(
                                      (w) => Math.abs(w - tipWeights[0]) < 0.01
                                    );
                                  const tipLabel = isEqualAll
                                    ? 'Tip (split equally)'
                                    : tipWeights.length > 0 &&
                                      tipWeights.length < people.length
                                    ? `Tip (${tipWeights.length} ${
                                        tipWeights.length === 1 ? 'person' : 'people'
                                      })`
                                    : 'Tip';
                                  return (
                                    <div className="bill-verify-row">
                                      <span>{tipLabel}</span>
                                      <span className="mono">+{formatINR(tipSum, 0)}</span>
                                    </div>
                                  );
                                })()}
                              </>
                            );
                          })()}

                          {printedTaxLines.length > 0 && (
                            <div className="bill-verify-subblock">
                              <span className="bill-verify-subhead">Printed on receipt</span>
                              {printedTaxLines.map((tl, idx) => (
                                <div key={idx} className="bill-verify-row muted">
                                  <span>{tl.label}</span>
                                  <span className="mono">{formatINR(tl.amount, 2)}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {extraLines.map((tl, idx) => (
                            <div key={idx} className="bill-verify-row muted">
                              <span>{tl.label} (receipt)</span>
                              <span className="mono">
                                {tl.amount < 0
                                  ? `−${formatINR(Math.abs(tl.amount), 2)}`
                                  : `+${formatINR(tl.amount, 2)}`}
                              </span>
                            </div>
                          ))}

                          <div className="bill-verify-row total">
                            <span>
                              {printedTot !== null && totMatches
                                ? 'Bill total (matches receipt)'
                                : 'Calculated bill total'}
                            </span>
                            <span className="mono">
                              {formatINR(Math.round(calc.taxedSubtotalAll), 0)}
                            </span>
                          </div>

                          {printedTot !== null && !totMatches && (
                            <div className="bill-verify-row warn">
                              <span>Receipt Grand Total</span>
                              <span className="mono">{formatINR(printedTot, 0)}</span>
                            </div>
                          )}

                          {Math.abs(calc.paid - Math.round(billBasis)) >= 1 && (
                            <div className="bill-verify-row">
                              <span>
                                {!subMatches && printedTot !== null && Math.abs(calc.paid - printedTot) <= 2
                                  ? 'Scan gap (add missing item)'
                                  : calc.paid < billBasis
                                  ? 'Discount / Savings'
                                  : 'Extra / Service'}
                              </span>
                              <span className="mono">
                                {calc.paid < billBasis
                                  ? `−${formatINR(absDiff, decimals)}`
                                  : `+${formatINR(absDiff, decimals)}`}
                              </span>
                            </div>
                          )}

                          {hasAlcoholVat && (
                            <p className="bill-verify-note">
                              Alcohol VAT is applied only to people who had those drinks.
                            </p>
                          )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="bill-verify-toggle"
                        aria-expanded={showTaxBreakdown}
                        onClick={() => setShowTaxBreakdown((v) => !v)}
                      >
                        <span className="bill-verify-left">
                          <span className="bill-verify-label">Bill &amp; tax breakdown</span>
                          {hasReceiptRef ? (
                            <span
                              className={`bill-verify-badge${
                                isVerified ? ' verified' : ' warn'
                              }`}
                            >
                              {isVerified ? 'Verified' : 'Check bill'}
                            </span>
                          ) : calc.taxBreakdown.length > 0 ? (
                            <span className="bill-verify-badge">
                              {calc.taxBreakdown.map((b) => b.label).join(' · ')}
                            </span>
                          ) : null}
                        </span>
                        <svg
                          className="bill-verify-chevron"
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <polyline points="18 15 12 9 6 15" />
                        </svg>
                      </button>
                    </div>
                  );
                })()}

                <div
                  className="slip-paid-summary"
                  role="button"
                  tabIndex={0}
                  aria-label="Edit what you paid"
                  onClick={() => {
                    const initial = calc.paid > 0 ? calc.paid : Math.round(billBasis);
                    setEditPaidDraft(initial > 0 ? String(Math.round(initial)) : '');
                    setEditPaidOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      const initial = calc.paid > 0 ? calc.paid : Math.round(billBasis);
                      setEditPaidDraft(initial > 0 ? String(Math.round(initial)) : '');
                      setEditPaidOpen(true);
                    }
                  }}
                >
                  <div className="slip-paid-left">
                    <div className="slip-paid-eyebrow">
                      <span>You paid</span>
                      {billBasis > 0 && Math.abs(calc.paid - Math.round(billBasis)) >= 1 && (
                        <span className="slip-paid-orig mono">
                          {formatINR(Math.round(billBasis), 0)}
                        </span>
                      )}
                    </div>
                    <div className="slip-paid-amount-row">
                      <span className="slip-paid-value mono">
                        <AnimatedINR value={calc.paid} decimals={0} />
                      </span>
                      {billBasis > 0 && (
                        <span className={`paid-inline-badge ${factorClass}`}>
                          {diffPct < -0.05 ? (
                            <>−{Math.abs(diffPct).toFixed(0)}% off</>
                          ) : diffPct > 0.05 ? (
                            <>+{diffPct.toFixed(0)}%</>
                          ) : (
                            'Exact'
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="slip-paid-edit-btn" aria-hidden="true">
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                    </svg>
                    <span>Edit</span>
                  </span>
                </div>
              </div>
              {calc.subtotalAll > 0 && unassignedCount > 0 && (
                <div className="slip-receipt-total">
                  <span>Assigned so far</span>
                  <span className="mono slip-receipt-total-val">
                    <AnimatedINR value={calc.finalSum} decimals={decimals} /> /{' '}
                    <AnimatedINR value={calc.paid} decimals={decimals} />
                  </span>
                </div>
              )}

              <div className="slip-cta-row">
                <button
                  type="button"
                  className="slip-save-btn"
                  onClick={() => saveCurrentSplit(false)}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="slip-copy-icon-btn"
                  onClick={handleCopyWhatsApp}
                  aria-label="Copy split text"
                  title="Copy split"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect width="14" height="14" x="8" y="8" rx="2" />
                    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                  </svg>
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    formatWhatsAppSplit(calc)
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="slip-cta slip-wa-primary"
                  onClick={() => {
                    saveCurrentSplit(true);
                    track('whatsapp_opened', {
                      people_count: people.length,
                      item_count: items.length,
                    });
                  }}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.8 14.08c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.2-1.18-1.57-1.18-2.99 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2.01.89 2.15.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.26 1.63 2.04 1.12 1 2.07 1.31 2.36 1.46.29.14.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.56.34.07.12.07.7-.17 1.38Z" />
                  </svg>
                  Send on WhatsApp
                </a>
              </div>
            </div>
          </div>
        </aside>
        </main>
      )}

      {/* While-Uploading People Count & Scan Sheet */}
      <dialog
        ref={scanDialogRef}
        className="app-dialog scan-dialog"
        aria-labelledby="scan-modal-title"
        onCancel={(e) => {
          if (scanModalState.scanning) e.preventDefault();
          else setScanModalState((s) => ({ ...s, open: false }));
        }}
      >
        {(() => {
          const scanReady = !scanModalState.scanning && scanModalState.foundCount > 0;
          const detectedBillTotal =
            billVerification?.printedTotal && billVerification.printedTotal > 0
              ? Math.round(billVerification.printedTotal)
              : null;
          const primaryPhoto = uploadedPhotos[0];

          return (
            <>
              <div className={`scan-modal-hero${scanReady ? ' ready' : ''}`}>
                <div className="scan-hero-bar">
                  <div className="scan-receipt-preview">
                    {primaryPhoto ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={primaryPhoto.url} alt="Uploaded bill photo" />
                      </>
                    ) : (
                      <div className="scan-receipt-placeholder" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
                          <path d="M8 7h8M8 11h8M8 15h5" />
                        </svg>
                      </div>
                    )}
                    {scanModalState.scanning && <span className="scan-beam" aria-hidden="true" />}
                  </div>

                  <div className="scan-hero-meta">
                    <div className="scan-hero-status">
                      {modalAutoAdvancing ? (
                        `Opening bill…`
                      ) : scanReady ? (
                        <>
                          <span>
                            {scanModalState.foundCount}{' '}
                            {scanModalState.foundCount === 1 ? 'item' : 'items'}
                          </span>
                          {detectedBillTotal && (
                            <>
                              <span className="scan-hero-sep" aria-hidden="true">·</span>
                              <span className="scan-hero-total mono">
                                ₹{detectedBillTotal.toLocaleString('en-IN')}
                              </span>
                            </>
                          )}
                        </>
                      ) : (
                        scanModalState.message
                      )}
                    </div>

                    {scanModalState.scanning ? (
                      <div className="scan-modal-track">
                        <div
                          className="scan-modal-fill scanning"
                          style={{ width: `${scanModalState.progress}%` }}
                        />
                      </div>
                    ) : uploadedPhotos.length > 1 ? (
                      <div className="scan-hero-sub">
                        {uploadedPhotos.length} pages scanned
                      </div>
                    ) : null}
                  </div>

                  {uploadedPhotos.length < 4 && (
                    <button
                      type="button"
                      className="modal-add-photo-btn"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <path d="M12 5v14M5 12h14" />
                      </svg>
                      <span>Page</span>
                    </button>
                  )}
                </div>
                <div className="scan-hero-tear" aria-hidden="true" />
              </div>

              <div className="scan-modal-body">
                <div className="scan-section">
                  <div className="scan-section-head">
                    <h1 id="scan-modal-title" className="scan-modal-title">
                      Who&apos;s splitting?
                    </h1>
                    {people.length > 6 && (
                      <div className="scan-overflow-stepper">
                        <button
                          type="button"
                          className="stepper-btn"
                          aria-label="Remove last person"
                          onClick={() => {
                            setPeopleCount(people.length - 1);
                            modalCountPickedRef.current = true;
                            cancelModalAutoAdvance();
                          }}
                        >
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                            <line x1="5" y1="12" x2="19" y2="12" />
                          </svg>
                        </button>
                        <span className="scan-stepper-label mono">{people.length}</span>
                      </div>
                    )}
                  </div>

                  <div className="quick-count-grid">
                    {[2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        autoFocus={n === Math.min(6, Math.max(2, people.length))}
                        className={`quick-count-btn${people.length === n ? ' active' : ''}`}
                        onClick={() => {
                          setPeopleCount(n);
                          modalCountPickedRef.current = true;
                          cancelModalAutoAdvance();
                        }}
                      >
                        {n}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-label="Add another person"
                      className={`quick-count-btn quick-count-more${people.length > 6 ? ' active' : ''}`}
                      onClick={() => {
                        setPeopleCount(Math.max(7, people.length + 1));
                        modalCountPickedRef.current = true;
                        cancelModalAutoAdvance();
                      }}
                    >
                      {people.length > 6 ? `${people.length}+` : '+'}
                    </button>
                  </div>
                </div>

                <div className="scan-section">
                  <div className="modal-section-label">
                    <span>Names</span>
                  </div>
                  <div className="modal-names-grid">
                    {people.map((p, idx) => (
                      <div key={p.id} className="modal-name-field">
                        <span
                          className="person-dot"
                          style={{ background: p.color, width: 8, height: 8 }}
                        />
                        <input
                          ref={(el) => {
                            modalNameInputRefs.current[idx] = el;
                          }}
                          type="text"
                          enterKeyHint={idx < people.length - 1 ? 'next' : 'done'}
                          value={p.name}
                          placeholder={`Person ${idx + 1}`}
                          aria-label={`Name for person ${idx + 1}`}
                          onFocus={() => {
                            cancelModalAutoAdvance();
                            if (/^person\s*\d+$/i.test(p.name.trim())) {
                              setPeople((prev) =>
                                prev.map((x) => (x.id === p.id ? { ...x, name: '' } : x))
                              );
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const nextInput = modalNameInputRefs.current[idx + 1];
                              if (nextInput) {
                                nextInput.focus();
                              } else {
                                e.currentTarget.blur();
                              }
                            }
                          }}
                          onChange={(e) => {
                            cancelModalAutoAdvance();
                            const val = e.target.value;
                            setPeople((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, name: val } : x))
                            );
                          }}
                          onBlur={(e) => {
                            const formatted = capitalizeFirst(e.target.value);
                            setPeople((prev) =>
                              prev.map((x) =>
                                x.id === p.id
                                  ? { ...x, name: formatted || `Person ${idx + 1}` }
                                  : x
                              )
                            );
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="scan-modal-footer">
                <button
                  type="button"
                  className={`modal-done-btn${scanReady ? ' ready' : ''}`}
                  disabled={scanModalState.scanning}
                  onClick={() => {
                    cancelModalAutoAdvance();
                    if (scanModalState.foundCount > 0) {
                      triggerBillTear(scanModalState.foundCount);
                    }
                    setScanModalState((s) => ({ ...s, open: false }));
                  }}
                >
                  {scanModalState.scanning ? (
                    <>
                      <span className="scan-btn-spinner" aria-hidden="true" />
                      <span>Reading your bill…</span>
                    </>
                  ) : (
                    <>
                      <span>Start splitting</span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12h14M13 5l7 7-7 7" />
                      </svg>
                    </>
                  )}
                </button>
              </div>
            </>
          );
        })()}
      </dialog>

      {/* Past Splits History Dialog */}
      <dialog
        ref={historyDialogRef}
        className="app-dialog"
        aria-label="Past saved splits"
        onClose={() => setHistoryOpen(false)}
        onClick={(e) => {
          if (e.target === historyDialogRef.current) setHistoryOpen(false);
        }}
      >
        <div className="history-dialog-inner">
          <div className="lightbox-head">
            <span>Past Splits ({savedSplits.length})</span>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setHistoryOpen(false)}
            >
              Close
            </button>
          </div>
          <div className="history-list">
          {savedSplits.length === 0 ? (
            <div
              style={{
                padding: '24px 8px',
                textAlign: 'center',
                color: 'var(--ink-tertiary)',
                fontSize: '13.5px',
              }}
            >
              No past splits yet. Saved and copied bills show up here.
            </div>
          ) : (
            savedSplits.map((s) => {
              const dt = new Date(s.savedAt);
              const dateLabel = Number.isNaN(dt.getTime())
                ? ''
                : dt.toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
              return (
                <div key={s.id} className="history-card">
                  <div className="history-meta">
                    <div className="history-title">{s.title}</div>
                    <div className="history-sub">
                      {formatINR(s.paidAmount, 0)} · {s.people.length} people ·{' '}
                      {s.items.length} items · {dateLabel}
                    </div>
                  </div>
                  <div className="history-actions">
                    <button
                      type="button"
                      className="history-load-btn"
                      onClick={() => loadSavedSplit(s)}
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      className="item-delete"
                      aria-label="Delete saved split"
                      onClick={() => {
                        persistHistory(savedSplits.filter((x) => x.id !== s.id));
                        if (s.id === currentSplitId) {
                          setCurrentSplitId(createSplitId());
                        }
                      }}
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M3 6h18" />
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })
          )}
          </div>
        </div>
      </dialog>

      {/* Photo Preview Lightbox */}
      <dialog
        ref={lightboxDialogRef}
        className="app-dialog lightbox"
        aria-label="Receipt photo preview"
        onClose={() => setLightboxPhoto(null)}
        onClick={(e) => {
          if (e.target === lightboxDialogRef.current) setLightboxPhoto(null);
        }}
      >
        {lightboxPhoto && (
          <>
            <div className="lightbox-head">
              <span>{lightboxPhoto.name}</span>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setLightboxPhoto(null)}
              >
                Close
              </button>
            </div>
            <div className="lightbox-body">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={lightboxPhoto.url} alt="Uploaded receipt" />
            </div>
          </>
        )}
      </dialog>

      {/* Edit What You Paid Modal (reuses our full PaidAmountStep with keypad, rolling drop & confetti) */}
      <dialog
        ref={paidEditorDialogRef}
        className="app-dialog paid-editor-dialog"
        aria-label="Edit what you paid"
        onClose={() => setEditPaidOpen(false)}
        onClick={(e) => {
          if (e.target === paidEditorDialogRef.current) setEditPaidOpen(false);
        }}
      >
        {editPaidOpen && (
          <PaidAmountStep
            billTotal={Math.round(billBasis)}
            itemCount={items.length}
            initialDraft={editPaidDraft}
            onDraftChange={setEditPaidDraft}
            onBack={() => setEditPaidOpen(false)}
            onConfirm={(amount) => {
              setPaidAmount(amount);
              setPaidConfigured(true);
              markSplitInteraction();
              setEditPaidOpen(false);
            }}
          />
        )}
      </dialog>

      {/* Personalized Keyboard Shortcuts Guide Modal */}
      <dialog
        ref={shortcutsDialogRef}
        className="app-dialog shortcuts-dialog"
        aria-label="Keyboard shortcuts"
        onClose={() => setShortcutsOpen(false)}
        onClick={(e) => {
          if (e.target === shortcutsDialogRef.current) setShortcutsOpen(false);
        }}
      >
        <div className="shortcuts-head">
          <div>
            <h2 className="shortcuts-title">Keyboard shortcuts</h2>
            <p className="shortcuts-sub">
              Personalized for your {people.length}-person table
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setShortcutsOpen(false)}
          >
            Esc
          </button>
        </div>

        <div className="shortcuts-body">
          <div className="shortcuts-section">
            <div className="shortcuts-section-label mono">ASSIGN PEOPLE</div>
            <div className="shortcuts-people-grid">
              {people.slice(0, 9).map((p, idx) => (
                <div key={p.id} className="shortcuts-person-row">
                  <span className="shortcuts-person-left">
                    <span
                      className="ps-dot"
                      style={
                        {
                          '--dot-c': p.color,
                          '--dot-dc': darkColorForColor(p.color),
                        } as React.CSSProperties
                      }
                      aria-hidden="true"
                    />
                    <span className="shortcuts-person-name">{p.name}</span>
                  </span>
                  <kbd className="shortcuts-kbd mono">{idx + 1}</kbd>
                </div>
              ))}
              <div className="shortcuts-person-row all">
                <span className="shortcuts-person-name">Everyone</span>
                <span className="shortcuts-kbd-group">
                  <kbd className="shortcuts-kbd mono">0</kbd>
                  <span className="shortcuts-or">or</span>
                  <kbd className="shortcuts-kbd mono">A</kbd>
                </span>
              </div>
            </div>
          </div>

          <div className="shortcuts-section">
            <div className="shortcuts-section-label mono">NAVIGATE &amp; BILL</div>
            <div className="shortcuts-list">
              <div className="shortcuts-row">
                <span>Previous / Next dish</span>
                <span className="shortcuts-kbd-group">
                  <kbd className="shortcuts-kbd mono">←</kbd>
                  <kbd className="shortcuts-kbd mono">→</kbd>
                </span>
              </div>
              <div className="shortcuts-row">
                <span>Paste bill photo from clipboard</span>
                <span className="shortcuts-kbd-group">
                  <kbd className="shortcuts-kbd mono">⌘V</kbd>
                </span>
              </div>
              <div className="shortcuts-row">
                <span>Toggle this shortcuts guide</span>
                <span className="shortcuts-kbd-group">
                  <kbd className="shortcuts-kbd mono">?</kbd>
                </span>
              </div>
            </div>
          </div>
        </div>
      </dialog>

      {/* Reactive Onboarding Nudge */}
      <div
        className={`nudge-card${nudge.visible ? ' visible' : ''}`}
        role="status"
        aria-live="polite"
      >
        <div className="nudge-copy">
          <strong>{nudge.title}</strong>
          <span>{nudge.body}</span>
        </div>
        <button
          type="button"
          className="nudge-dismiss"
          onClick={() => {
            onboardRef.current.done = true;
            localStorage.setItem(ONBOARD_KEY, '1');
            setNudge((n) => ({ ...n, visible: false }));
          }}
        >
          Got it
        </button>
      </div>

      {/* Signature Bill-Tearing Transition Overlay */}
      {tearOverlay.active && (
        <div className="bill-tear-overlay" aria-hidden="true">
          <div className="bill-tear-half bill-tear-left">
            <div className="bill-tear-paper">
              <div className="bill-tear-brand">SPLIT BHEJO</div>
              <div className="bill-tear-rule" />
              <div className="bill-tear-meta">{tearOverlay.label}</div>
            </div>
          </div>
          <div className="bill-tear-half bill-tear-right">
            <div className="bill-tear-paper">
              <div className="bill-tear-brand">SPLIT BHEJO</div>
              <div className="bill-tear-rule" />
              <div className="bill-tear-meta">{tearOverlay.label}</div>
            </div>
          </div>
        </div>
      )}

      <div
        className={`toast${toastVisible ? ' show' : ''}`}
        role="status"
        aria-live="polite"
      >
        {toastMsg}
      </div>
    </div>
  );
}
