import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BulkEditSheet } from './BulkEditSheet';
import { db } from '../../../data/db';
import { createRoute, getStop, listStops, putStop } from '../../../data/repos';
import { makeStop } from '../../../test/fixtures';
import { AppStateContext, type AppState } from '../../useAppState';
import type { Stop } from '../../../domain/types';

let stops: Stop[];
function renderSheet() {
  const app: AppState = { setCurrentRouteId: vi.fn(), sheet: 'half', setSheet: vi.fn(), openScreen: vi.fn(),
    closeScreen: vi.fn(), showToast: vi.fn() };
  const onDone = vi.fn();
  const onCancel = vi.fn();
  render(
    <AppStateContext.Provider value={app}>
      <BulkEditSheet stops={stops} onDone={onDone} onCancel={onCancel} />
    </AppStateContext.Provider>,
  );
  return { app, onDone, onCancel };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
  const routeId = (await createRoute({ date: '2026-12-05' })).id;
  stops = [
    makeStop({ id: 'a', routeId, serviceMinutes: 2 }),
    makeStop({ id: 'b', routeId, serviceMinutes: 3, originalIndex: 1 }),
  ];
  for (const s of stops) await putStop(s);
});

it('mostra "Vari" dove le fermate sono diverse', async () => {
  renderSheet();
  const sheet = await screen.findByRole('dialog', { name: 'Modifica 2 fermate' });
  expect(within(sheet).getByRole('button', { name: 'Tempo stimato alla fermata: Vari' })).toBeInTheDocument();
  expect(within(sheet).getByRole('button', { name: 'Orario di arrivo: Qualsiasi orario' })).toBeInTheDocument();
});

it('Fatto applica le modifiche a tutte le fermate scelte', async () => {
  const { app, onDone } = renderSheet();
  const sheet = await screen.findByRole('dialog', { name: 'Modifica 2 fermate' });
  await userEvent.click(within(sheet).getByRole('button', { name: 'Ultima' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Ritiro' }));
  await userEvent.type(within(sheet).getByPlaceholderText('Aggiungi una nota a tutte'), 'Chiamare prima');
  await userEvent.click(within(sheet).getByRole('button', { name: 'Fatto' }));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(await getStop('a')).toMatchObject({ order: 'last', kind: 'pickup', notes: 'Chiamare prima' });
  expect(await getStop('b')).toMatchObject({ order: 'last', kind: 'pickup', notes: 'Chiamare prima' });
  expect(app.showToast).toHaveBeenCalledWith('2 fermate modificate');
});

it('Annulla chiude senza salvare', async () => {
  const { onCancel } = renderSheet();
  const sheet = await screen.findByRole('dialog', { name: 'Modifica 2 fermate' });
  await userEvent.click(within(sheet).getByRole('button', { name: 'Ultima' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Annulla' }));
  expect(onCancel).toHaveBeenCalled();
  expect((await getStop('a'))?.order).toBe('auto');
});

it('Rimuovi fermate chiede conferma e si può annullare', async () => {
  const { app, onDone } = renderSheet();
  const sheet = await screen.findByRole('dialog', { name: 'Modifica 2 fermate' });
  await userEvent.click(within(sheet).getByRole('button', { name: 'Rimuovi fermate' }));
  const confirm = screen.getByRole('alertdialog', { name: 'Rimuovere 2 fermate?' });
  await userEvent.click(within(confirm).getByRole('button', { name: 'Rimuovi' }));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(await listStops(stops[0].routeId)).toHaveLength(0);
  const [message, action] = vi.mocked(app.showToast).mock.calls[0];
  expect(message).toBe('2 fermate rimosse');
  action!.onPress();
  await waitFor(async () => expect(await listStops(stops[0].routeId)).toHaveLength(2));
});
