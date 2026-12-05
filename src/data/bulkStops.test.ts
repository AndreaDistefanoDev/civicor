import { db } from './db';
import { applyBulkEdit, removeStopsUndoable } from './bulkStops';
import { createRoute, listStops, putStop } from './repos';
import { makeStop } from '../test/fixtures';

let routeId: string;
beforeEach(async () => {
  await db.delete();
  await db.open();
  routeId = (await createRoute({ date: '2026-12-05' })).id;
  await putStop(makeStop({ id: 'a', routeId, order: 'auto' }));
  await putStop(makeStop({ id: 'b', routeId, order: 'auto', originalIndex: 1 }));
  await putStop(makeStop({ id: 'c', routeId, order: 'auto', originalIndex: 2 }));
});

it('modifica solo le fermate scelte e dice quante', async () => {
  expect(await applyBulkEdit(['a', 'b'], { order: 'last', kind: 'pickup' })).toBe(2);
  const byId = Object.fromEntries((await listStops(routeId)).map((s) => [s.id, s]));
  expect(byId.a).toMatchObject({ order: 'last', kind: 'pickup' });
  expect(byId.b).toMatchObject({ order: 'last', kind: 'pickup' });
  expect(byId.c).toMatchObject({ order: 'auto', kind: 'delivery' });
});

it('rimuove le fermate scelte e le rimette com\'erano con Annulla', async () => {
  const undo = await removeStopsUndoable(['a', 'c']);
  expect((await listStops(routeId)).map((s) => s.id)).toEqual(['b']);
  await undo();
  expect((await listStops(routeId)).map((s) => s.id).sort()).toEqual(['a', 'b', 'c']);
});
