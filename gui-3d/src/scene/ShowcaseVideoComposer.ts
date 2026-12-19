import { ShowcaseEventBadge } from '../store/useEnergyStore';
import { WeatherType } from '../types/energy';

export interface ShowcaseHudSnapshot {
  elapsed: number;
  duration: number;
  actIndex: number;
  title: string;
  subtitle: string;
  badge: ShowcaseEventBadge;
  hour: number;
  weather: WeatherType;
  dayNumber: number;
  solarKw: number;
  socPercent: number;
  gridKw: number;
  homeLoadKw: number;
  blackoutMode: boolean;
}

export interface VideoFormatChoice {
  mimeType: string;
  ext: 'mp4' | 'webm';
}

const MIME_CANDIDATES: VideoFormatChoice[] = [
  { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
  { mimeType: 'video/mp4;codecs=avc1', ext: 'mp4' },
  { mimeType: 'video/mp4', ext: 'mp4' },
  { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
  { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
  { mimeType: 'video/webm', ext: 'webm' },
];

export function pickBestVideoFormat(): VideoFormatChoice | null {
  if (typeof MediaRecorder === 'undefined') return null;
  if (typeof MediaRecorder.isTypeSupported !== 'function') {
    return { mimeType: 'video/webm', ext: 'webm' };
  }
  for (const cand of MIME_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(cand.mimeType)) {
        return cand;
      }
    } catch {
      // continue probing
    }
  }
  return null;
}

function formatClock(hourFloat: number): string {
  const normalized = ((hourFloat % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawBroadcastHud(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  snap: ShowcaseHudSnapshot,
): void {
  const s = Math.max(0.62, Math.min(1.25, w / 1440));
  const pad = Math.round(24 * s);

  // Subtle top/bottom cinema vignette for crisp legibility over bright sky or lawn
  const botGrad = ctx.createLinearGradient(0, h - 180 * s, 0, h);
  botGrad.addColorStop(0, 'rgba(10, 14, 20, 0)');
  botGrad.addColorStop(1, 'rgba(10, 14, 20, 0.36)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, h - 180 * s, w, 180 * s);

  // 1. Top-Right Compact Telemetry Pill
  const pillW = Math.round(520 * s);
  const pillH = Math.round(54 * s);
  const pillX = w - pad - pillW;
  const pillY = pad;

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12 * s);
  ctx.fillStyle = 'rgba(14, 19, 26, 0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = Math.max(1, 1.2 * s);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(13 * s)}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = '#F2F5F8';
  ctx.fillText('EcoPulse 3D', pillX + 16 * s, pillY + 18 * s);

  ctx.font = `600 ${Math.round(11 * s)}px ui-monospace, monospace`;
  ctx.fillStyle = '#9FB0C2';
  ctx.fillText(
    `DAY ${snap.dayNumber} • ${formatClock(snap.hour)} • ${snap.weather}`,
    pillX + 16 * s,
    pillY + 37 * s,
  );

  const metrics: { label: string; val: string; color: string }[] = [
    { label: 'PV', val: `${snap.solarKw.toFixed(1)}kW`, color: '#F5BA4B' },
    { label: 'BAT', val: `${Math.round(snap.socPercent)}%`, color: '#53D69F' },
    {
      label: 'GRID',
      val: snap.blackoutMode ? 'OFF' : `${snap.gridKw.toFixed(1)}kW`,
      color: snap.blackoutMode ? '#F06A6A' : '#EB8F6B',
    },
    { label: 'LOAD', val: `${snap.homeLoadKw.toFixed(1)}kW`, color: '#78B4F0' },
  ];

  let mx = pillX + 225 * s;
  for (const m of metrics) {
    ctx.font = `600 ${Math.round(10 * s)}px ui-monospace, monospace`;
    ctx.fillStyle = '#8FA0B2';
    ctx.fillText(m.label, mx, pillY + 17 * s);

    ctx.font = `700 ${Math.round(13 * s)}px ui-monospace, monospace`;
    ctx.fillStyle = m.color;
    ctx.fillText(m.val, mx, pillY + 36 * s);
    mx += 73 * s;
  }

  // 2. Top-Center Dynamic Event Badge (Blackout / OverloadException)
  if (snap.badge) {
    const isDanger = snap.badge.tone === 'danger';
    ctx.font = `700 ${Math.round(12 * s)}px ui-monospace, monospace`;
    const txtW = ctx.measureText(snap.badge.label).width;
    const bw = txtW + 40 * s;
    const bh = 34 * s;
    const bx = (w - bw) * 0.5;
    const by = pad + 6 * s;

    drawRoundedRect(ctx, bx, by, bw, bh, 999);
    ctx.fillStyle = isDanger ? 'rgba(130, 26, 28, 0.9)' : 'rgba(138, 82, 18, 0.9)';
    ctx.fill();
    ctx.strokeStyle = isDanger ? '#F05252' : '#F0A429';
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();

    ctx.fillStyle = '#FFF7EB';
    ctx.fillText(snap.badge.label, bx + 20 * s, by + bh * 0.5 + 1);
  }

  // 3. Bottom-Left Broadcast Documentary Lower-Third Card
  const cardW = Math.min(Math.round(690 * s), w - pad * 2);
  const cardH = Math.round(92 * s);
  const cardX = pad;
  const cardY = h - pad - cardH;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 14 * s);
  ctx.fillStyle = 'rgba(13, 18, 25, 0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(1, 1.2 * s);
  ctx.stroke();

  // Left vertical accent bar
  const accentColor =
    snap.badge?.tone === 'danger'
      ? '#F05252'
      : snap.badge?.tone === 'warning'
        ? '#F0A429'
        : '#34B37E';
  drawRoundedRect(ctx, cardX + 12 * s, cardY + 14 * s, 4 * s, cardH - 32 * s, 2 * s);
  ctx.fillStyle = accentColor;
  ctx.fill();

  // Act badge + timestamp
  const actLabel = `ACT ${snap.actIndex} / 6`;
  const badgeW = 68 * s;
  const badgeH = 20 * s;
  drawRoundedRect(ctx, cardX + 26 * s, cardY + 14 * s, badgeW, badgeH, 5 * s);
  ctx.fillStyle = 'rgba(52, 179, 126, 0.2)';
  ctx.fill();
  ctx.font = `700 ${Math.round(10.5 * s)}px ui-monospace, monospace`;
  ctx.fillStyle = '#6AE0AF';
  ctx.fillText(actLabel, cardX + 34 * s, cardY + 24 * s);

  ctx.fillStyle = '#92A4B7';
  ctx.fillText(
    `${formatSeconds(snap.elapsed)} / ${formatSeconds(snap.duration)}`,
    cardX + 104 * s,
    cardY + 24 * s,
  );

  // Headline & 1-line technical subtitle
  ctx.font = `700 ${Math.round(16 * s)}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = '#F7F9FC';
  ctx.fillText(snap.title, cardX + 26 * s, cardY + 48 * s);

  ctx.font = `400 ${Math.round(12 * s)}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = '#B8C4D0';
  ctx.fillText(snap.subtitle, cardX + 26 * s, cardY + 69 * s, cardW - 44 * s);

  // Smooth bottom progress track
  const progX = cardX + 26 * s;
  const progY = cardY + cardH - 10 * s;
  const progW = cardW - 44 * s;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(progX, progY, progW, 3 * s);
  const frac = Math.max(0, Math.min(1, snap.elapsed / Math.max(1, snap.duration)));
  ctx.fillStyle = accentColor;
  ctx.fillRect(progX, progY, progW * frac, 3 * s);
}

export class ShowcaseVideoComposer {
  private compositeCanvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private format: VideoFormatChoice | null = null;
  private width = 1280;
  private height = 720;

  public start(sourceCanvas: HTMLCanvasElement): {
    ok: boolean;
    ext?: 'mp4' | 'webm';
    error?: string;
  } {
    const fmt = pickBestVideoFormat();
    if (!fmt) {
      return { ok: false, error: 'MediaRecorder video encoding is not supported in this browser.' };
    }

    const srcW = Math.max(2, sourceCanvas.width || 1280);
    const srcH = Math.max(2, sourceCanvas.height || 720);
    const scale = Math.min(1, 1920 / Math.max(srcW, srcH));
    this.width = Math.max(2, Math.round(srcW * scale) & ~1);
    this.height = Math.max(2, Math.round(srcH * scale) & ~1);

    const canvas = document.createElement('canvas');
    canvas.width = this.width;
    canvas.height = this.height;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      return { ok: false, error: 'Unable to initialize 2D composite canvas.' };
    }

    this.compositeCanvas = canvas;
    this.ctx = ctx;
    this.format = fmt;
    this.chunks = [];

    try {
      this.stream = canvas.captureStream(60);
      this.recorder = new MediaRecorder(this.stream, {
        mimeType: fmt.mimeType,
        videoBitsPerSecond: 16_000_000,
      });
      this.recorder.ondataavailable = (e: BlobEvent) => {
        if (e.data && e.data.size > 0) {
          this.chunks.push(e.data);
        }
      };
      this.recorder.start(250);
      return { ok: true, ext: fmt.ext };
    } catch (err) {
      this.disposeStream();
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to start MediaRecorder.',
      };
    }
  }

  public captureFrame(sourceCanvas: HTMLCanvasElement, snapshot: ShowcaseHudSnapshot): void {
    if (!this.ctx || !this.compositeCanvas) return;
    if (sourceCanvas.width === 0 || sourceCanvas.height === 0) return;

    this.ctx.drawImage(sourceCanvas, 0, 0, this.width, this.height);
    drawBroadcastHud(this.ctx, this.width, this.height, snapshot);
  }

  public stop(saveFile: boolean): Promise<{ saved: boolean; filename?: string }> {
    const rec = this.recorder;
    const fmt = this.format;

    return new Promise((resolve) => {
      if (!rec || rec.state === 'inactive') {
        const result = saveFile ? this.flushDownload(fmt) : { saved: false };
        this.disposeStream();
        resolve(result);
        return;
      }

      rec.onstop = () => {
        const result = saveFile ? this.flushDownload(fmt) : { saved: false };
        this.disposeStream();
        resolve(result);
      };
      rec.onerror = () => {
        this.disposeStream();
        resolve({ saved: false });
      };

      try {
        rec.stop();
      } catch {
        this.disposeStream();
        resolve({ saved: false });
      }
    });
  }

  private flushDownload(fmt: VideoFormatChoice | null): { saved: boolean; filename?: string } {
    if (!fmt || this.chunks.length === 0) {
      this.chunks = [];
      return { saved: false };
    }

    const blob = new Blob(this.chunks, { type: fmt.mimeType });
    this.chunks = [];
    if (blob.size === 0) {
      return { saved: false };
    }

    const now = new Date();
    const stamp =
      `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-` +
      `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    const filename = `ecopulse-3d-showcase-${stamp}.${fmt.ext}`;

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);

    return { saved: true, filename };
  }

  private disposeStream(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    this.recorder = null;
    this.ctx = null;
    this.compositeCanvas = null;
  }
}
