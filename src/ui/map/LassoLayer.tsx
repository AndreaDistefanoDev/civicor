import { useRef, useState, type PointerEvent } from 'react';
import type { LatLng } from '../../domain/types';

/** Sotto questa distanza (px) un nuovo punto del tratto non aggiunge nulla. */
const MIN_STEP = 4;

/**
 * Velo sopra la mappa per cerchiare una zona col dito. Mentre è attivo la mappa non si sposta:
 * il tratto viene disegnato e, alzando il dito, convertito in coordinate.
 */
export function LassoLayer(props: { toLatLng: (x: number, y: number) => LatLng | undefined; onDraw: (polygon: LatLng[]) => void }) {
  const [path, setPath] = useState<Array<[number, number]>>([]);
  const drawing = useRef(false);
  const points = useRef<Array<[number, number]>>([]);

  const local = (e: PointerEvent<HTMLDivElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    drawing.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    points.current = [local(e)];
    setPath(points.current);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!drawing.current) return;
    const p = local(e);
    const last = points.current[points.current.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < MIN_STEP) return;
    points.current = [...points.current, p];
    setPath(points.current);
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const pts = points.current;
    points.current = [];
    setPath([]);
    if (pts.length < 3) return;
    const polygon = pts.map(([x, y]) => props.toLatLng(x, y)).filter((p): p is LatLng => !!p);
    if (polygon.length >= 3) props.onDraw(polygon);
  };

  return (
    <div
      className="lasso-layer"
      role="application"
      aria-label="Disegna una zona sulla mappa"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {path.length > 1 && (
        <svg className="lasso-path" aria-hidden="true">
          <polyline points={path.map((p) => p.join(',')).join(' ')} />
        </svg>
      )}
    </div>
  );
}
