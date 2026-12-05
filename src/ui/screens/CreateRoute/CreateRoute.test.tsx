import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateRoute } from './CreateRoute';
import { db } from '../../../data/db';
import { listRoutes } from '../../../data/repos';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

it('con "Domani" crea il percorso di domani e lo apre', async () => {
  const onCreated = vi.fn();
  render(<CreateRoute today="2026-10-20" onCreated={onCreated} onClose={() => {}} />);
  expect(screen.getByPlaceholderText('Martedì')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('radio', { name: /Domani/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Conferma' }));
  const [route] = await listRoutes();
  expect(route).toMatchObject({ date: '2026-10-21', name: 'Mercoledì' });
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith(route.id, { copyStops: false }));
});

it('usa il nome scritto', async () => {
  render(<CreateRoute today="2026-10-20" onCreated={() => {}} onClose={() => {}} />);
  await userEvent.type(screen.getByLabelText('Nome percorso (facoltativo)'), 'Giro mattina');
  await userEvent.click(screen.getByRole('button', { name: 'Conferma' }));
  expect((await listRoutes())[0]).toMatchObject({ name: 'Giro mattina', date: '2026-10-20' });
});

it('senza percorsi passati non propone di copiare fermate', async () => {
  render(<CreateRoute today="2026-12-05" onCreated={() => {}} onClose={() => {}} />);
  await screen.findByRole('button', { name: 'Conferma' });
  expect(screen.queryByRole('checkbox', { name: /fermate passate/ })).toBeNull();
});

it('con fermate non riuscite nell\'ultimo percorso propone già di riportarle', async () => {
  const { createRoute: create, putStop } = await import('../../../data/repos');
  const { makeStop } = await import('../../../test/fixtures');
  const past = await create({ date: '2026-12-04' });
  await putStop(makeStop({ id: 'f1', routeId: past.id, outcome: 'failed', attempt: 1 }));
  const onCreated = vi.fn();
  render(<CreateRoute today="2026-12-05" onCreated={onCreated} onClose={() => {}} />);
  const option = await screen.findByRole('checkbox', { name: /Scegli le fermate passate da copiare/ });
  expect(option).toBeChecked();
  expect(screen.getByText('1 non riuscita in Venerdì')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Procedi alla copia delle fermate' }));
  const created = (await listRoutes()).find((r) => r.date === '2026-12-05')!;
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created.id, { copyStops: true }));
});

it('togliendo la spunta crea solo il percorso', async () => {
  const { createRoute: create, putStop } = await import('../../../data/repos');
  const { makeStop } = await import('../../../test/fixtures');
  const past = await create({ date: '2026-12-04' });
  await putStop(makeStop({ id: 'd1', routeId: past.id, outcome: 'done' }));
  const onCreated = vi.fn();
  render(<CreateRoute today="2026-12-05" onCreated={onCreated} onClose={() => {}} />);
  const option = await screen.findByRole('checkbox', { name: /Scegli le fermate passate da copiare/ });
  expect(option).not.toBeChecked();
  await userEvent.click(option);
  await userEvent.click(option);
  await userEvent.click(screen.getByRole('button', { name: 'Conferma' }));
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith(expect.any(String), { copyStops: false }));
});
