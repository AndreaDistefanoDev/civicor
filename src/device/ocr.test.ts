import { stripTransform } from './ocr';

const pt = (x: number, y: number) => ({ x, y });
/** Dove finisce, nella foto, un punto della striscia ritagliata. */
const toSource = (m: number[], x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

it('striscia accanto al quadratino dritto: misure in "quadratini", ingrandita a 300 px per quadratino', () => {
  // Quadratino di 100 px con l'angolo in alto a sinistra in (500, 100).
  const corners = { topLeft: pt(500, 100), topRight: pt(600, 100), bottomLeft: pt(500, 200), bottomRight: pt(600, 200) };
  const t = stripTransform(corners, { left: -3, right: 0.3, top: 0.3, bottom: 1.8 }, 300);
  expect(t.width).toBe(990);
  expect(t.height).toBe(450);
  // L'angolo in alto a sinistra della striscia: 3 quadratini a sinistra, 0,3 più in basso.
  expect(toSource(t.matrix, 0, 0)).toEqual([200, 130]);
  expect(toSource(t.matrix, 990, 450)).toEqual([530, 280]);
});

it('etichetta girata di 90°: la striscia segue il quadratino e esce dritta', () => {
  // Quadratino girato in senso orario: il suo "alto" guarda a destra.
  const corners = { topLeft: pt(600, 100), topRight: pt(600, 200), bottomLeft: pt(500, 100), bottomRight: pt(500, 200) };
  const t = stripTransform(corners, { left: -3, right: 0.3, top: 0.3, bottom: 1.8 }, 300);
  const [x, y] = toSource(t.matrix, 0, 0);
  expect(x).toBeCloseTo(570);
  expect(y).toBeCloseTo(-200);
});
