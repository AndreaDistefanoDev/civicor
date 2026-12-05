import { decodePolyline } from './polyline';

it('decodifica la linea compressa di Google in coppie [lng, lat]', () => {
  // Esempio della documentazione Google sull'algoritmo delle polilinee.
  expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
    [-120.2, 38.5],
    [-120.95, 40.7],
    [-126.453, 43.252],
  ]);
});

it('linea vuota → nessun punto', () => {
  expect(decodePolyline('')).toEqual([]);
});
