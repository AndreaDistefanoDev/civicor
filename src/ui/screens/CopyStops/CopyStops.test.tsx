import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CopyStops } from './CopyStops';
import { db } from '../../../data/db';
import { createRoute, listStops, putStop, renameRoute } from '../../../data/repos';
import { makeStop } from '../../../test/fixtures';
import { AppStateContext, type AppState } from '../../useAppState';

let from: string;
let older: string;
let to: string;

function renderCopy(props: { fromCreate?: boolean } = {}) {
  const app: AppState = { setCurrentRouteId: vi.fn(), sheet: 'half', setSheet: vi.fn(), openScreen: vi.fn(),
    closeScreen: vi.fn(), showToast: vi.fn() };
  const onDone = vi.fn();
  render(
    <AppStateContext.Provider value={app}>
      <CopyStops targetRouteId={to} fromCreate={props.fromCreate} onDone={onDone} />
    </AppStateContext.Provider>,
  );
  return { app, onDone };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
  older = (await createRoute({ date: '2026-12-03' })).id;
  from = (await createRoute({ date: '2026-12-04' })).id;
  to = (await createRoute({ date: '2026-12-05' })).id;
  await renameRoute(to, 'Sabato');
  await putStop(makeStop({ id: 'old', routeId: older, outcome: 'failed', address: { street: 'Via Vecchia, 3', city: 'Modica' }, trackingNumbers: ['ZZ000000000009RG'] }));
  await putStop(makeStop({ id: 'f1', routeId: from, outcome: 'failed', failReason: 'not_home', attempt: 1, sequence: 0, displayId: 4, address: { street: 'Via Uno, 1', city: 'Ragusa' }, trackingNumbers: ['ZZ000000000001RG'] }));
  await putStop(makeStop({ id: 'f2', routeId: from, outcome: 'failed', failReason: 'not_home', attempt: 2, sequence: 1, address: { street: 'Via Due, 2', city: 'Ragusa' }, trackingNumbers: ['ZZ000000000002RG'] }));
  await putStop(makeStop({ id: 'd1', routeId: from, outcome: 'done', sequence: 2, address: { street: 'Via Tre, 3', city: 'Ragusa' }, trackingNumbers: ['ZZ000000000003RG'] }));
});

it('parte dal percorso più recente, con le non riuscite da riconsegnare già scelte', async () => {
  renderCopy();
  expect(await screen.findByRole('button', { name: /Da: Venerdì/ })).toBeInTheDocument();
  const failed = screen.getByRole('group', { name: 'Fermate non riuscite' });
  expect(await within(failed).findByRole('checkbox', { name: /Via Uno, 1/ })).toBeChecked();
  // 2° tentativo: il pacco va in giacenza, non si sceglie da solo.
  expect(within(failed).getByRole('checkbox', { name: /Via Due, 2/ })).not.toBeChecked();
  expect(within(failed).getByText('Non in casa, 2° tentativo: va in giacenza')).toBeInTheDocument();
  expect(within(screen.getByRole('group', { name: 'Fermate saltate' })).getByText('Nessuna fermata saltata in questo percorso')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Copia 1 fermata in Sabato' })).toBeInTheDocument();
});

it('la casella del gruppo sceglie o toglie tutte le fermate del gruppo', async () => {
  renderCopy();
  const done = await screen.findByRole('group', { name: 'Fermate effettuate' });
  await within(done).findByText('Via Tre, 3');
  await userEvent.click(within(done).getByRole('checkbox', { name: 'Tutte le fermate effettuate' }));
  expect(within(done).getByRole('checkbox', { name: /Via Tre, 3/ })).toBeChecked();
  expect(screen.getByRole('button', { name: 'Copia 2 fermate in Sabato' })).toBeInTheDocument();
  await userEvent.click(within(done).getByRole('checkbox', { name: 'Tutte le fermate effettuate' }));
  expect(within(done).getByRole('checkbox', { name: /Via Tre, 3/ })).not.toBeChecked();
});

it('copia le fermate scelte nel percorso di arrivo e torna al percorso', async () => {
  const { app, onDone } = renderCopy();
  await userEvent.click(await screen.findByRole('button', { name: 'Copia 1 fermata in Sabato' }));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  const copied = await listStops(to);
  expect(copied.map((s) => s.address.street)).toEqual(['Via Uno, 1']);
  expect(app.showToast).toHaveBeenCalledWith('1 fermata copiata in Sabato');
});

it('si può scegliere un altro percorso di partenza', async () => {
  renderCopy();
  await userEvent.click(await screen.findByRole('button', { name: /Da: Venerdì/ }));
  await userEvent.click(within(screen.getByRole('dialog', { name: 'Copia da' })).getByRole('radio', { name: /Giovedì/ }));
  expect(await screen.findByRole('button', { name: /Da: Giovedì/ })).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: /Via Vecchia, 3/ })).toBeChecked();
  expect(screen.queryByText('Via Uno, 1')).toBeNull();
});

it('la ricerca filtra le fermate per indirizzo', async () => {
  renderCopy();
  await userEvent.click(await screen.findByRole('button', { name: 'Cerca tra le fermate' }));
  await userEvent.type(screen.getByRole('searchbox', { name: 'Cerca tra le fermate' }), 'tre');
  expect(screen.getByText('Via Tre, 3')).toBeInTheDocument();
  expect(screen.queryByText('Via Uno, 1')).toBeNull();
});

it('arrivando da Crea percorso, senza fermate scelte si può saltare', async () => {
  const { onDone } = renderCopy({ fromCreate: true });
  const failed = await screen.findByRole('group', { name: 'Fermate non riuscite' });
  await userEvent.click(await within(failed).findByRole('checkbox', { name: /Via Uno, 1/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Salta e crea percorso' }));
  expect(onDone).toHaveBeenCalled();
  expect(await listStops(to)).toHaveLength(0);
});

it('dice quando un pacco era già nel percorso', async () => {
  await putStop(makeStop({ id: 't1', routeId: to, trackingNumbers: ['ZZ000000000001RG'] }));
  const { app } = renderCopy();
  await userEvent.click(await screen.findByRole('button', { name: 'Copia 1 fermata in Sabato' }));
  await waitFor(() => expect(app.showToast).toHaveBeenCalledWith('Nessuna fermata copiata: 1 era già nel percorso'));
});
