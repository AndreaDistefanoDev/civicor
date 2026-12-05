import { createGoogleRoutes } from './googleRoutes';

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const LINE = '_p~iF~ps|U_ulLnnqC_mqNvxq`@'; // esempio della documentazione Google
const json = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));
/** Risposta con la stessa forma di quella di Google: una tappa per ogni coppia di punti. */
const answer = (legs: number) => json(200, {
  routes: [{ polyline: { encodedPolyline: LINE }, legs: Array.from({ length: legs }, (_, i) => ({ duration: `${60 + i}s`, distanceMeters: 500, polyline: { encodedPolyline: LINE } })) }],
});
const pts = (n: number) => Array.from({ length: n }, (_, i) => ({ lat: 36.9 + i / 1000, lng: 14.7 }));
const routes = () => createGoogleRoutes(async () => 'gk');

it('chiede la strada arrivando a ogni fermata dal suo lato (non alla partenza)', async () => {
  fetchMock.mockReturnValue(answer(2));
  await routes().curbRoute(pts(3), true);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe('https://routes.googleapis.com/directions/v2:computeRoutes');
  expect(init.headers['X-Goog-Api-Key']).toBe('gk');
  expect(init.headers['X-Goog-FieldMask']).toContain('routes.legs.polyline.encodedPolyline');
  const body = JSON.parse(init.body);
  expect(body.origin).toEqual({ location: { latLng: { latitude: 36.9, longitude: 14.7 } } });
  expect(body.intermediates).toHaveLength(1);
  expect(body.intermediates[0]).toMatchObject({ sideOfRoad: true, vehicleStopover: true });
  expect(body.destination).toMatchObject({ sideOfRoad: true, vehicleStopover: true });
  expect(body).toMatchObject({ travelMode: 'DRIVE', routingPreference: 'TRAFFIC_UNAWARE', routeModifiers: { avoidTolls: true } });
});

it('restituisce linea e tappe con durata, distanza e tratto', async () => {
  fetchMock.mockReturnValue(answer(2));
  const r = await routes().curbRoute(pts(3), false);
  expect(r.legs).toHaveLength(2);
  expect(r.legs[1]).toMatchObject({ durationSec: 61, distanceM: 500 });
  expect(r.legs[0].path[0]).toEqual([-120.2, 38.5]);
  expect(r.polyline).toHaveLength(3);
});

it('oltre 27 punti divide il giro in più richieste che si toccano', async () => {
  fetchMock.mockImplementation((_url, init) => answer(JSON.parse(init.body).intermediates.length + 1));
  const r = await routes().curbRoute(pts(30), false);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const second = JSON.parse(fetchMock.mock.calls[1][1].body);
  expect(second.origin.location.latLng.latitude).toBeCloseTo(36.926); // il punto 26 chiude la prima e apre la seconda
  expect(second.origin.sideOfRoad).toBe(true);
  expect(r.legs).toHaveLength(29);
});

it('senza chiave Google: errore chiaro, nessuna chiamata', async () => {
  await expect(createGoogleRoutes(async () => undefined).curbRoute(pts(3), false)).rejects.toMatchObject({ reason: 'missing_key' });
  expect(fetchMock).not.toHaveBeenCalled();
});

it('Google rifiuta (API non attiva o senza fatturazione): spiega cosa attivare', async () => {
  fetchMock.mockReturnValue(json(403, { error: { status: 'PERMISSION_DENIED' } }));
  await expect(routes().curbRoute(pts(3), false)).rejects.toMatchObject({
    reason: 'bad_key',
    message: expect.stringContaining('Routes API'),
  });
});
