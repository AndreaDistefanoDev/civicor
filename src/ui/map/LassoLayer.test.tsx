import { fireEvent, render, screen } from '@testing-library/react';
import { LassoLayer } from './LassoLayer';

// Conversione finta: 1 pixel = 0,001 gradi.
const toLatLng = (x: number, y: number) => ({ lat: -y / 1000, lng: x / 1000 });

it('il tratto del dito diventa un poligono in coordinate', () => {
  const onDraw = vi.fn();
  render(<LassoLayer toLatLng={toLatLng} onDraw={onDraw} />);
  const layer = screen.getByLabelText('Disegna una zona sulla mappa');
  fireEvent.pointerDown(layer, { clientX: 0, clientY: 0, pointerId: 1 });
  fireEvent.pointerMove(layer, { clientX: 100, clientY: 0, pointerId: 1 });
  fireEvent.pointerMove(layer, { clientX: 100, clientY: 100, pointerId: 1 });
  fireEvent.pointerMove(layer, { clientX: 0, clientY: 100, pointerId: 1 });
  fireEvent.pointerUp(layer, { clientX: 0, clientY: 100, pointerId: 1 });
  expect(onDraw).toHaveBeenCalledWith([
    { lat: -0, lng: 0 }, { lat: -0, lng: 0.1 }, { lat: -0.1, lng: 0.1 }, { lat: -0.1, lng: 0 },
  ]);
});

it('un tocco senza tracciare non disegna nulla', () => {
  const onDraw = vi.fn();
  render(<LassoLayer toLatLng={toLatLng} onDraw={onDraw} />);
  const layer = screen.getByLabelText('Disegna una zona sulla mappa');
  fireEvent.pointerDown(layer, { clientX: 10, clientY: 10, pointerId: 1 });
  fireEvent.pointerUp(layer, { clientX: 10, clientY: 10, pointerId: 1 });
  expect(onDraw).not.toHaveBeenCalled();
});

it('un tocco su un segnaposto lo sceglie (selezione di fermate)', () => {
  const onTapStop = vi.fn();
  const pin = document.createElement('button');
  pin.dataset.stopId = 's7';
  const inner = document.createElement('span');
  pin.append(inner);
  document.body.append(pin);
  document.elementsFromPoint = vi.fn(() => [screen.getByLabelText('Disegna una zona sulla mappa'), inner]);
  render(<LassoLayer toLatLng={toLatLng} onDraw={() => {}} onTapStop={onTapStop} />);
  const layer = screen.getAllByLabelText('Disegna una zona sulla mappa')[0];
  fireEvent.pointerDown(layer, { clientX: 10, clientY: 10, pointerId: 1 });
  fireEvent.pointerUp(layer, { clientX: 10, clientY: 10, pointerId: 1 });
  expect(onTapStop).toHaveBeenCalledWith('s7');
});
