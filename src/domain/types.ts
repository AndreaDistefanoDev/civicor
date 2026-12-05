// Modelli condivisi di Civicor. TypeScript puro: niente dipendenze dal browser.

export type LatLng = { lat: number; lng: number };

export type Address = { street: string; city: string; postcode?: string; province?: string };

export type GeoStatus = 'pending' | 'ok' | 'uncertain' | 'failed';
export type StopOrder = 'first' | 'auto' | 'last';
export type StopKind = 'delivery' | 'pickup';
export type StopOutcome = 'pending' | 'done' | 'failed';
/** Perché una consegna non è riuscita (GLS: due tentativi, poi giacenza). */
export type FailReason = 'not_home' | 'refused' | 'wrong_address' | 'no_access' | 'parcel_shop' | 'other';
export type PackageSize = 'small' | 'medium' | 'large' | 'box' | 'bag' | 'letter';
export type VehiclePosition = 'front' | 'middle' | 'back' | 'left' | 'right' | 'floor' | 'shelf';
/** Orari nel formato 'HH:mm'. */
export type TimeWindow = { start: string; end: string };

export interface Stop {
  id: string;
  routeId: string;
  address: Address;
  recipient?: string;
  notes?: string;
  senderNotes?: string;
  trackingNumbers: string[];
  packages: number;
  order: StopOrder;
  kind: StopKind;
  timeWindows: TimeWindow[];
  serviceMinutes: number;
  stopTypeId: string;
  findPackage?: { size?: PackageSize; positions: VehiclePosition[] };
  location?: LatLng;
  geoStatus: GeoStatus;
  geoReason?: string;
  originalIndex: number;
  sequence?: number;
  displayId: number;
  eta?: string;
  outcome: StopOutcome;
  outcomeAt?: number;
  failReason?: FailReason;
  /** Tentativo di consegna fallito: 1° o 2°. */
  attempt?: 1 | 2;
  /** Zona disegnata sulla mappa con "Perfeziona" (1 = da fare per prima). */
  zone?: number;
  /** Lato della strada su cui resta la fermata arrivando (calcolato con la strada di Google). */
  side?: 'left' | 'right';
  /** Tentativi già falliti in un percorso precedente, se la fermata è stata riportata da lì. */
  previousAttempts?: number;
  /** Telefono del destinatario, solo cifre (es. 3331234567). */
  phone?: string;
  createdAt: number;
}

export type StartSetting = { mode: 'current' } | { mode: 'address'; address: Address; location?: LatLng };
export type EndSetting =
  | { mode: 'return' }
  | { mode: 'address'; address: Address; location?: LatLng }
  | { mode: 'none' };

export interface RouteSettings {
  start: StartSetting;
  startTime: 'now' | string;
  end: EndSetting;
  endTime?: string;
  break?: { earliest: string; latest: string; minutes: number };
}

export type RouteStatus = 'planning' | 'optimized' | 'confirmed' | 'in_progress' | 'completed';

export interface Route {
  id: string;
  name: string;
  /** 'YYYY-MM-DD' */
  date: string;
  createdAt: number;
  status: RouteStatus;
  settings: RouteSettings;
  startLocation?: LatLng;
  polyline?: [number, number][];
  totals?: { km: number; minutes: number; endTime: string };
}

export interface StopType {
  id: string;
  name: string;
  color: string;
  position: number;
  builtIn: boolean;
}

export type NavApp = 'waze' | 'google' | 'apple';

export interface AppSettings {
  navApp: NavApp;
  defaultServiceMinutes: number;
  vehicle: 'car' | 'van' | 'bike' | 'scooter';
  avoidTolls: boolean;
  idMode: 'classic' | 'after_optimization';
  theme: 'dark' | 'light' | 'auto';
  orsApiKey?: string;
  /** Motore per trovare gli indirizzi: Google (più preciso sui civici) o OpenStreetMap (gratis, senza carta). */
  geocoderProvider: 'google' | 'osm';
  googleApiKey?: string;
  retentionMonths: number | null;
  /** Mappa di sfondo: Google (serve la chiave Google) o OpenStreetMap. */
  mapProvider: 'google' | 'osm';
  /** Mappa piatta o inclinata con gli edifici in rilievo. */
  mapMode: '2d' | '3d';
  /** Vista satellite (solo con la mappa Google). */
  mapSatellite: boolean;
  /** Tiene lo schermo acceso mentre il giro è aperto. */
  keepAwake: boolean;
  /** Arrivare a ogni fermata dal suo lato della strada (strada calcolata da Google dopo l'ottimizzazione). */
  curbside?: boolean;
  /** Spiegazione delle zone sulla mappa già vista. */
  zonesTutorialSeen?: boolean;
  /** Ultima copia di sicurezza esportata (ms). */
  lastBackupAt?: number;
  defaultRouteSettings?: RouteSettings;
}

export interface GlsLabel {
  trackingNumber: string;
  recipient: string;
  street: string;
  city: string;
  notes?: string;
  postcode: string;
  province: string;
}
