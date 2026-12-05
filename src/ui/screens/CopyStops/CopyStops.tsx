import { Check, ChevronRight, PackageCheck, PackageMinus, PackageX, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { copyStopsToRoute, listSourceRoutes } from '../../../data/copyStops';
import { getRoute, listStops, weekdayName } from '../../../data/repos';
import { groupPastStops, isRedeliverable } from '../../../domain/route/pastStops';
import type { Route, Stop } from '../../../domain/types';
import { shortDate } from '../../dates';
import { PickerSheet, Screen } from '../../common/ui';
import { useAppState } from '../../useAppState';
import { failReasonLabel } from '../RouteScreen/StopCard';
import './CopyStops.css';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const dayLabel = (date: string) => `${weekdayName(date).slice(0, 3)} ${shortDate(date)}`;

/** Riga sotto l'indirizzo: perché non è riuscita e se il pacco torna ancora sul furgone. */
function failNote(stop: Stop): string {
  if (stop.failReason === 'parcel_shop') return 'Lasciato al punto di ritiro';
  const reason = stop.failReason ? failReasonLabel(stop.failReason) : 'Non riuscita';
  if (!stop.attempt) return reason;
  return `${reason}, ${stop.attempt}° tentativo${stop.attempt === 2 ? ': va in giacenza' : ''}`;
}

/** Testo del toast dopo la copia. */
function copiedMessage(copied: number, alreadyThere: number, target: string): string {
  const there = alreadyThere === 1 ? '1 era già nel percorso' : `${alreadyThere} erano già nel percorso`;
  if (copied === 0) return `Nessuna fermata copiata: ${there}`;
  const done = `${plural(copied, 'fermata copiata', 'fermate copiate')} in ${target}`;
  return alreadyThere ? `${done} (${there})` : done;
}

type GroupKey = 'failed' | 'skipped' | 'done';
const GROUPS: Array<{ key: GroupKey; title: string; all: string; empty: string; icon: ReactNode }> = [
  { key: 'failed', title: 'Fermate non riuscite', all: 'Tutte le fermate non riuscite', empty: 'Nessuna fermata non riuscita in questo percorso', icon: <PackageX size={22} aria-hidden="true" /> },
  { key: 'skipped', title: 'Fermate saltate', all: 'Tutte le fermate saltate', empty: 'Nessuna fermata saltata in questo percorso', icon: <PackageMinus size={22} aria-hidden="true" /> },
  { key: 'done', title: 'Fermate effettuate', all: 'Tutte le fermate effettuate', empty: 'Nessuna fermata effettuata in questo percorso', icon: <PackageCheck size={22} aria-hidden="true" /> },
];

/** Casella che mostra anche lo stato "alcune scelte". */
function GroupCheckbox(props: { label: string; checked: boolean; mixed: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = props.mixed;
  }, [props.mixed]);
  return (
    <input
      ref={ref}
      type="checkbox"
      className="copy-check"
      aria-label={props.label}
      checked={props.checked}
      disabled={props.disabled}
      onChange={(e) => props.onChange(e.target.checked)}
    />
  );
}

/**
 * "Copia fermate": sceglie fermate di un percorso passato (di solito le non riuscite di ieri)
 * e le mette in fondo al percorso di arrivo.
 */
