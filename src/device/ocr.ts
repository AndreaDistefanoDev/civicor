// Lettura del testo stampato sulle etichette, tutta sul telefono: la foto non viene inviata a nessuno.
// Il lettore (Tesseract) si scarica alla prima apertura con i dati della lingua italiana (~1,6 MB), poi resta in cache.
import type { PSM, Worker } from 'tesseract.js';

let worker: Promise<Worker> | undefined;

/** Prepara il lettore in anticipo (all'apertura della schermata), così la prima lettura è più rapida. */
export function prepareOcr(onProgress?: (fraction: number) => void): Promise<Worker> {
  worker ??= import('tesseract.js').then(({ createWorker, OEM }) =>
    createWorker('ita', OEM.LSTM_ONLY, {
      logger: (m) => {
        if (m.status.startsWith('loading') || m.status.startsWith('initializ')) onProgress?.(m.progress);
      },
    }),
  );
  worker.catch(() => (worker = undefined));
  return worker;
}

/** Ritaglia la zona della cornice dal video e la ingrandisce quanto basta per leggere bene il testo piccolo. */
export function captureFrame(
  video: HTMLVideoElement,
  frame: { x: number; y: number; w: number; h: number },
  maxWidth = 1400,
): HTMLCanvasElement | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const sx = vw * frame.x;
  const sy = vh * frame.y;
  const sw = vw * frame.w;
  const sh = vh * frame.h;
  const scale = Math.min(2, maxWidth / sw);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // Bianco e nero con più contrasto: il lettore distingue meglio le lettere su carta lucida o sotto la plastica.
  ctx.filter = 'grayscale(1) contrast(1.6)';
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Zona vicino a un codice, misurata in "codici": left/right lungo il lato alto, top/bottom lungo il lato sinistro. */
export interface CodeRegion { left: number; right: number; top: number; bottom: number }

/**
 * Come ritagliare dalla foto una zona vicino al codice, già raddrizzata: dimensioni della striscia
 * e matrice (a, b, c, d, e, f) che porta un punto della striscia al punto della foto.
 */
export function stripTransform(
  corners: { topLeft: { x: number; y: number }; topRight: { x: number; y: number }; bottomLeft: { x: number; y: number } },
  region: CodeRegion,
  pxPerCode: number,
): { width: number; height: number; matrix: [number, number, number, number, number, number] } {
  const { topLeft: o, topRight: tr, bottomLeft: bl } = corners;
  const ux = tr.x - o.x, uy = tr.y - o.y;
  const vx = bl.x - o.x, vy = bl.y - o.y;
  return {
    width: Math.round((region.right - region.left) * pxPerCode),
    height: Math.round((region.bottom - region.top) * pxPerCode),
    matrix: [
      ux / pxPerCode, uy / pxPerCode, vx / pxPerCode, vy / pxPerCode,
      o.x + ux * region.left + vx * region.top, o.y + uy * region.left + vy * region.top,
    ],
  };
}

/** Ritaglia dal video la zona vicino al codice, raddrizzata e ingrandita: il testo esce dritto anche a etichetta girata. */
export function captureStrip(
  video: HTMLVideoElement,
  corners: Parameters<typeof stripTransform>[0],
  region: CodeRegion,
  pxPerCode = 300,
): HTMLCanvasElement | null {
  const t = stripTransform(corners, region, pxPerCode);
  if (!t.width || !t.height) return null;
  const canvas = document.createElement('canvas');
  canvas.width = t.width;
  canvas.height = t.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, t.width, t.height);
  ctx.setTransform(new DOMMatrix(t.matrix).inverse());
  ctx.filter = 'grayscale(1) contrast(1.6)';
  ctx.drawImage(video, 0, 0);
  return canvas;
}

/** Modo di impaginazione del lettore per ogni tipo di foto. */
const PSM_OF = { page: '3', list: '4' } as const;

/**
 * Legge il testo della foto. "block" (normale): un blocco unico, adatto alla cornice dell'indirizzo.
 * "page": il lettore cerca da solo righe e colonne, meglio per una striscia con indirizzo, numero e codice a barre.
 * "list": un foglio letto riga per riga da sinistra a destra (le tabelle restano intere, non a colonne).
 */
export async function readText(image: HTMLCanvasElement, layout: 'block' | 'page' | 'list' = 'block'): Promise<string> {
  const w = await prepareOcr();
  if (layout === 'block') return (await w.recognize(image)).data.text;
  await w.setParameters({ tessedit_pageseg_mode: PSM_OF[layout] as PSM });
  try {
    return (await w.recognize(image)).data.text;
  } finally {
    await w.setParameters({ tessedit_pageseg_mode: '6' as PSM });
  }
}

/** L'etichetta girata di 90° (pacchi messi di traverso): il lettore legge solo il testo dritto. */
export function rotate(image: HTMLCanvasElement, degrees: 90 | 270): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = image.height;
  out.height = image.width;
  const ctx = out.getContext('2d');
  if (!ctx) return image;
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate((degrees * Math.PI) / 180);
  ctx.drawImage(image, -image.width / 2, -image.height / 2);
  return out;
}

/** Lato lungo massimo della foto di un foglio: abbastanza per il testo di una distinta, senza rallentare il telefono. */
const PAGE_MAX_SIDE = 2200;

/**
 * Legge una foto intera (distinta o elenco di indirizzi) scattata o scelta dalla galleria.
 * Resta tutto sul telefono; il lettore cerca da solo righe e colonne.
 */
export async function readPhotoText(photo: Blob): Promise<string> {
  const bitmap = await createImageBitmap(photo); // raddrizza da sé le foto girate (orientamento EXIF)
  const scale = Math.min(1, PAGE_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Foto non leggibile');
  ctx.filter = 'grayscale(1) contrast(1.4)';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return readText(canvas, 'list');
}
