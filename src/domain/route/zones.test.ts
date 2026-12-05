import { applyLasso, pointInPolygon, zoneHulls, type ZoneAssignment } from './zones';

// Quadrato intorno a (0,0)-(1,1) in gradi: abbastanza per i test.
const square = (x0: number, y0: number, x1: number, y1: number) => [
  { lat: y0, lng: x0 }, { lat: y0, lng: x1 }, { lat: y1, lng: x1 }, { lat: y1, lng: x0 },
];
const stops = [
  { id: 'a', location: { lat: 0.5, lng: 0.5 } },
  { id: 'b', location: { lat: 0.6, lng: 0.4 } },
  { id: 'c', location: { lat: 5.5, lng: 5.5 } },
  { id: 'd', location: { lat: 9.5, lng: 9.5 } },
  { id: 'x' }, // senza posizione: mai in una zona
];

it('riconosce un punto dentro e fuori da un poligono', () => {
  expect(pointInPolygon({ lat: 0.5, lng: 0.5 }, square(0, 0, 1, 1))).toBe(true);
  expect(pointInPolygon({ lat: 1.5, lng: 0.5 }, square(0, 0, 1, 1))).toBe(false);
});

it('"Nuova zona": le fermate cerchiate diventano la zona successiva', () => {
  let z: ZoneAssignment = {};
  z = applyLasso(z, stops, square(0, 0, 1, 1), 'new');
  expect(z).toEqual({ a: 1, b: 1 });
  z = applyLasso(z, stops, square(5, 5, 6, 6), 'new');
  expect(z).toEqual({ a: 1, b: 1, c: 2 });
});

it('una fermata cerchiata di nuovo passa alla zona nuova', () => {
  let z = applyLasso({}, stops, square(0, 0, 1, 1), 'new');
  z = applyLasso(z, stops, square(0.45, 0.45, 0.55, 0.55), 'new');
  expect(z).toEqual({ a: 2, b: 1 });
});

it('"Allarga": aggiunge alla zona più recente', () => {
  let z = applyLasso({}, stops, square(0, 0, 1, 1), 'new');
  z = applyLasso(z, stops, square(5, 5, 6, 6), 'expand');
  expect(z).toEqual({ a: 1, b: 1, c: 1 });
  // Senza zone, "Allarga" crea la prima.
  expect(applyLasso({}, stops, square(9, 9, 10, 10), 'expand')).toEqual({ d: 1 });
});

it('"Togli": le fermate cerchiate escono dalla zona e i numeri restano consecutivi', () => {
  let z = applyLasso({}, stops, square(0, 0, 1, 1), 'new');
  z = applyLasso(z, stops, square(5, 5, 6, 6), 'new');
  z = applyLasso(z, stops, square(9, 9, 10, 10), 'new');
  z = applyLasso(z, stops, square(0, 0, 1, 1), 'erase');
  expect(z).toEqual({ c: 1, d: 2 });
});

it('un cerchio senza fermate non crea una zona vuota', () => {
  const z = applyLasso({ a: 1 }, stops, square(20, 20, 21, 21), 'new');
  expect(z).toEqual({ a: 1 });
});

it('il contorno di ogni zona racchiude le sue fermate, in ordine di zona', () => {
  const hulls = zoneHulls(stops, { c: 2, a: 1, b: 1 });
  expect(hulls.map((h) => h.n)).toEqual([1, 2]);
  expect(hulls[0].points.length).toBeGreaterThanOrEqual(3);
  for (const s of [stops[0], stops[1]]) expect(pointInPolygon(s.location!, hulls[0].points)).toBe(true);
  // Una fermata sola: un piccolo contorno intorno a lei.
  expect(pointInPolygon(stops[2].location!, hulls[1].points)).toBe(true);
});
