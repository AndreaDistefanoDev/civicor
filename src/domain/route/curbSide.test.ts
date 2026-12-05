import { arrivalSide } from './curbSide';

// Strada dritta verso nord lungo lng 14.73: ~100 m, poi la fermata.
const north: [number, number][] = [
  [14.73, 36.92],
  [14.73, 36.9205],
  [14.73, 36.9209],
];

it('arrivando verso nord, una fermata a est è a destra', () => {
  expect(arrivalSide(north, { lat: 36.9209, lng: 14.7302 })).toBe('right');
});

it('arrivando verso nord, una fermata a ovest è a sinistra', () => {
  expect(arrivalSide(north, { lat: 36.9209, lng: 14.7298 })).toBe('left');
});

it('arrivando verso sud il lato si inverte', () => {
  expect(arrivalSide([...north].reverse(), { lat: 36.92, lng: 14.7302 })).toBe('left');
});

it('fermata sulla linea della strada (meno di 3 m): lato non deciso', () => {
  expect(arrivalSide(north, { lat: 36.92091, lng: 14.73 })).toBeUndefined();
});

it('tratto troppo corto per capire la direzione: lato non deciso', () => {
  expect(arrivalSide([[14.73, 36.92]], { lat: 36.92, lng: 14.7302 })).toBeUndefined();
});

it('ultimi metri con una curva: conta la direzione degli ultimi metri prima della fermata', () => {
  // Arriva da ovest verso est, poi gira a nord negli ultimi 30 m.
  const path: [number, number][] = [
    [14.72, 36.92],
    [14.73, 36.92],
    [14.73, 36.92027],
  ];
  expect(arrivalSide(path, { lat: 36.92027, lng: 14.7302 })).toBe('right');
});
