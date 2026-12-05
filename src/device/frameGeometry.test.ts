import { scanSquare, squareCornersToVideo } from './frameGeometry';

it('lo scanner legge il quadrato centrale, lato 80% del lato corto del video', () => {
  expect(scanSquare(1920, 1080)).toEqual({ sx: 528, sy: 108, side: 864 });
});

it('angoli del codice nel quadrato (frazioni) → pixel del video intero', () => {
  const pt = (x: number, y: number) => ({ x, y });
  const c = squareCornersToVideo(
    { topLeft: pt(0, 0), topRight: pt(0.1, 0), bottomLeft: pt(0, 0.1), bottomRight: pt(0.1, 0.1) },
    1920,
    1080,
  );
  expect(c.topLeft.x).toBeCloseTo(528);
  expect(c.topLeft.y).toBeCloseTo(108);
  expect(c.topRight.x).toBeCloseTo(614.4);
  expect(c.bottomLeft.y).toBeCloseTo(194.4);
});
