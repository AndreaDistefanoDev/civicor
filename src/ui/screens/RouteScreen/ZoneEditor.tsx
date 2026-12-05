import { useLiveQuery } from 'dexie-react-hooks';
import { Combine, Eraser, LassoSelect, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getSettings, saveSettings } from '../../../data/repos';
import { applyLasso, zoneCount, zoneHulls, type LassoTool, type ZoneAssignment } from '../../../domain/route/zones';
import type { LatLng, Stop } from '../../../domain/types';
import { CloseIcon } from '../../common/ui';
import { MapView } from '../../map/MapView';
import './ZoneEditor.css';

const TOOLS: Array<{ tool: LassoTool; label: string; Icon: typeof LassoSelect }> = [
  { tool: 'new', label: 'Nuova', Icon: LassoSelect },
  { tool: 'expand', label: 'Allarga', Icon: Combine },
  { tool: 'erase', label: 'Togli', Icon: Eraser },
];

function hint(tool: LassoTool | null, zones: ZoneAssignment): string {
  const n = zoneCount(zones);
  if (tool === null) return 'Sposta la mappa, poi scegli Nuova, Allarga o Togli';
  if (tool === 'erase') return 'Cerchia le fermate da togliere dalle zone';
  if (n === 0) return 'Cerchia la prima zona';
  return tool === 'expand' ? `Cerchia le fermate da aggiungere alla zona ${n}` : `Cerchia la zona ${n + 1}`;
}

/** Disegno di tre zone numerate e del dito che cerchia: illustrazione della spiegazione. */
function TutorialArt() {
  const zone = (cx: number, n: number) => (
    <g key={n}>
      <ellipse cx={cx} cy="62" rx="36" ry="20" fill="rgba(242,183,5,0.16)" stroke="#f2b705" strokeWidth="2.5" />
      {[-14, 0, 14].map((dx, i) => (
        <g key={i} transform={`translate(${cx + dx} ${i === 1 ? 46 : 54})`}>
          <rect x="-8" y="-10" width="16" height="16" rx="5" fill="var(--accent)" />
          <text y="2.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">{n}</text>
        </g>
      ))}
    </g>
  );
  return (
    <svg className="zone-tutorial-art" viewBox="0 0 280 100" aria-hidden="true">
      <path d="M40 92 C 90 70, 120 96, 160 80 S 230 70, 250 88" fill="none" stroke="var(--muted)" strokeWidth="2" strokeDasharray="4 5" />
      {[52, 140, 228].map((cx, i) => zone(cx, i + 1))}
    </svg>
  );
}

/**
 * Perfeziona → "Ordina a zone sulla mappa": il corriere cerchia col dito le aree nell'ordine in cui vuole farle.
 * Le fermate fuori dalle zone le sistema l'ottimizzatore.
 */
export function ZoneEditor(props: {
  stops: Stop[];
  theme: 'dark' | 'light';
  onApply: (zones: ZoneAssignment) => void;
  onCancel: () => void;
}) {
  const settings = useLiveQuery(getSettings, []);
  const todo = useMemo(() => props.stops.filter((s) => s.outcome === 'pending' && s.location), [props.stops]);
  const initial = useMemo(
    () => Object.fromEntries(todo.filter((s) => s.zone).map((s) => [s.id, s.zone!])) as ZoneAssignment,
    [todo],
  );
  const [zones, setZones] = useState<ZoneAssignment>(initial);
  const [history, setHistory] = useState<ZoneAssignment[]>([]);
  const [tool, setTool] = useState<LassoTool | null>('new');
  const hulls = useMemo(() => zoneHulls(todo, zones), [todo, zones]);
  const count = zoneCount(zones);

  const draw = (polygon: LatLng[]) => {
    if (!tool) return;
    const next = applyLasso(zones, todo, polygon, tool);
    if (next === zones) return;
    setHistory((h) => [...h, zones]);
    setZones(next);
  };
  const undo = () => {
    setZones(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
  };
  const [tutorialClosed, setTutorialClosed] = useState(false);
  const startTutorialDone = () => {
    setTutorialClosed(true);
    void saveSettings({ zonesTutorialSeen: true });
  };

  if (!settings) return null;
  const tutorial = !settings.zonesTutorialSeen && !tutorialClosed;

  return (
    <div className="zone-editor" role="dialog" aria-label="Zone sulla mappa">
      <MapView stops={todo} zones={hulls} theme={props.theme} flat bottomInset={120} lasso={tool && !tutorial ? { onDraw: draw } : undefined} />

      <div className="zone-top">
        <button className="icon-btn floating" aria-label="Chiudi" onClick={props.onCancel}>
          <CloseIcon />
        </button>
        <button
          className="zone-apply"
          disabled={count === 0 && zoneCount(initial) === 0}
          onClick={() => props.onApply(zones)}
        >
          Riottimizza percorso
        </button>
      </div>

      <div className="zone-bottom">
        <p className="zone-hint" role="status">
          {hint(tool, zones)}
        </p>
        <div className="zone-toolbar">
          {TOOLS.map(({ tool: t, label, Icon }) => (
            <button key={t} className="zone-tool" aria-pressed={tool === t} onClick={() => setTool(tool === t ? null : t)}>
              <Icon size={22} aria-hidden="true" />
              {label}
            </button>
          ))}
          <span className="zone-sep" aria-hidden="true" />
          <button className="zone-tool" disabled={history.length === 0} onClick={undo}>
            <Undo2 size={22} aria-hidden="true" />
            Annulla
          </button>
        </div>
      </div>

      {tutorial && (
        <>
          <div className="scrim" />
          <div className="zone-tutorial" role="dialog" aria-label="Come funzionano le zone">
            <TutorialArt />
            <ol>
              <li>Sulla mappa, cerchia col dito la zona da fare per prima</li>
              <li>Cerchia le altre zone nell'ordine in cui vuoi farle</li>
              <li>Tocca "Riottimizza percorso": le fermate fuori dalle zone vanno dove allungano meno il giro</li>
            </ol>
            <button className="btn-primary" onClick={startTutorialDone}>
              Inizia
            </button>
          </div>
        </>
      )}
    </div>
  );
}
