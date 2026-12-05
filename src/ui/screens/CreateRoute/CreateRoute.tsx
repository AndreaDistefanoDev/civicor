import { CalendarDays, History } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listSourceRoutes } from '../../../data/copyStops';
import { createRoute, listStops, weekdayName } from '../../../data/repos';
import { isRedeliverable } from '../../../domain/route/pastStops';
import { addDays, shortDate } from '../../dates';
import { Screen } from '../../common/ui';
import './CreateRoute.css';

type DateChoice = 'today' | 'tomorrow' | 'custom';

/** Ultimo percorso con fermate e quante sono da riconsegnare: decide se proporre subito la copia. */
type PastHint = { routeName: string; redeliver: number };

async function loadPastHint(): Promise<PastHint | undefined> {
  const [last] = await listSourceRoutes('');
  if (!last) return undefined;
  const redeliver = (await listStops(last.id)).filter(isRedeliverable).length;
  return { routeName: last.name, redeliver };
}

export function CreateRoute(props: {
  today: string;
  onCreated: (routeId: string, next: { copyStops: boolean }) => void;
  onClose: () => void;
}) {
  const tomorrow = addDays(props.today, 1);
  const [name, setName] = useState('');
  const [choice, setChoice] = useState<DateChoice>('today');
  const [custom, setCustom] = useState(addDays(props.today, 2));
  const [past, setPast] = useState<PastHint>();
  const [copyStops, setCopyStops] = useState(false);
  const date = choice === 'today' ? props.today : choice === 'tomorrow' ? tomorrow : custom;

  useEffect(() => {
    void loadPastHint().then((hint) => {
      setPast(hint);
      setCopyStops((hint?.redeliver ?? 0) > 0);
    });
  }, []);

  const confirm = async () => {
    const route = await createRoute({ name, date });
    props.onCreated(route.id, { copyStops: !!past && copyStops });
  };

  const option = (value: DateChoice, label: string, sub: string) => (
    <label className="date-option">
      <CalendarDays size={20} className="date-option-icon" aria-hidden="true" />
      <span className="grow">
        {label} <span className="muted">{sub}</span>
      </span>
      <input type="radio" name="route-date" checked={choice === value} onChange={() => setChoice(value)} />
    </label>
  );

  const hintText = past && (past.redeliver > 0
    ? `${past.redeliver} ${past.redeliver === 1 ? 'non riuscita' : 'non riuscite'} in ${past.routeName}`
    : `Dall'ultimo percorso: ${past.routeName}`);

  return (
    <Screen
      title="Crea percorso"
      onClose={props.onClose}
      footer={
        <button className="btn-primary" onClick={confirm}>
          {past && copyStops ? 'Procedi alla copia delle fermate' : 'Conferma'}
        </button>
      }
    >
      <label className="field">
        <span>Nome percorso (facoltativo)</span>
        <input value={name} placeholder={weekdayName(date)} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="section-title">Seleziona data</div>
      <div className="date-options" role="radiogroup" aria-label="Seleziona data">
        {option('today', 'Oggi', `${weekdayName(props.today).slice(0, 3)} ${shortDate(props.today)}`)}
        {option('tomorrow', 'Domani', `${weekdayName(tomorrow).slice(0, 3)} ${shortDate(tomorrow)}`)}
        {option('custom', 'Scegli una data', choice === 'custom' ? shortDate(custom) : '')}
      </div>
      {choice === 'custom' && (
        <label className="field date-custom">
          <span>Data</span>
          <input type="date" value={custom} min={props.today} onChange={(e) => e.target.value && setCustom(e.target.value)} />
        </label>
      )}
      {past && (
        <>
          <div className="section-title">Opzioni di avvio rapido</div>
          <label className="quick-option">
            <History size={22} className="quick-option-icon" aria-hidden="true" />
            <span className="grow">
              <span className="quick-option-title">Scegli le fermate passate da copiare</span>
              <span className="quick-option-sub">{hintText}</span>
            </span>
            <input type="checkbox" checked={copyStops} onChange={(e) => setCopyStops(e.target.checked)} />
          </label>
        </>
      )}
    </Screen>
  );
}
