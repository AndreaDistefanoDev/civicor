// Fermate di un percorso passato, divise per esito: servono per riportarle in un percorso nuovo.
import type { Stop } from '../types';

export interface PastStopGroups {
  /** Non riuscite: di solito vanno riconsegnate. */
  failed: Stop[];
  /** Saltate: rimaste da fare a fine giro. */
  skipped: Stop[];
  done: Stop[];
}

const tripOrder = (a: Stop, b: Stop) => (a.sequence ?? Infinity) - (b.sequence ?? Infinity) || a.originalIndex - b.originalIndex;

export function groupPastStops(stops: Stop[]): PastStopGroups {
  const sorted = [...stops].sort(tripOrder);
  return {
    failed: sorted.filter((s) => s.outcome === 'failed'),
    skipped: sorted.filter((s) => s.outcome === 'pending'),
    done: sorted.filter((s) => s.outcome === 'done'),
  };
}

/**
 * Fermata da riproporre già scelta: non riuscita al primo tentativo. Al secondo GLS mette il pacco in giacenza,
 * e un pacco lasciato al punto di ritiro non torna sul furgone.
 */
export function isRedeliverable(stop: Stop): boolean {
  return stop.outcome === 'failed' && stop.attempt !== 2 && stop.failReason !== 'parcel_shop';
}
