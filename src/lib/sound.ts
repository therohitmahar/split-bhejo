'use client';

// Procedural thermal-receipt paper tear sound using Web Audio API (zero external assets)
export function playPaperTearSound() {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const duration = 0.62;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // Build fibrous paper-rip noise: soft start, jagged crackle bursts, crisp tail
    let last = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Envelope: quick catch -> sustained rip -> clean release
      const env =
        t < 0.08
          ? t / 0.08
          : t < 0.72
          ? 0.75 + 0.25 * Math.sin(t * Math.PI * 19) * Math.cos(t * Math.PI * 7)
          : Math.max(0, (1 - t) / 0.28);

      // High-frequency crisp white + slight pink smoothing for paper texture
      const white = Math.random() * 2 - 1;
      last = last * 0.35 + white * 0.65;
      // Tiny fiber snaps
      const snap = Math.random() > 0.985 ? (Math.random() * 2 - 1) * 1.4 : 0;
      data[i] = (last * 0.7 + snap * 0.3) * env * 0.26;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.Q.value = 1.1;
    bandpass.frequency.setValueAtTime(1600, ctx.currentTime);
    bandpass.frequency.exponentialRampToValueAtTime(3400, ctx.currentTime + 0.24);
    bandpass.frequency.exponentialRampToValueAtTime(1100, ctx.currentTime + duration);

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 650;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.85, ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

    source.connect(bandpass);
    bandpass.connect(highpass);
    highpass.connect(gain);
    gain.connect(ctx.destination);

    source.start();
    source.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Ignore autoplay or Web Audio restrictions silently
  }
}

// Shorter, crisp paper-card flick sound for Deck card swipes
export function playCardSwipeSound(direction: 'next' | 'prev' = 'next') {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const duration = 0.17;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let last = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env =
        t < 0.14 ? t / 0.14 : Math.pow(Math.max(0, 1 - (t - 0.14) / 0.86), 1.4);
      const white = Math.random() * 2 - 1;
      last = last * 0.45 + white * 0.55;
      data[i] = last * env * 0.22;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.Q.value = 1.0;
    const startFreq = direction === 'next' ? 1300 : 2100;
    const endFreq = direction === 'next' ? 2800 : 1050;
    bandpass.frequency.setValueAtTime(startFreq, ctx.currentTime);
    bandpass.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.75, ctx.currentTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

    source.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(ctx.destination);

    source.start();
    source.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Ignore autoplay or Web Audio restrictions silently
  }
}
