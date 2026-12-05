import { createScanner } from './scanner';

const frame = {} as ImageData;

function run(sequence: Array<string | null>, onPayload: (t: string) => void) {
  let i = 0;
  const scanner = createScanner({
    readFrame: () => frame,
    decode: async () => {
      const text = sequence[Math.min(i++, sequence.length - 1)];
      return text ? { text } : null;
    },
    onPayload,
    fps: 10,
    repeatWindowMs: 2500,
  });
  return scanner;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('stessa etichetta per 20 fotogrammi → un solo onPayload', async () => {
  const onPayload = vi.fn();
  const s = run(Array(20).fill('A'), onPayload);
  s.start();
  await vi.advanceTimersByTimeAsync(2000);
  s.stop();
  expect(onPayload).toHaveBeenCalledTimes(1);
});

it('etichetta diversa subito dopo → secondo onPayload', async () => {
  const onPayload = vi.fn();
  const s = run(['A', 'A', 'B', 'B'], onPayload);
  s.start();
  await vi.advanceTimersByTimeAsync(1000);
  s.stop();
  expect(onPayload.mock.calls.map((c) => c[0])).toEqual(['A', 'B']);
});

it('stessa etichetta ripresa dopo 3 s fuori inquadratura → nuovo onPayload', async () => {
  const onPayload = vi.fn();
  const s = run(['A', ...Array(30).fill(null), 'A', 'A'], onPayload);
  s.start();
  await vi.advanceTimersByTimeAsync(4000);
  s.stop();
  expect(onPayload).toHaveBeenCalledTimes(2);
});

it('dopo stop non legge più', async () => {
  const onPayload = vi.fn();
  const s = run(['A'], onPayload);
  s.start();
  s.stop();
  await vi.advanceTimersByTimeAsync(1000);
  expect(onPayload).not.toHaveBeenCalled();
});

it('passa anche gli angoli del codice, in frazioni del fotogramma', async () => {
  const onPayload = vi.fn();
  const pt = (x: number, y: number) => ({ x, y });
  const s = createScanner({
    readFrame: () => ({ width: 800, height: 400 }) as ImageData,
    decode: async () => ({
      text: 'A',
      corners: { topLeft: pt(200, 100), topRight: pt(280, 100), bottomLeft: pt(200, 140), bottomRight: pt(280, 140) },
    }),
    onPayload,
  });
  s.start();
  await vi.advanceTimersByTimeAsync(10);
  s.stop();
  expect(onPayload).toHaveBeenCalledWith('A', {
    topLeft: pt(0.25, 0.25), topRight: pt(0.35, 0.25), bottomLeft: pt(0.25, 0.35), bottomRight: pt(0.35, 0.35),
  });
});
