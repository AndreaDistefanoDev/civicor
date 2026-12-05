// Strada del giro calcolata da Google arrivando a ogni fermata dal suo lato (Routes API, "sideOfRoad").
// Serve solo dopo l'ottimizzazione: l'ordine lo sceglie l'app, Google traccia la strada (poche richieste per giro).
import { decodePolyline } from '../../domain/routing/polyline';
import type { LatLng } from '../../domain/types';
import { OrsError, type OrsErrorReason } from '../ors/orsClient';

const URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const FIELDS = 'routes.polyline.encodedPolyline,routes.legs.duration,routes.legs.distanceMeters,routes.legs.polyline.encodedPolyline';
/** Partenza + 25 tappe intermedie + arrivo: il massimo di una richiesta. */
const MAX_POINTS = 27;

const MESSAGES: Record<OrsErrorReason, string> = {
  missing_key: 'Per arrivare dal lato della fermata serve la chiave Google nelle Impostazioni.',
  bad_key: 'Google non calcola il percorso con questa chiave: attiva "Routes API" e la fatturazione nel progetto Google Cloud.',
  quota: 'Limite di Google raggiunto. Riprova più tardi.',
  network: 'Nessuna connessione.',
  server: 'Google non risponde.',
};
const fail = (reason: OrsErrorReason) => new OrsError(reason, MESSAGES[reason]);

/** Tratto tra due punti consecutivi del giro. */
export interface RouteLeg {
  durationSec: number;
  distanceM: number;
  /** Strada percorsa, [lng, lat]; l'ultimo punto è dove ci si ferma. */
  path: [number, number][];
}
export interface CurbRoute {
  polyline: [number, number][];
  legs: RouteLeg[];
}

interface GoogleRoute {
  polyline?: { encodedPolyline?: string };
  legs?: Array<{ duration?: string; distanceMeters?: number; polyline?: { encodedPolyline?: string } }>;
}

/** La partenza (posizione del furgone) non ha un lato; le fermate sì. */
const waypoint = (p: LatLng, curb: boolean) => ({
  location: { latLng: { latitude: p.lat, longitude: p.lng } },
  ...(curb ? { sideOfRoad: true, vehicleStopover: true } : {}),
});

export function createGoogleRoutes(key: () => Promise<string | undefined>) {
  async function request(points: LatLng[], firstIsStart: boolean, avoidTolls: boolean, apiKey: string): Promise<CurbRoute> {
    const body = {
      origin: waypoint(points[0], !firstIsStart),
      destination: waypoint(points[points.length - 1], true),
      intermediates: points.slice(1, -1).map((p) => waypoint(p, true)),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_UNAWARE',
      polylineQuality: 'HIGH_QUALITY',
      routeModifiers: { avoidTolls },
      languageCode: 'it',
      units: 'METRIC',
    };
    let res: Response;
    try {
      res = await fetch(URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': FIELDS },
        body: JSON.stringify(body),
      });
    } catch {
      throw fail('network');
    }
    if (res.status === 400 || res.status === 401 || res.status === 403) throw fail('bad_key');
    if (res.status === 429) throw fail('quota');
    if (!res.ok) throw fail('server');
    const route = ((await res.json()) as { routes?: GoogleRoute[] }).routes?.[0];
    if (!route?.legs || route.legs.length !== points.length - 1) throw fail('server');
    return {
      polyline: decodePolyline(route.polyline?.encodedPolyline ?? ''),
      legs: route.legs.map((l) => ({
        durationSec: Number.parseFloat(l.duration ?? '0'),
        distanceM: l.distanceMeters ?? 0,
        path: decodePolyline(l.polyline?.encodedPolyline ?? ''),
      })),
    };
  }

  return {
    /** Strada che passa per i punti nell'ordine dato (il primo è la partenza), arrivando dal lato di ogni fermata. */
    async curbRoute(points: LatLng[], avoidTolls: boolean): Promise<CurbRoute> {
      const apiKey = await key();
      if (!apiKey) throw fail('missing_key');
      const out: CurbRoute = { polyline: [], legs: [] };
      // Pezzi da 27 punti che si toccano: l'ultimo punto di un pezzo è il primo del successivo.
      for (let from = 0; from < points.length - 1; from += MAX_POINTS - 1) {
        const part = await request(points.slice(from, from + MAX_POINTS), from === 0, avoidTolls, apiKey);
        out.polyline.push(...(out.polyline.length ? part.polyline.slice(1) : part.polyline));
        out.legs.push(...part.legs);
      }
      return out;
    },
  };
}
