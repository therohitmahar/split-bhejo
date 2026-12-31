'use client';

import posthog from 'posthog-js';
import { track as vercelTrack } from '@vercel/analytics';

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const DIRECT_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';
const API_HOST =
  process.env.NODE_ENV === 'production' ? '/ingest' : DIRECT_HOST;
const UI_HOST = DIRECT_HOST.includes('eu.i.posthog.com')
  ? 'https://eu.posthog.com'
  : 'https://us.posthog.com';

function isLocalHost(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.startsWith('192.168.') ||
    host.startsWith('10.')
  );
}

let initialized = false;
let clickListenerAttached = false;

function attachClickTracker() {
  if (clickListenerAttached || typeof document === 'undefined') return;
  clickListenerAttached = true;

  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as HTMLElement | null;
      const el = target?.closest?.('button, a[href]') as
        | HTMLButtonElement
        | HTMLAnchorElement
        | null;
      if (!el || ('disabled' in el && el.disabled)) return;

      const rawLabel =
        el.getAttribute('data-track') ||
        el.getAttribute('aria-label') ||
        el.textContent ||
        '';
      const label = rawLabel.replace(/\s+/g, ' ').trim().slice(0, 80);
      if (!label) return;

      const kind = el.tagName === 'A' ? 'link' : 'button';
      const href = kind === 'link' ? el.getAttribute('href') : undefined;

      track('ui_click', {
        label,
        kind,
        path: window.location.pathname,
        ...(href ? { href } : {}),
      });
    },
    { capture: true, passive: true }
  );
}

export function initAnalytics() {
  if (initialized || typeof window === 'undefined') return;
  // Never send PostHog events from local development or LAN preview
  if (process.env.NODE_ENV !== 'production' || isLocalHost()) return;
  if (!KEY) return;

  posthog.init(KEY, {
    api_host: API_HOST,
    ui_host: UI_HOST,
    capture_pageview: false, // tracked manually on page transitions (home / deck / split)
    capture_pageleave: true,
    person_profiles: 'identified_only',
    autocapture: false,
    persistence: 'localStorage+cookie',
  });

  // Register app identifier + any UTM params once so Split Bhejo events stay cleanly
  // filterable (app = "split-bhejo") even when sharing a single free PostHog project.
  const params = new URLSearchParams(window.location.search);
  const superProps: Record<string, string> = {
    app: 'split-bhejo',
  };
  for (const k of [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_term',
  ]) {
    const val = params.get(k);
    if (val) superProps[k] = val;
  }
  posthog.register(superProps);

  initialized = true;
  attachClickTracker();
}

export function track(event: string, properties?: Record<string, unknown>) {
  if (initialized) {
    posthog.capture(event, properties);
  }
  if (
    event !== 'ui_click' &&
    typeof window !== 'undefined' &&
    process.env.NODE_ENV === 'production' &&
    !isLocalHost()
  ) {
    const clean: Record<string, string | number | boolean> = {};
    if (properties) {
      for (const [k, v] of Object.entries(properties)) {
        if (
          typeof v === 'string' ||
          typeof v === 'number' ||
          typeof v === 'boolean'
        ) {
          clean[k] = v;
        }
      }
    }
    try {
      vercelTrack(event, Object.keys(clean).length > 0 ? clean : undefined);
    } catch {
      // ignore if Vercel Analytics script is blocked
    }
  }
}

export function trackPageView(page: 'home' | 'deck' | 'list' | 'split') {
  if (!initialized || typeof window === 'undefined') return;
  posthog.capture('$pageview', {
    $current_url: window.location.href,
    app_page: page,
  });
}
