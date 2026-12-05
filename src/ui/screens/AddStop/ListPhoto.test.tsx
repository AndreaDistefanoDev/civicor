import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ListPhoto } from './ListPhoto';
import { db } from '../../../data/db';
import { createRoute, listStops } from '../../../data/repos';
import { readPhotoText } from '../../../device/ocr';
import type { Geocoder } from '../../../services/geocoder';

vi.mock('../../../device/ocr', () => ({ readPhotoText: vi.fn(), prepareOcr: vi.fn(() => Promise.resolve()) }));

const SHEET = 'Elenco consegne\n1 Rossi Mario Via Esempio 12 97100 Ragusa RG\n2 Bianchi Anna Corso Modello 4 97015 Modica RG';
const photo = () => new File(['x'], 'elenco.jpg', { type: 'image/jpeg' });

let routeId: string;
let geocoder: Geocoder;
beforeEach(async () => {
  await db.delete();
  await db.open();
  routeId = (await createRoute({ date: '2026-12-05' })).id;
  geocoder = { geocode: vi.fn(async () => []), geocodeText: vi.fn(async () => []), autocomplete: vi.fn(async () => []) };
  vi.mocked(readPhotoText).mockResolvedValue(SHEET);
});

function renderScreen() {
  const onDone = vi.fn();
  render(<ListPhoto routeId={routeId} geocoder={geocoder} onDone={onDone} onClose={() => {}} />);
  return { onDone };
}

it('foto dalla galleria: mostra gli indirizzi trovati, già spuntati', async () => {
  renderScreen();
  await userEvent.upload(screen.getByLabelText('Scegli dalla galleria'), photo());
  expect(await screen.findByText('2 indirizzi trovati')).toBeInTheDocument();
  const rows = screen.getAllByRole('checkbox');
  expect(rows).toHaveLength(2);
  rows.forEach((r) => expect(r).toBeChecked());
  expect(screen.getByDisplayValue('Via Esempio 12, 97100 Ragusa RG')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Aggiungi 2 fermate' })).toBeEnabled();
});

it('si tolgono e si correggono gli indirizzi prima di aggiungerli', async () => {
  const { onDone } = renderScreen();
  await userEvent.upload(screen.getByLabelText('Scatta una foto'), photo());
  await screen.findByText('2 indirizzi trovati');
  await userEvent.click(screen.getAllByRole('checkbox')[1]);
  const field = screen.getByDisplayValue('Via Esempio 12, 97100 Ragusa RG');
  await userEvent.clear(field);
  await userEvent.type(field, 'Via Esempio 21, 97100 Ragusa');
  await userEvent.click(screen.getByRole('button', { name: 'Aggiungi 1 fermata' }));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(geocoder.geocodeText).toHaveBeenCalledTimes(1);
  expect(geocoder.geocodeText).toHaveBeenCalledWith('Via Esempio 21, 97100 Ragusa');
  expect(await listStops(routeId)).toHaveLength(1);
});

it('un\'altra pagina: gli indirizzi nuovi si aggiungono a quelli già letti, senza doppioni', async () => {
  renderScreen();
  await userEvent.upload(screen.getByLabelText('Scegli dalla galleria'), photo());
  await screen.findByText('2 indirizzi trovati');
  vi.mocked(readPhotoText).mockResolvedValue('Via Esempio 12, 97100 Ragusa\nPiazza Prova 7, 97100 Ragusa');
  await userEvent.upload(screen.getByLabelText('Aggiungi un\'altra pagina'), photo());
  expect(await screen.findByText('3 indirizzi trovati')).toBeInTheDocument();
});

it('nessun indirizzo leggibile: lo dice e si può riprovare', async () => {
  vi.mocked(readPhotoText).mockResolvedValue('Totale colli 12');
  renderScreen();
  await userEvent.upload(screen.getByLabelText('Scatta una foto'), photo());
  const note = await screen.findByRole('alert');
  expect(within(note).getByText('Nessun indirizzo trovato nella foto')).toBeInTheDocument();
  expect(screen.getByLabelText('Scatta una foto')).toBeInTheDocument();
});
