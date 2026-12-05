import { db } from './db';
import { createRoute, listStops, putStop, updateRoute } from './repos';
import { copyStopsToRoute, listSourceRoutes } from './copyStops';
import { makeStop } from '../test/fixtures';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

it('elenca i percorsi da cui copiare: solo quelli con fermate, escluso quello di arrivo, i più recenti prima', async () => {
  const old = await createRoute({ date: '2026-12-01' });
  const recent = await createRoute({ date: '2026-12-04' });
  const empty = await createRoute({ date: '2026-12-03' });
  const target = await createRoute({ date: '2026-12-05' });
  await putStop(makeStop({ id: 'o1', routeId: old.id }));
  await putStop(makeStop({ id: 'r1', routeId: recent.id }));
  await putStop(makeStop({ id: 't1', routeId: target.id }));
  const routes = await listSourceRoutes(target.id);
  expect(routes.map((r) => r.id)).toEqual([recent.id, old.id]);
  expect(routes.map((r) => r.id)).not.toContain(empty.id);
});

it('copia le fermate scelte in fondo al percorso, da fare e senza esito', async () => {
  const from = await createRoute({ date: '2026-12-04' });
  const to = await createRoute({ date: '2026-12-05' });
  await putStop(makeStop({ id: 'e1', routeId: to.id, originalIndex: 0, displayId: 1, trackingNumbers: [] }));
  await putStop(makeStop({
    id: 'f1', routeId: from.id, outcome: 'failed', outcomeAt: 5, failReason: 'not_home', attempt: 1,
    sequence: 3, eta: '10:00', displayId: 9, notes: 'Citofono rotto', phone: '3331234567', trackingNumbers: ['ZZ000000000001RG'],
  }));
  await putStop(makeStop({ id: 'f2', routeId: from.id, outcome: 'done', trackingNumbers: ['ZZ000000000002RG'] }));

  const result = await copyStopsToRoute(['f1'], to.id);

  expect(result).toEqual({ copied: 1, alreadyThere: 0 });
  const copied = (await listStops(to.id)).find((s) => s.id !== 'e1')!;
  expect(copied).toMatchObject({
    routeId: to.id, originalIndex: 1, displayId: 2, outcome: 'pending', notes: 'Citofono rotto', phone: '3331234567',
    trackingNumbers: ['ZZ000000000001RG'], previousAttempts: 1,
  });
  expect(copied.id).not.toBe('f1');
  expect(copied.sequence).toBeUndefined();
  expect(copied.eta).toBeUndefined();
  expect(copied.outcomeAt).toBeUndefined();
  expect(copied.failReason).toBeUndefined();
  expect(copied.attempt).toBeUndefined();
  // Il percorso di partenza resta com'era.
  expect((await listStops(from.id)).map((s) => s.outcome).sort()).toEqual(['done', 'failed']);
});

it('non copia un pacco già presente nel percorso di arrivo (stesso numero di spedizione)', async () => {
  const from = await createRoute({ date: '2026-12-04' });
  const to = await createRoute({ date: '2026-12-05' });
  await putStop(makeStop({ id: 'e1', routeId: to.id, trackingNumbers: ['ZZ000000000001RG'] }));
  await putStop(makeStop({ id: 'f1', routeId: from.id, outcome: 'failed', trackingNumbers: ['ZZ000000000001RG'] }));
  await putStop(makeStop({ id: 'f2', routeId: from.id, outcome: 'failed', trackingNumbers: ['ZZ000000000002RG'] }));

  expect(await copyStopsToRoute(['f1', 'f2'], to.id)).toEqual({ copied: 1, alreadyThere: 1 });
  expect(await listStops(to.id)).toHaveLength(2);
});

it('in un percorso già ottimizzato le fermate copiate restano da applicare', async () => {
  const from = await createRoute({ date: '2026-12-04' });
  const to = await createRoute({ date: '2026-12-05' });
  await updateRoute(to.id, { status: 'optimized' });
  await putStop(makeStop({ id: 'f1', routeId: from.id, outcome: 'failed', sequence: 0 }));
  await copyStopsToRoute(['f1'], to.id);
  const [copied] = await listStops(to.id);
  expect(copied.sequence).toBeUndefined();
});
