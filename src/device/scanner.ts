import type { CodeHit, Corners, Point } from './zxing';

export interface ScannerOptions {
  readFrame: () => ImageData | null;
  decode: (img: ImageData) => Promise<CodeHit | null>;
  /** corners: angoli del codice, in frazioni del fotogramma letto (0–1). */
  onPayload: (text: string, corners?: Corners) => void;
  fps?: number;
  /** Lo stesso testo non viene riemesso finché resta inquadrato o entro questo tempo. */
  repeatWindowMs?: number;
}

/** Legge fotogrammi a ritmo fisso e segnala ogni codice nuovo una sola volta. */
export function createScanner(opts: ScannerOptions): { start(): void; stop(): void } {
  const interval = 1000 / (opts.fps ?? 8);
  const repeatWindow = opts.repeatWindowMs ?? 2500;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let lastText: string | undefined;
  let lastSeen = 0;

  async function tick() {
    if (!running) return;
    const frame = opts.readFrame();
    if (frame) {
      const hit = await opts.decode(frame).catch(() => null);
      if (!running) return;
      const now = Date.now();
      const text = hit?.text;
      if (text) {
        const c = hit.corners;
        const f = (q: Point) => ({ x: q.x / frame.width, y: q.y / frame.height });
        const corners = c && { topLeft: f(c.topLeft), topRight: f(c.topRight), bottomLeft: f(c.bottomLeft), bottomRight: f(c.bottomRight) };
        if (text !== lastText || now - lastSeen > repeatWindow) opts.onPayload(text, corners);
        lastText = text;
        lastSeen = now;
      }
    }
    if (running) timer = setTimeout(tick, interval);
  }

  return {
    start() {
      if (running) return;
      running = true;
      timer = setTimeout(tick, 0);
    },
    stop() {
      running = false;
      clearTimeout(timer);
    },
  };
}

let worker: Worker | undefined;
let nextId = 0;
const pending = new Map<number, (hit: CodeHit | null) => void>();

/** Decodifica un fotogramma nel worker dedicato (WebAssembly fuori dal thread dell'interfaccia). */
export function decodeInWorker(img: ImageData): Promise<CodeHit | null> {
  if (typeof Worker === 'undefined') {
    return import('./zxing').then((m) => m.decodeLabelCodes(img));
  }
  if (!worker) {
    worker = new Worker(new URL('./scanWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; hit: CodeHit | null }>) => {
      pending.get(e.data.id)?.(e.data.hit);
      pending.delete(e.data.id);
    };
  }
  const id = ++nextId;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    worker!.postMessage({ id, img }, [img.data.buffer]);
  });
}
