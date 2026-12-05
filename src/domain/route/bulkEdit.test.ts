import { makeStop } from '../../test/fixtures';
import { bulkPatches, common } from './bulkEdit';

const a = makeStop({ id: 'a', order: 'first', serviceMinutes: 2, notes: 'Citofono rotto', timeWindows: [] });
const b = makeStop({ id: 'b', order: 'first', serviceMinutes: 3, timeWindows: [{ start: '09:00', end: '12:00' }] });

it('valore comune se tutte uguali, altrimenti "vari"', () => {
  expect(common([a, b], (s) => s.order)).toBe('first');
  expect(common([a, b], (s) => s.serviceMinutes)).toBe('mixed');
  expect(common([a, b], (s) => s.timeWindows)).toBe('mixed');
  expect(common([a, { ...b, timeWindows: [] }], (s) => s.timeWindows)).toEqual([]);
});

it('applica a tutte solo i campi cambiati', () => {
  const patches = bulkPatches([a, b], { order: 'last', serviceMinutes: 1.5 });
  expect(patches).toEqual([
    { id: 'a', patch: { order: 'last', serviceMinutes: 1.5 } },
    { id: 'b', patch: { order: 'last', serviceMinutes: 1.5 } },
  ]);
});

it('la nota si aggiunge a quelle che ci sono già, senza doppioni', () => {
  const patches = bulkPatches([a, b, makeStop({ id: 'c', notes: 'Citofono rotto\nChiamare prima' })], { note: 'Chiamare prima' });
  expect(patches).toEqual([
    { id: 'a', patch: { notes: 'Citofono rotto\nChiamare prima' } },
    { id: 'b', patch: { notes: 'Chiamare prima' } },
  ]);
});

it('le fasce orarie sono copiate, non condivise', () => {
  const windows = [{ start: '14:00', end: '18:00' }];
  const [p1, p2] = bulkPatches([a, b], { timeWindows: windows });
  expect(p1.patch.timeWindows).toEqual(windows);
  expect(p1.patch.timeWindows).not.toBe(p2.patch.timeWindows);
});

it('senza modifiche non cambia nulla', () => {
  expect(bulkPatches([a, b], {})).toEqual([]);
  expect(bulkPatches([a, b], { note: '   ' })).toEqual([]);
});
