import { Camera, Images, Loader2, ScanText } from 'lucide-react';
import { useEffect, useState, type ChangeEvent } from 'react';
import { addStopsFromText } from '../../../data/manualAdd';
import { listStops } from '../../../data/repos';
import { prepareOcr, readPhotoText } from '../../../device/ocr';
import { addressKey } from '../../../domain/address/normalize';
import { labelAddressLine, parseAddressList } from '../../../domain/label/parseLabelText';
import type { Geocoder } from '../../../services/geocoder';
import { Screen } from '../../common/ui';
import './AddStop.css';

/** Indirizzo letto dal foglio: si può togliere (spunta) o correggere prima di aggiungerlo. */
interface Row {
  key: string;
  text: string;
  on: boolean;
}

type Problem = 'none' | 'error';

/** Pulsante che apre la fotocamera o la galleria: l'input del file è nascosto dentro l'etichetta. */
function PhotoButton(props: { label: string; camera?: boolean; className: string; onPhoto: (f: File) => void }) {
  const Icon = props.camera ? Camera : Images;
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // la stessa foto si può scegliere di nuovo
    if (file) props.onPhoto(file);
  };
  return (
    <label className={`${props.className} photo-btn`}>
      <Icon size={20} aria-hidden="true" />
      {props.label}
      <input className="photo-input" type="file" accept="image/*" capture={props.camera ? 'environment' : undefined} onChange={pick} />
    </label>
  );
}

const fermate = (n: number) => `${n} ${n === 1 ? 'fermata' : 'fermate'}`;

/**
 * "Foto di un elenco": si fotografa la distinta o un foglio con tanti indirizzi, il telefono li legge
 * e, dopo un controllo, diventano fermate. Più pagine si sommano; i doppioni restano una volta.
 */
export function ListPhoto(props: { routeId: string; geocoder: Geocoder; onDone: () => void; onClose: () => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [busy, setBusy] = useState(false);
  const chosen = rows.filter((r) => r.on && r.text.trim());

  // Il lettore si scarica la prima volta: si prepara mentre il corriere inquadra il foglio.
  useEffect(() => {
    void prepareOcr().catch(() => {});
  }, []);

  const read = async (photo: File) => {
    setReading(true);
    setProblem(undefined);
    try {
      const known = (await listStops(props.routeId)).map((s) => s.address.city).filter(Boolean);
      const found = parseAddressList(await readPhotoText(photo), known);
      const fresh = found
        .map((a) => ({ key: addressKey({ street: a.street, city: a.city }), text: labelAddressLine(a), on: true }))
        .filter((r) => !rows.some((o) => o.key === r.key));
      if (found.length === 0) setProblem('none');
      setRows([...rows, ...fresh]);
    } catch {
      setProblem('error');
    } finally {
      setReading(false);
    }
  };

  const update = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const add = async () => {
    setBusy(true);
    try {
      await addStopsFromText(props.routeId, chosen.map((r) => r.text.trim()), props.geocoder);
      props.onDone();
    } catch {
      setProblem('error');
      setBusy(false);
    }
  };

  const alert = problem && (
    <div className="list-photo-alert" role="alert">
      <strong>{problem === 'none' ? 'Nessun indirizzo trovato nella foto' : 'Lettura non riuscita'}</strong>
      <span>
        {problem === 'none'
          ? 'Avvicinati al foglio, tienilo dritto e con più luce.'
          : 'La prima volta serve la connessione per scaricare il lettore. Riprova.'}
      </span>
    </div>
  );

  return (
    <Screen
      title="Foto di un elenco"
      onClose={props.onClose}
      footer={
        rows.length > 0 && (
          <button className="btn-primary" disabled={chosen.length === 0 || busy || reading} onClick={() => void add()}>
            {busy ? 'Ricerca in corso…' : `Aggiungi ${fermate(chosen.length)}`}
          </button>
        )
      }
    >
      {reading && (
        <div className="list-photo-reading" role="status">
          <Loader2 size={22} className="spin" aria-hidden="true" />
          <span>
            <strong>Lettura del foglio…</strong>
            <span className="muted">Qualche secondo: la foto resta sul telefono.</span>
          </span>
        </div>
      )}

      {rows.length === 0 && !reading && (
        <div className="list-photo-intro">
          <ScanText size={36} className="list-photo-icon" aria-hidden="true" />
          <p>Fotografa la distinta o un foglio con gli indirizzi: l'app li legge e li aggiunge come fermate.</p>
          <ul className="list-photo-tips">
            <li>Foglio dritto, tutto dentro la foto</li>
            <li>Buona luce, senza riflessi</li>
            <li>Una pagina per volta: poi puoi aggiungerne altre</li>
          </ul>
          {alert}
          <PhotoButton label="Scatta una foto" camera className="btn-primary" onPhoto={(f) => void read(f)} />
          <PhotoButton label="Scegli dalla galleria" className="btn-secondary" onPhoto={(f) => void read(f)} />
        </div>
      )}

      {rows.length > 0 && (
        <>
          <div className="section-title">
            {rows.length} {rows.length === 1 ? 'indirizzo trovato' : 'indirizzi trovati'}
          </div>
          <p className="list-photo-hint">Controlla gli indirizzi: togli la spunta a quelli da saltare o correggi il testo.</p>
          <ul className="list-found">
            {rows.map((r, i) => (
              <li key={r.key} className={`list-row${r.on ? '' : ' off'}`}>
                <input type="checkbox" checked={r.on} aria-label={`Aggiungi ${r.text}`} onChange={(e) => update(i, { on: e.target.checked })} />
                <input className="list-row-text" value={r.text} aria-label="Indirizzo" onChange={(e) => update(i, { text: e.target.value })} />
              </li>
            ))}
          </ul>
          {alert}
          {!reading && (
            <div className="list-photo-more">
              <PhotoButton label="Aggiungi un'altra pagina" camera className="btn-secondary" onPhoto={(f) => void read(f)} />
            </div>
          )}
        </>
      )}
    </Screen>
  );
}
