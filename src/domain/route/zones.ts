// Zone disegnate sulla mappa: il corriere cerchia le aree nell'ordine in cui vuole farle.
import type { LatLng } from '../types';

/** Zona di ogni fermata (1 = la prima da fare). Le fermate fuori zona non compaiono. */
export type ZoneAssignment = Record<string, number>;
/** Nuova zona, Allarga (aggiunge alla zona più recente), Togli (fa uscire dalla zona). */
export type LassoTool = 'new' | 'expand' | 'erase';

interface Located {
  id: string;
  location?: LatLng;
}

/** Ray casting: vale per aree piccole come un quartiere, dove lat/lng si possono trattare come piane. */
export function pointInPolygon(p: LatLng, polygon: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.lat > p.lat !== b.lat > p.lat && p.lng < ((b.lng - a.lng) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lng) {
      inside = !inside;
    }
  }
  return inside;
}

/** Numeri di zona consecutivi (1, 2, 3…) nello stesso ordine, senza buchi lasciati da "Togli". */
function renumber(zones: ZoneAssignment): ZoneAssignment {
  const used = [...new Set(Object.values(zones))].sort((a, b) => a - b);
  const map = new Map(used.map((n, i) => [n, i + 1]));
  return Object.fromEntries(Object.entries(zones).map(([id, n]) => [id, map.get(n)!]));
}

export function zoneCount(zones: ZoneAssignment): number {
  return Object.values(zones).reduce((m, n) => Math.max(m, n), 0);
}

/** Applica un cerchio disegnato col dito alle fermate che racchiude. */
export function applyLasso(zones: ZoneAssignment, stops: Located[], lasso: LatLng[], tool: LassoTool): ZoneAssignment {
  const inside = stops.filter((s) => s.location && pointInPolygon(s.location, lasso)).map((s) => s.id);
  if (inside.length === 0 || lasso.length < 3) return zones;
  const next = { ...zones };
  if (tool === 'erase') {
    inside.forEach((id) => delete next[id]);
  } else {
    const last = zoneCount(zones);
    const n = tool === 'expand' && last > 0 ? last : last + 1;
    inside.forEach((id) => (next[id] = n));
  }
  return renumber(next);
}

/** Inviluppo convesso (monotone chain) in coordinate piane. */
function convexHull(points: LatLng[]): LatLng[] {
  const pts = [...points].sort((a, b) => a.lng - b.lng || a.lat - b.lat);
  const cross = (o: LatLng, a: LatLng, b: LatLng) => (a.lng - o.lng) * (b.lat - o.lat) - (a.lat - o.lat) * (b.lng - o.lng);
  const lower: LatLng[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: LatLng[] = [];
  for (const p of [...pts].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Margine intorno alle fermate (~60 m): il contorno non passa sopra i segnaposti. */
const PAD = 0.0006;

/** Contorno da disegnare per ogni zona: racchiude le sue fermate con un po' di margine. */
export function zoneHulls(stops: Located[], zones: ZoneAssignment): Array<{ n: number; points: LatLng[] }> {
  const byZone = new Map<number, LatLng[]>();
  for (const s of stops) {
    const n = zones[s.id];
    if (!n || !s.location) continue;
    // Ogni fermata conta come un piccolo ottagono: così anche una o due fermate hanno un'area.
    const ring = Array.from({ length: 8 }, (_, k) => ({
      lat: s.location!.lat + PAD * Math.sin((k * Math.PI) / 4),
      lng: s.location!.lng + PAD * 1.25 * Math.cos((k * Math.PI) / 4),
    }));
    byZone.set(n, [...(byZone.get(n) ?? []), ...ring]);
  }
  return [...byZone.entries()].sort(([a], [b]) => a - b).map(([n, pts]) => ({ n, points: convexHull(pts) }));
}
