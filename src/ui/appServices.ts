// Istanze uniche dei servizi esterni, condivise da tutte le schermate.
import type { OptimizeDeps } from '../data/optimizeRoute';
import { getCorrection, getSettings, getStop, listStops, patchStop } from '../data/repos';
import { getCurrentPosition } from '../device/geolocation';
import { createGeocodeQueue } from '../services/geocodeQueue';
import { createMatrixCache } from '../services/matrixCache';
import { createOrsGeocoder } from '../services/ors/orsGeocoder';
import { createOrsRouting } from '../services/ors/orsRouting';
import { optimizeInWorker } from '../services/optimizeClient';
import { createGoogleGeocoder } from '../services/google/googleGeocoder';
import { createGoogleRoutes } from '../services/google/googleRoutes';
import { createSwitchingGeocoder } from '../services/switchingGeocoder';

const apiKey = async () => (await getSettings()).orsApiKey;

/** Indirizzi: Google o OpenStreetMap secondo le Impostazioni. Distanze e percorso restano su OpenRouteService. */
export const geocoder = createSwitchingGeocoder({
  google: createGoogleGeocoder(async () => (await getSettings()).googleApiKey),
  osm: createOrsGeocoder(apiKey),
  provider: async () => (await getSettings()).geocoderProvider,
});
export const routing = createOrsRouting(apiKey);
export const matrixCache = createMatrixCache(routing);
/** Strada che arriva dal lato di ogni fermata: solo se "Lato fermata" è attivo (poche richieste per giro). */
export const googleRoutes = createGoogleRoutes(async () => (await getSettings()).googleApiKey);
export const geocodeQueue = createGeocodeQueue({
  geocoder,
  repos: { getCorrection, getStop, patchStop, listStops },
  isOnline: () => (typeof navigator === 'undefined' ? true : navigator.onLine),
  onOnline: (cb) => typeof window !== 'undefined' && window.addEventListener('online', cb),
});


export const optimizeDeps: OptimizeDeps = {
  getMatrix: (points, profile) => matrixCache.getMatrix(points, profile),
  routeLine: (points, profile, avoidTolls) => routing.routeLine(points, profile, avoidTolls),
  curbRoute: (points, avoidTolls) => googleRoutes.curbRoute(points, avoidTolls),
  getPosition: () => getCurrentPosition(),
  optimize: optimizeInWorker,
  now: () => new Date(),
};
