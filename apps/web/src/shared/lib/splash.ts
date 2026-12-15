import { haptic } from './telegram';

// Launch splash defined inline in index.html. Shown only while the Mini App is opening.
const MIN_VISIBLE_MS = 700; // avoid a one-frame flash on fast loads
const BEAT_MS = 600; // must match the splash-pulse duration in index.html
const MAX_BEATS = 18; // stop buzzing if loading drags on (~11s)

let hidden = false;
let beatTimer: number | undefined;

/** Heartbeat-style "tuk-tuk" buzz while the splash is on screen. */
export function startSplashHaptics(): void {
  let beats = 0;
  const beat = () => {
    if (hidden || beats++ >= MAX_BEATS) return stopSplashHaptics();
    haptic.impact('heavy');
    window.setTimeout(() => !hidden && haptic.impact('light'), 140);
  };
  beat();
  beatTimer = window.setInterval(beat, BEAT_MS);
}

function stopSplashHaptics(): void {
  window.clearInterval(beatTimer);
  beatTimer = undefined;
}

export function hideSplash(): void {
  if (hidden) return;
  hidden = true;
  stopSplashHaptics();
  const el = document.getElementById('splash');
  if (!el) return;
  const wait = Math.max(0, MIN_VISIBLE_MS - performance.now());
  window.setTimeout(() => {
    haptic.success(); // "opened" buzz as the app is revealed
    el.classList.add('splash-hide');
    window.setTimeout(() => el.remove(), 400);
  }, wait);
}
