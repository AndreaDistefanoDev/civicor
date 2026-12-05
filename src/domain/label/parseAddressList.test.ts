import { parseAddressList } from './parseLabelText';

const streets = (text: string, known?: string[]) => parseAddressList(text, known).map((a) => `${a.street} | ${[a.postcode, a.city].filter(Boolean).join(' ')}`);

it('elenco a tabella: tutti gli indirizzi, nell\'ordine del foglio, con il nome', () => {
  const text = [
    'ELENCO CONSEGNE 05/12/2026 Pagina 1 di 1',
    'N. Destinatario Indirizzo CAP Località Colli',
    '1 Rossi Mario Via Esempio 12 97100 Ragusa RG 2',
    '2 Bianchi Anna Corso Modello 4/B 97015 Modica RG 1',
    '3 Verdi Luca Piazza Prova 7 97100 Ragusa RG 1',
  ].join('\n');
  const list = parseAddressList(text);
  expect(list.map((a) => a.street)).toEqual(['Via Esempio 12', 'Corso Modello 4/B', 'Piazza Prova 7']);
  expect(list.map((a) => a.city)).toEqual(['Ragusa', 'Modica', 'Ragusa']);
  expect(list[0]).toMatchObject({ recipient: 'Rossi Mario', postcode: '97100', province: 'RG' });
});

it('una via per riga con la città dopo la virgola, senza CAP', () => {
  expect(streets('Via Esempio 12, Ragusa\nViale Modello 30, Modica\n')).toEqual(['Via Esempio 12 | Ragusa', 'Viale Modello 30 | Modica']);
});

it('via e CAP con città su due righe', () => {
  expect(streets('Mario Rossi\nVia Esempio 12\n97100 Ragusa RG\nAnna Bianchi\nCorso Modello 4\n97015 Modica RG')).toEqual([
    'Via Esempio 12 | 97100 Ragusa',
    'Corso Modello 4 | 97015 Modica',
  ]);
});

it('città mancante: si usa quella più frequente del foglio', () => {
  expect(streets('Via Esempio 12, Ragusa\nVia Prova 3\nCorso Modello 4, Ragusa')).toEqual([
    'Via Esempio 12 | Ragusa',
    'Via Prova 3 | Ragusa',
    'Corso Modello 4 | Ragusa',
  ]);
});

it('stesso indirizzo due volte (anche maiuscolo/minuscolo): resta una volta', () => {
  expect(streets('Via Esempio 12, Ragusa\nVIA ESEMPIO 12, RAGUSA\nVia Prova 3, Ragusa')).toEqual(['Via Esempio 12 | Ragusa', 'Via Prova 3 | Ragusa']);
});

it('città letta male: agganciata a una città nota del giro', () => {
  expect(streets('Via Esempio 12, Ragusa\nVia Prova 3, Modlca', ['Ragusa', 'Modica'])).toEqual(['Via Esempio 12 | Ragusa', 'Via Prova 3 | Modica']);
});

it('foglio senza indirizzi: elenco vuoto', () => {
  expect(parseAddressList('Totale colli 12\nFirma autista ____')).toEqual([]);
});

it('le intestazioni della tabella ("CAP", "Località") non diventano una città', () => {
  expect(streets('Indirizzo\nVia Esempio 12\nCAP\nVia Prova 3\nLocalità')).toEqual(['Via Esempio 12 | ', 'Via Prova 3 | ']);
});
