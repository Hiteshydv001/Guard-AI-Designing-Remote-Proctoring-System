/* Browser media helpers for the proctored exam room. All analysis happens on the server; the browser
 * only captures small JPEG frames and a short microphone summary. */

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let canvas: HTMLCanvasElement | null = null;

/** Grab the current video frame as a JPEG data URL (default 640 px wide, ~25 KB). */
export function captureJpeg(video: HTMLVideoElement | null, width = 640, quality = 0.7): string | null {
  if (!video || video.readyState < 2 || !video.videoWidth) return null;
  canvas ??= document.createElement("canvas");
  const scale = Math.min(1, width / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

/** Capture `count` frames spaced `gapMs` apart. */
export async function captureBurst(video: HTMLVideoElement | null, count: number, gapMs: number): Promise<string[]> {
  const frames: string[] = [];
  for (let i = 0; i < count; i++) {
    const f = captureJpeg(video);
    if (f) frames.push(f);
    if (i < count - 1) await sleep(gapMs);
  }
  return frames;
}

/** Opens camera (+ microphone when wanted). Falls back to video-only if the mic is refused. */
export async function openMedia(wantAudio: boolean): Promise<{ stream: MediaStream; audio: boolean }> {
  const video = { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" };
  if (wantAudio) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video, audio: { echoCancellation: false, noiseSuppression: false } });
      return { stream, audio: true };
    } catch {
      /* fall through to video only */
    }
  }
  const stream = await navigator.mediaDevices.getUserMedia({ video });
  return { stream, audio: false };
}

export type AudioReading = { level: number; voice: number; speech_ms: number; window_ms: number };

const WINDOW_MS = 100;
const FLOOR_WINDOWS = 100; // 10 s of history for the background level

/**
 * Listens to the microphone in 100 ms windows and summarises everything since the last `read()`:
 *  - level: peak loudness (RMS, 0..1), so a short burst between two frame uploads isn't missed
 *  - speech_ms: how long it sounded like someone speaking, i.e. clearly above the room's background level with most
 *    energy in the voice band (250-4000 Hz; fans and hum sit lower, hiss higher)
 *  - voice: speech_ms as a share of the interval (kept for older servers)
 * The background level is the 10th percentile of the last 10 s, so it follows the room (a fan, traffic) but never
 * "learns" a person's voice, and there is no fixed minimum loudness (quiet speech near a laptop mic still counts).
 * Only these numbers leave the browser; no audio is recorded or uploaded.
 */
export class AudioMeter {
  private ctx: AudioContext;
  private analyser: AnalyserNode;
  private wave: Float32Array<ArrayBuffer>;
  private spectrum: Float32Array<ArrayBuffer>;
  private timer: ReturnType<typeof setInterval>;
  private history: number[] = [];
  private peak = 0;
  private windows = 0;
  private speechWindows = 0;
  private since = performance.now();
  level = 0;

  constructor(stream: MediaStream) {
    this.ctx = new AudioContext();
    const src = this.ctx.createMediaStreamSource(stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.2;
    this.wave = new Float32Array(this.analyser.fftSize);
    this.spectrum = new Float32Array(this.analyser.frequencyBinCount);
    src.connect(this.analyser);
    this.timer = setInterval(() => this.sample(), WINDOW_MS);
  }

  private background(): number {
    if (this.history.length < 5) return 0.002;
    const sorted = [...this.history].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * 0.1)];
  }

  private sample() {
    this.analyser.getFloatTimeDomainData(this.wave);
    let sum = 0;
    for (let i = 0; i < this.wave.length; i++) sum += this.wave[i] * this.wave[i];
    const rms = Math.min(1, Math.sqrt(sum / this.wave.length));
    this.level = rms;
    if (rms > this.peak) this.peak = rms;

    // Share of energy in the voice band (the spectrum is in dBFS; convert to power).
    this.analyser.getFloatFrequencyData(this.spectrum);
    const hzPerBin = this.ctx.sampleRate / this.analyser.fftSize;
    let band = 0;
    let total = 0;
    for (let i = 1; i < this.spectrum.length; i++) {
      const hz = i * hzPerBin;
      if (hz < 70 || hz > 8000) continue;
      const power = 10 ** (this.spectrum[i] / 10);
      total += power;
      if (hz >= 250 && hz <= 4000) band += power;
    }
    const floor = this.background();
    const voiced = total > 0 && band / total > 0.5 && rms > Math.max(0.004, floor * 3);

    this.history.push(rms);
    if (this.history.length > FLOOR_WINDOWS) this.history.shift();
    this.windows++;
    if (voiced) this.speechWindows++;
  }

  resume() {
    this.ctx.resume().catch(() => undefined);
  }

  /** Summary since the previous read. */
  read(): AudioReading {
    const now = performance.now();
    const window_ms = Math.round(now - this.since);
    const out = {
      level: Math.round(this.peak * 1000) / 1000,
      voice: this.windows ? Math.round((this.speechWindows / this.windows) * 100) / 100 : 0,
      speech_ms: this.speechWindows * WINDOW_MS,
      window_ms,
    };
    this.peak = 0;
    this.windows = 0;
    this.speechWindows = 0;
    this.since = now;
    return out;
  }

  close() {
    clearInterval(this.timer);
    this.ctx.close().catch(() => undefined);
  }
}

export async function enterFullscreen() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
  } catch {
    /* unsupported (iOS Safari) — the overlay explains it */
  }
}

export function hasExtendedDisplay(): boolean {
  return Boolean((window.screen as Screen & { isExtended?: boolean }).isExtended);
}
