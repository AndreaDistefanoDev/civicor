import { makeStop } from '../../test/fixtures';
import { groupPastStops, isRedeliverable } from './pastStops';

it('divide le fermate in non riuscite, saltate ed effettuate, nell\'ordine del giro', () => {
  const stops = [
    makeStop({ id: 'a', outcome: 'done', sequence: 2 }),
    makeStop({ id: 'b', outcome: 'failed', sequence: 1 }),
    makeStop({ id: 'c', outcome: 'pending', sequence: 3 }),
    makeStop({ id: 'd', outcome: 'done', sequence: 0 }),
  ];
  const g = groupPastStops(stops);
  expect(g.failed.map((s) => s.id)).toEqual(['b']);
  expect(g.skipped.map((s) => s.id)).toEqual(['c']);
  expect(g.done.map((s) => s.id)).toEqual(['d', 'a']);
});

it('senza ordine calcolato usa l\'ordine di inserimento', () => {
  const g = groupPastStops([makeStop({ id: 'x', originalIndex: 4 }), makeStop({ id: 'y', originalIndex: 1 })]);
  expect(g.skipped.map((s) => s.id)).toEqual(['y', 'x']);
});

it('da riconsegnare: non riuscita al 1° tentativo, non lasciata al punto di ritiro', () => {
  expect(isRedeliverable(makeStop({ outcome: 'failed', attempt: 1, failReason: 'not_home' }))).toBe(true);
  expect(isRedeliverable(makeStop({ outcome: 'failed', failReason: 'refused' }))).toBe(true);
  // Al 2° tentativo GLS mette il pacco in giacenza; al punto di ritiro non va riconsegnato.
  expect(isRedeliverable(makeStop({ outcome: 'failed', attempt: 2, failReason: 'not_home' }))).toBe(false);
  expect(isRedeliverable(makeStop({ outcome: 'failed', attempt: 1, failReason: 'parcel_shop' }))).toBe(false);
  expect(isRedeliverable(makeStop({ outcome: 'done' }))).toBe(false);
  expect(isRedeliverable(makeStop({ outcome: 'pending' }))).toBe(false);
});
