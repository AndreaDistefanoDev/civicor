import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDownToLine, Clock, ListOrdered, Timer, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { applyBulkEdit, removeStopsUndoable } from '../../../data/bulkStops';
import { listStopTypes } from '../../../data/repos';
import { common, type BulkDraft } from '../../../domain/route/bulkEdit';
import type { Stop, StopKind, StopOrder } from '../../../domain/types';
import { ConfirmDialog, PickerSheet } from '../../common/ui';
import { Row, Segmented, formatService } from '../StopDetail/StopDetail';
import { TimeWindowSheet } from '../StopDetail/TimeWindowSheet';
import { useAppState } from '../../useAppState';

type Sub = 'window' | 'service' | 'remove' | null;

const fermate = (n: number) => `${n} ${n === 1 ? 'fermata' : 'fermate'}`;

/**
 * "Modifica N fermate": gli stessi campi del dettaglio fermata, applicati a tutte le fermate scelte.
 * Dove le fermate sono diverse il valore è "Vari"; si salva solo quello che il corriere tocca.
 */
export function BulkEditSheet(props: { stops: Stop[]; onDone: () => void; onCancel: () => void }) {
  const app = useAppState();
  const types = useLiveQuery(listStopTypes, []);
  const [draft, setDraft] = useState<BulkDraft>({});
  const [sub, setSub] = useState<Sub>(null);
  const [service, setService] = useState({ min: '', sec: '' });
  const n = props.stops.length;
  const set = (patch: BulkDraft) => setDraft({ ...draft, ...patch });

  const value = <K extends keyof BulkDraft>(key: K, get: (s: Stop) => NonNullable<BulkDraft[K]>) =>
    draft[key] !== undefined ? (draft[key] as NonNullable<BulkDraft[K]>) : common(props.stops, get);
  const typeId = value('stopTypeId', (s) => s.stopTypeId);
  const order = value('order', (s) => s.order);
  const kind = value('kind', (s) => s.kind);
  const windows = value('timeWindows', (s) => s.timeWindows);
  const minutes = value('serviceMinutes', (s) => s.serviceMinutes);

  const done = async () => {
    const changed = await applyBulkEdit(props.stops.map((s) => s.id), draft);
    if (changed > 0) app.showToast(`${fermate(changed)} ${changed === 1 ? 'modificata' : 'modificate'}`);
    props.onDone();
  };
  const remove = async () => {
    setSub(null);
    const undo = await removeStopsUndoable(props.stops.map((s) => s.id));
    app.showToast(`${fermate(n)} ${n === 1 ? 'rimossa' : 'rimosse'}`, { label: 'Annulla', onPress: () => void undo() });
    props.onDone();
  };

  return (
    <>
      <PickerSheet title={`Modifica ${fermate(n)}`} onCancel={props.onCancel} onDone={() => void done()}>
        <div className="type-chips" role="group" aria-label="Tipo di fermata">
          {types?.map((t) => (
            <button key={t.id} className="type-chip" aria-pressed={typeId === t.id} onClick={() => set({ stopTypeId: t.id })}>
              <span className="dot" style={{ background: t.color }} aria-hidden="true" />
              {t.name}
            </button>
          ))}
        </div>
        <label className="field bulk-note">
          <span>Nota</span>
          <textarea
            rows={2}
            placeholder="Aggiungi una nota a tutte"
            value={draft.note ?? ''}
            onChange={(e) => set({ note: e.target.value })}
          />
        </label>
        <Row icon={<ListOrdered size={20} />} label="Ordine">
          <Segmented<StopOrder>
            label="Ordine"
            value={order === 'mixed' ? undefined : order}
            options={[['first', 'Prima'], ['auto', 'Automatico'], ['last', 'Ultima']]}
            onChange={(o) => set({ order: o })}
          />
        </Row>
        <Row icon={<ArrowDownToLine size={20} />} label="Tipo">
          <Segmented<StopKind>
            label="Tipo"
            value={kind === 'mixed' ? undefined : kind}
            options={[['delivery', 'Consegna'], ['pickup', 'Ritiro']]}
            onChange={(k) => set({ kind: k })}
          />
        </Row>
        <Row
          icon={<Clock size={20} />}
          label="Orario di arrivo"
          value={windows === 'mixed' ? 'Vari' : windows.length ? windows.map((w) => `${w.start}–${w.end}`).join(', ') : 'Qualsiasi orario'}
          onClick={() => setSub('window')}
        />
        <Row
          icon={<Timer size={20} />}
          label="Tempo stimato alla fermata"
          value={minutes === 'mixed' ? 'Vari' : formatService(minutes)}
          onClick={() => {
            const total = minutes === 'mixed' ? 0 : Math.round(minutes * 60);
            setService(minutes === 'mixed' ? { min: '', sec: '' } : { min: String(Math.floor(total / 60)), sec: String(total % 60) });
            setSub('service');
          }}
        />
        <button className="row danger-row" onClick={() => setSub('remove')}>
          <span className="detail-icon" aria-hidden="true">
            <Trash2 size={20} />
          </span>
          <span className="grow">Rimuovi fermate</span>
        </button>
      </PickerSheet>

      {sub === 'window' && (
        <TimeWindowSheet
          windows={windows === 'mixed' ? [] : windows}
          onCancel={() => setSub(null)}
          onDone={(timeWindows) => {
            set({ timeWindows });
            setSub(null);
          }}
        />
      )}
      {sub === 'service' && (
        <PickerSheet
          title="Tempo stimato alla fermata"
          onCancel={() => setSub(null)}
          onDone={() => {
            if (service.min !== '' || service.sec !== '') {
              set({ serviceMinutes: Math.max(0, Number(service.min) || 0) + Math.max(0, Number(service.sec) || 0) / 60 });
            }
            setSub(null);
          }}
        >
          <div className="window-row">
            <label className="field">
              <span>Minuti</span>
              <input inputMode="numeric" value={service.min} placeholder="Vari" onChange={(e) => setService({ ...service, min: e.target.value })} />
            </label>
            <label className="field">
              <span>Secondi</span>
              <input inputMode="numeric" value={service.sec} placeholder="Vari" onChange={(e) => setService({ ...service, sec: e.target.value })} />
            </label>
          </div>
        </PickerSheet>
      )}
      {sub === 'remove' && (
        <ConfirmDialog
          title={`Rimuovere ${fermate(n)}?`}
          message="Le fermate escono dal percorso. Potrai annullare subito dopo."
          confirmLabel="Rimuovi"
          danger
          onCancel={() => setSub(null)}
          onConfirm={() => void remove()}
        />
      )}
    </>
  );
}
