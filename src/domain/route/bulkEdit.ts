// Modifica di più fermate insieme: cosa mostrare ("Vari" se diverse) e cosa salvare.
import type { Stop, StopKind, StopOrder, TimeWindow } from '../types';

/** Modifiche scelte nel foglio "Modifica N fermate": solo i campi toccati. */
export interface BulkDraft {
  stopTypeId?: string;
  order?: StopOrder;
  kind?: StopKind;
  timeWindows?: TimeWindow[];
  serviceMinutes?: number;
  /** Nota da aggiungere a tutte (non sostituisce le note di ogni fermata). */
  note?: string;
}

/** Il valore se è uguale per tutte le fermate, altrimenti 'mixed' (in pagina: "Vari"). */
export function common<T>(stops: Stop[], get: (s: Stop) => T): T | 'mixed' {
  const first = JSON.stringify(get(stops[0]));
  return stops.every((s) => JSON.stringify(get(s)) === first) ? get(stops[0]) : 'mixed';
}

export function bulkPatches(stops: Stop[], draft: BulkDraft): Array<{ id: string; patch: Partial<Stop> }> {
  const note = draft.note?.trim();
  const out: Array<{ id: string; patch: Partial<Stop> }> = [];
  for (const s of stops) {
    const patch: Partial<Stop> = {};
    if (draft.stopTypeId !== undefined) patch.stopTypeId = draft.stopTypeId;
    if (draft.order !== undefined) patch.order = draft.order;
    if (draft.kind !== undefined) patch.kind = draft.kind;
    if (draft.timeWindows !== undefined) patch.timeWindows = draft.timeWindows.map((w) => ({ ...w }));
    if (draft.serviceMinutes !== undefined) patch.serviceMinutes = draft.serviceMinutes;
    if (note && !(s.notes ?? '').split('\n').includes(note)) patch.notes = s.notes ? `${s.notes}\n${note}` : note;
    if (Object.keys(patch).length > 0) out.push({ id: s.id, patch });
  }
  return out;
}
