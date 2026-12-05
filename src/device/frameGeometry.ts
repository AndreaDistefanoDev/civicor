// Dove legge lo scanner: il quadrato centrale del video. Condiviso tra la lettura dei codici e il ritaglio per il telefono.
import type { Corners, Point } from './zxing';

/** Il quadrato centrale del video letto dallo scanner: lato 80% del lato corto. */
export function scanSquare(vw: number, vh: number): { sx: number; sy: number; side: number } {
  const side = Math.min(vw, vh) * 0.8;
  return { sx: (vw - side) / 2, sy: (vh - side) / 2, side };
}

/** Angoli in frazioni del quadrato dello scanner → pixel del video intero. */
export function squareCornersToVideo(c: Corners, vw: number, vh: number): Corners {
  const { sx, sy, side } = scanSquare(vw, vh);
  const f = (q: Point) => ({ x: sx + q.x * side, y: sy + q.y * side });
  return { topLeft: f(c.topLeft), topRight: f(c.topRight), bottomLeft: f(c.bottomLeft), bottomRight: f(c.bottomRight) };
}
