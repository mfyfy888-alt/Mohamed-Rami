/**
 * Lightweight Web Audio API chime for live admin notifications.
 * Zero external audio assets needed; gracefully no-ops when muted or blocked.
 */
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockNotificationSound(): void {
  getAudioContext();
}

function scheduleChime(ctx: AudioContext): void {
  const now = ctx.currentTime;

  // Limiter prevents clipping/distortion on phone & laptop speakers at high gain
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.95, now);

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-10, now);
  compressor.knee.setValueAtTime(6, now);
  compressor.ratio.setValueAtTime(8, now);
  compressor.attack.setValueAtTime(0.003, now);
  compressor.release.setValueAtTime(0.12, now);

  masterGain.connect(compressor);
  compressor.connect(ctx.destination);

  // Loud, bright rising notification bell repeated briefly to catch attention
  const notes = [
    {freq: 784, start: 0, duration: 0.22, peak: 0.72}, // G5
    {freq: 1046.5, start: 0.12, duration: 0.24, peak: 0.8}, // C6
    {freq: 1318.5, start: 0.24, duration: 0.34, peak: 0.85}, // E6
    {freq: 1046.5, start: 0.5, duration: 0.22, peak: 0.75}, // C6
    {freq: 1318.5, start: 0.62, duration: 0.42, peak: 0.88}, // E6
  ];

  notes.forEach(({freq, start, duration, peak}) => {
    const t0 = now + start;

    // Triangle fundamental cuts through much louder than sine
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t0);

    oscGain.gain.setValueAtTime(0.0001, t0);
    oscGain.gain.exponentialRampToValueAtTime(peak, t0 + 0.015);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(oscGain);
    oscGain.connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);

    // Bright octave harmonic for crisp bell presence
    const harmonic = ctx.createOscillator();
    const harmGain = ctx.createGain();
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, t0);

    harmGain.gain.setValueAtTime(0.0001, t0);
    harmGain.gain.exponentialRampToValueAtTime(peak * 0.4, t0 + 0.012);
    harmGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration * 0.75);

    harmonic.connect(harmGain);
    harmGain.connect(masterGain);
    harmonic.start(t0);
    harmonic.stop(t0 + duration + 0.03);
  });
}

export function playAdminNotificationSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => scheduleChime(ctx))
        .catch(() => {});
      return;
    }
    scheduleChime(ctx);
  } catch {
    // Browser autoplay policies may block sound before user interaction
  }
}

const SOUND_PREF_KEY = 'mr_admin_sound_enabled';

export function getAdminSoundEnabled(): boolean {
  try {
    const saved = window.localStorage.getItem(SOUND_PREF_KEY);
    return saved === null ? true : saved === '1';
  } catch {
    return true;
  }
}

export function setAdminSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}
