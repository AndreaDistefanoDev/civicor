// Lato della strada su cui si trova la fermata, per chi arriva lungo il tratto calcolato.
import type { LatLng } from '../types';

export type CurbSide = 'left' | 'right';

/** Metri di strada da guardare all'indietro per capire la direzione d'arrivo. */
const HEADING_METERS = 8;
/** Sotto questa distanza dalla linea della strada il lato non si può dire. */
const ON_ROAD_METERS = 3;

/** Coordinate piane in metri attorno a un punto (vanno bene per poche decine di metri). */
function meters(origin: [number, number], p: [number, number]): [number, number] {
  const k = Math.cos((origin[1] * Math.PI) / 180);
  return [(p[0] - origin[0]) * 111_320 * k, (p[1] - origin[1]) * 110_540];
}

/**
 * Da che lato è la fermata per chi arriva lungo il tratto `path` ([lng, lat], l'ultimo punto è dove ci si ferma).
 * Undefined quando la direzione non si capisce o la fermata è sulla strada stessa.
 */
export function arrivalSide(path: [number, number][], stop: LatLng): CurbSide | undefined {
  if (path.length < 2) return undefined;
  const end = path[path.length - 1];
  let from: [number, number] | undefined;
  for (let i = path.length - 2; i >= 0; i--) {
    const [x, y] = meters(end, path[i]);
    if (Math.hypot(x, y) >= HEADING_METERS) {
      from = path[i];
      break;
    }
  }
  if (!from) return undefined;
  const [fx, fy] = meters(end, from);
  const heading: [number, number] = [-fx, -fy]; // da "from" verso la fine
  const [sx, sy] = meters(end, [stop.lng, stop.lat]);
  const offset = (heading[0] * sy - heading[1] * sx) / Math.hypot(...heading); // distanza con segno dalla strada
  if (Math.abs(offset) < ON_ROAD_METERS) return undefined;
  return offset > 0 ? 'left' : 'right';
}
