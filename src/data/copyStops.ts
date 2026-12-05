import type { Route, Stop } from '../domain/types';
import { db } from './db';
import { listRoutes, listStops, newId } from './repos';

/** Percorsi da cui si possono copiare fermate: con almeno una fermata, escluso quello di arrivo, i più recenti prima. */
export async function listSourceRoutes(targetRouteId: string): Promise<Route[]> {
  const routes = (await listRoutes()).filter((r) => r.id !== targetRouteId);
  const counts = await Promise.all(routes.map((r) => db.stops.where('routeId').equals(r.id).count()));
  return routes.filter((_, i) => counts[i] > 0);
}

/**
 * Copia le fermate scelte in fondo al percorso di arrivo: da fare, senza esito né posto nell'ordine.
 * Salta i pacchi che sono già nel percorso (stesso numero di spedizione), per esempio se li ha già scansionati.
 */
export async function copyStopsToRoute(stopIds: string[], targetRouteId: string): Promise<{ copied: number; alreadyThere: number }> {
  const sources = (await db.stops.bulkGet(stopIds)).filter((s): s is Stop => !!s);
  const target = await listStops(targetRouteId);
  const known = new Set(target.flatMap((s) => s.trackingNumbers));
  let index = target.reduce((m, s) => Math.max(m, s.originalIndex + 1), 0);
  const copies: Stop[] = [];
  let alreadyThere = 0;
  for (const s of sources) {
    if (s.trackingNumbers.some((t) => known.has(t))) {
      alreadyThere++;
      continue;
    }
    s.trackingNumbers.forEach((t) => known.add(t));
    const { outcomeAt: _o, failReason: _f, attempt, sequence: _s, eta: _e, ...rest } = structuredClone(s);
    copies.push({
      ...rest,
      id: newId(),
      routeId: targetRouteId,
      originalIndex: index,
      displayId: index + 1,
      outcome: 'pending',
      previousAttempts: s.outcome === 'failed' ? Math.max(s.previousAttempts ?? 0, attempt ?? 1) : s.previousAttempts,
      createdAt: Date.now(),
    });
    index++;
  }
  await db.stops.bulkPut(copies);
  return { copied: copies.length, alreadyThere };
}
