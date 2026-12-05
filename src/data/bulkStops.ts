import { bulkPatches, type BulkDraft } from '../domain/route/bulkEdit';
import { db } from './db';
import { deleteStops, putStops } from './repos';

/** "Modifica N fermate" → Fatto. Restituisce quante fermate sono cambiate. */
export async function applyBulkEdit(ids: string[], draft: BulkDraft): Promise<number> {
  const stops = (await db.stops.bulkGet(ids)).filter((s) => !!s);
  const patches = bulkPatches(stops, draft);
  await db.transaction('rw', db.stops, async () => {
    for (const { id, patch } of patches) await db.stops.update(id, patch);
  });
  return patches.length;
}

/** Rimuove più fermate insieme; la funzione restituita le rimette com'erano (Annulla nel messaggio). */
export async function removeStopsUndoable(ids: string[]): Promise<() => Promise<void>> {
  const removed = (await db.stops.bulkGet(ids)).filter((s) => !!s);
  await deleteStops(ids);
  return () => putStops(removed);
}