export function CopyStops(props: { targetRouteId: string; fromCreate?: boolean; onDone: () => void }) {
  const app = useAppState();
  const [target, setTarget] = useState<Route>();
  const [sources, setSources] = useState<Route[]>();
  const [sourceId, setSourceId] = useState<string>();
  const [stops, setStops] = useState<Stop[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getRoute(props.targetRouteId).then(setTarget);
    void listSourceRoutes(props.targetRouteId).then((routes) => {
      setSources(routes);
      setSourceId(routes[0]?.id);
    });
  }, [props.targetRouteId]);

  useEffect(() => {
    if (!sourceId) return;
    let live = true;
    void listStops(sourceId).then((list) => {
      if (!live) return;
      setStops(list);
      setSelected(new Set(list.filter(isRedeliverable).map((s) => s.id)));
    });
    return () => {
      live = false;
    };
  }, [sourceId]);

  const groups = useMemo(() => {
    const q = query?.trim().toLowerCase();
    const visible = q ? stops.filter((s) => `${s.address.street} ${s.address.city}`.toLowerCase().includes(q)) : stops;
    return groupPastStops(visible);
  }, [stops, query]);

  const source = sources?.find((r) => r.id === sourceId);
  const count = selected.size;

  const toggle = (ids: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  const copy = async () => {
    if (!target) return;
    setBusy(true);
    const { copied, alreadyThere } = await copyStopsToRoute([...selected], target.id);
    app.showToast(copiedMessage(copied, alreadyThere, target.name));
    props.onDone();
  };

  const footer =
    count > 0 ? (
      <button className="btn-primary" disabled={busy || !target} onClick={() => void copy()}>
        Copia {plural(count, 'fermata', 'fermate')} in {target?.name ?? '…'}
      </button>
    ) : props.fromCreate ? (
      <button className="btn-secondary copy-skip" onClick={props.onDone}>
        Salta e crea percorso
      </button>
    ) : (
      <button className="btn-primary" disabled>
        Scegli le fermate da copiare
      </button>
    );

  return (
    <Screen
      title="Copia fermate"
      onClose={props.onDone}
      footer={footer}
      headerRight={
        <button
          className="icon-btn copy-search-toggle"
          aria-label="Cerca tra le fermate"
          aria-pressed={query !== null}
          onClick={() => setQuery((q) => (q === null ? '' : null))}
        >
          <Search size={20} aria-hidden="true" />
        </button>
      }
    >
      {query !== null && (
        <div className="copy-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            autoFocus
            aria-label="Cerca tra le fermate"
            placeholder="Via, numero o comune"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}

      {sources && sources.length === 0 && <p className="copy-none muted">Non ci sono percorsi passati con fermate da copiare.</p>}

      {source && (
        <>
          <button className="copy-source" aria-label={`Da: ${source.name}, ${dayLabel(source.date)}`} onClick={() => setPicking(true)}>
            <span className="grow">
              <span className="muted">Da: </span>
              {source.name}
              <span className="copy-source-date muted">{dayLabel(source.date)}</span>
            </span>
            <ChevronRight size={20} className="muted" aria-hidden="true" />
          </button>

          {GROUPS.map((g) => {
            const list = groups[g.key];
            const ids = list.map((s) => s.id);
            const chosen = ids.filter((id) => selected.has(id)).length;
            return (
              <section key={g.key} className="copy-group" role="group" aria-label={g.title}>
                <div className="copy-group-head">
                  <GroupCheckbox
                    label={g.all}
                    checked={ids.length > 0 && chosen === ids.length}
                    mixed={chosen > 0 && chosen < ids.length}
                    disabled={ids.length === 0}
                    onChange={(on) => toggle(ids, on)}
                  />
                  <span className="grow copy-group-title" aria-hidden="true">
                    {g.title}
                    {ids.length > 0 && <span className="copy-group-count num"> {ids.length}</span>}
                  </span>
                  <span className={`copy-group-icon copy-group-icon--${g.key}`}>{g.icon}</span>
                </div>
                {list.length === 0 && <p className="copy-empty">{query ? 'Nessuna fermata trovata' : g.empty}</p>}
                {list.map((s) => (
                  <label key={s.id} className="copy-row">
                    <input type="checkbox" className="copy-check" checked={selected.has(s.id)} onChange={(e) => toggle([s.id], e.target.checked)} />
                    <span className="grow">
                      <span className="copy-street">{s.address.street}</span>
                      {s.address.city && <span className="copy-city">{s.address.city}</span>}
                      {s.outcome === 'failed' && <span className={`copy-note${isRedeliverable(s) ? '' : ' copy-note--stop'}`}>{failNote(s)}</span>}
                    </span>
                    <span className={`copy-badge copy-badge--${g.key} num`}>
                      {s.displayId}
                      {g.key === 'done' && <Check size={14} strokeWidth={3} aria-hidden="true" />}
                      {g.key === 'failed' && <X size={14} strokeWidth={3} aria-hidden="true" />}
                    </span>
                  </label>
                ))}
              </section>
            );
          })}
        </>
      )}

      {picking && sources && (
        <PickerSheet title="Copia da" onCancel={() => setPicking(false)} onDone={() => setPicking(false)}>
          <div role="radiogroup" aria-label="Percorso di partenza">
            {sources.map((r) => (
              <label key={r.id} className="row copy-source-option">
                <input
                  type="radio"
                  name="copy-source"
                  checked={r.id === sourceId}
                  onChange={() => {
                    setSourceId(r.id);
                    setPicking(false);
                  }}
                />
                <span className="grow">
                  <span className="row-title">{r.name}</span>
                  <span className="row-sub">{dayLabel(r.date)}</span>
                </span>
              </label>
            ))}
          </div>
        </PickerSheet>
      )}
    </Screen>
  );
}
