import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ZoneEditor } from './ZoneEditor';
import { db } from '../../../data/db';
import { getSettings, saveSettings } from '../../../data/repos';
import { makeStop } from '../../../test/fixtures';
import type { LatLng } from '../../../domain/types';

// La mappa finta disegna il poligono scelto dal test e mostra quante zone riceve.
const drawn = vi.hoisted(() => ({ polygon: [] as LatLng[] }));
vi.mock('../../map/MapView', () => ({
  MapView: (p: { zones?: unknown[]; flat?: boolean; lasso?: { onDraw: (x: LatLng[]) => void } }) => (
    <div data-testid="map" data-zones={p.zones?.length ?? 0} data-flat={String(!!p.flat)}>
      {p.lasso && <button onClick={() => p.lasso!.onDraw(drawn.polygon)}>traccia</button>}
    </div>
  ),
}));

const box = (lat0: number, lat1: number): LatLng[] => [
  { lat: lat0, lng: 14.6 }, { lat: lat0, lng: 14.8 }, { lat: lat1, lng: 14.8 }, { lat: lat1, lng: 14.6 },
];
const stops = [
  makeStop({ id: 'a', location: { lat: 36.91, lng: 14.7 } }),
  makeStop({ id: 'b', location: { lat: 36.92, lng: 14.7 } }),
  makeStop({ id: 'c', location: { lat: 36.95, lng: 14.7 } }),
  makeStop({ id: 'fatta', outcome: 'done', location: { lat: 36.915, lng: 14.7 } }),
];

beforeEach(async () => {
  await db.delete();
  await db.open();
  await saveSettings({ zonesTutorialSeen: true });
});

function renderEditor(over: Partial<Parameters<typeof ZoneEditor>[0]> = {}) {
  const onApply = vi.fn();
  const onCancel = vi.fn();
  render(<ZoneEditor stops={stops} theme="dark" onApply={onApply} onCancel={onCancel} {...over} />);
  return { onApply, onCancel };
}

it('la prima volta spiega in tre passi, poi non più', async () => {
  await saveSettings({ zonesTutorialSeen: false });
  renderEditor();
  expect(await screen.findByText('Sulla mappa, cerchia col dito la zona da fare per prima')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Inizia' }));
  expect(screen.queryByRole('button', { name: 'Inizia' })).toBeNull();
  await waitFor(async () => expect((await getSettings()).zonesTutorialSeen).toBe(true));
});

it('cerchiando si creano le zone in ordine; Riottimizza le consegna', async () => {
  const { onApply } = renderEditor();
  expect(await screen.findByText('Cerchia la prima zona')).toBeInTheDocument();
  expect(screen.getByTestId('map')).toHaveAttribute('data-flat', 'true');
  drawn.polygon = box(36.94, 36.96);
  await userEvent.click(screen.getByRole('button', { name: 'traccia' }));
  expect(screen.getByText('Cerchia la zona 2')).toBeInTheDocument();
  drawn.polygon = box(36.9, 36.93);
  await userEvent.click(screen.getByRole('button', { name: 'traccia' }));
  expect(screen.getByTestId('map')).toHaveAttribute('data-zones', '2');
  await userEvent.click(screen.getByRole('button', { name: 'Riottimizza percorso' }));
  // La fermata già fatta non entra nelle zone.
  expect(onApply).toHaveBeenCalledWith({ c: 1, a: 2, b: 2 });
});

it('Allarga, Togli e Annulla', async () => {
  const { onApply } = renderEditor();
  drawn.polygon = box(36.905, 36.915);
  await userEvent.click(await screen.findByRole('button', { name: 'traccia' }));
  await userEvent.click(screen.getByRole('button', { name: 'Allarga' }));
  expect(screen.getByText('Cerchia le fermate da aggiungere alla zona 1')).toBeInTheDocument();
  drawn.polygon = box(36.94, 36.96);
  await userEvent.click(screen.getByRole('button', { name: 'traccia' }));
  await userEvent.click(screen.getByRole('button', { name: 'Togli' }));
  drawn.polygon = box(36.905, 36.915);
  await userEvent.click(screen.getByRole('button', { name: 'traccia' }));
  await userEvent.click(screen.getByRole('button', { name: 'Annulla' }));
  await userEvent.click(screen.getByRole('button', { name: 'Riottimizza percorso' }));
  expect(onApply).toHaveBeenCalledWith({ a: 1, c: 1 });
});

it('riparte dalle zone già salvate e la X chiude senza cambiare nulla', async () => {
  const { onApply, onCancel } = renderEditor({ stops: [{ ...stops[0], zone: 1 }, stops[1], { ...stops[2], zone: 2 }] });
  expect(await screen.findByText('Cerchia la zona 3')).toBeInTheDocument();
  expect(screen.getByTestId('map')).toHaveAttribute('data-zones', '2');
  await userEvent.click(screen.getByRole('button', { name: 'Chiudi' }));
  expect(onCancel).toHaveBeenCalled();
  expect(onApply).not.toHaveBeenCalled();
});

it('senza zone non si può riottimizzare', async () => {
  renderEditor();
  expect(await screen.findByRole('button', { name: 'Riottimizza percorso' })).toBeDisabled();
});
