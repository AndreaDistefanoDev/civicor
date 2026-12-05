import { phoneFromLabelStrip, contactLinks, extractPhone, normalizePhone, phoneFromTelLine } from './phone';

it('trova un cellulare italiano nelle note dell\'etichetta', () => {
  expect(extractPhone('CHIAMARE PRIMA TEL 333 123 4567')).toBe('3331234567');
  expect(extractPhone('cell.+39 347-1234567 citofono rossi')).toBe('3471234567');
});

it('trova un numero fisso con prefisso', () => {
  expect(extractPhone('tel 0932 123456')).toBe('0932123456');
});

it('ignora numeri che non sono telefoni (CAP, civici, codici)', () => {
  expect(extractPhone('SCALA B INT 4 97100')).toBeUndefined();
  expect(extractPhone('consegnare dopo le 14')).toBeUndefined();
  expect(extractPhone(undefined)).toBeUndefined();
});

it('pulisce il numero scritto a mano', () => {
  expect(normalizePhone(' +39 333 12.34.567 ')).toBe('3331234567');
  expect(normalizePhone('0039 0932-123456')).toBe('0932123456');
  expect(normalizePhone('abc')).toBeUndefined();
});

it('prepara chiamata, SMS e WhatsApp con il messaggio già scritto', () => {
  const l = contactLinks('3331234567', 'Sono il corriere, arrivo tra 10 minuti');
  expect(l.call).toBe('tel:+393331234567');
  expect(l.sms).toBe('sms:+393331234567&body=Sono%20il%20corriere%2C%20arrivo%20tra%2010%20minuti');
  expect(l.whatsapp).toBe('https://wa.me/393331234567?text=Sono%20il%20corriere%2C%20arrivo%20tra%2010%20minuti');
});

describe('riga "Tel." stampata sull\'etichetta GLS (letta dalla foto)', () => {
  const label = (tel: string) => `GLS ITALY SPA\nRAGUSA 13\nMARIO ROSSI\nVia Esempio, 12\nSCICLI RG\n${tel}\nKG. 0,8 P/V 167 17/09/26`;

  it('legge il numero con il prefisso 39 attaccato', () => {
    expect(phoneFromTelLine(label('Tel.393331234567'))).toBe('3331234567');
    expect(phoneFromTelLine(label('Tel.39345678901'))).toBe('345678901');
  });

  it('regge gli errori tipici della lettura: Te1, TEL:, spazi, lettere al posto delle cifre', () => {
    expect(phoneFromTelLine(label('Te1.393331234567'))).toBe('3331234567');
    expect(phoneFromTelLine(label('TEL: 0932 123456'))).toBe('0932123456');
    expect(phoneFromTelLine(label('Tel. 39 333 I23 4567'))).toBe('3331234567');
    expect(phoneFromTelLine(label('Tel,39333l2345O7'))).toBe('3331234507');
  });

  it('senza la riga "Tel." o con un numero incompleto non inventa niente', () => {
    expect(phoneFromTelLine(label(''))).toBeUndefined();
    expect(phoneFromTelLine(label('Tel.'))).toBeUndefined();
    expect(phoneFromTelLine(label('Tel.3933312'))).toBeUndefined();
    expect(phoneFromTelLine('Telefono e altro testo senza numero')).toBeUndefined();
  });
});

describe('striscia accanto al quadratino GLS (indirizzo e riga del telefono)', () => {
  it('numero con "Tel." davanti', () => {
    expect(phoneFromLabelStrip('MARIO ROSSI\nVia Esempio, 12\nRAGUSA RG\nTel.393331234567')).toBe('3331234567');
  });
  it('numero da solo nella riga sotto l\'indirizzo', () => {
    expect(phoneFromLabelStrip('mario rossi\nvia esempio 12\nRAGUSA RG\n3331234567 #abcdefgh')).toBe('3331234567');
  });
  it('numero seguito dal codice dell\'ordine: non li unisce', () => {
    expect(phoneFromLabelStrip('RAGUSA RG\n3331234567 912345678901 a')).toBe('3331234567');
  });
  it('numero stampato a gruppi', () => {
    expect(phoneFromLabelStrip('RAGUSA RG\n333 1234567')).toBe('3331234567');
  });
  it('codice dell\'ordine da solo o numero in mezzo alla riga: non è il telefono', () => {
    expect(phoneFromLabelStrip('RAGUSA RG\n#3331234567')).toBeUndefined();
    expect(phoneFromLabelStrip('Via Esempio 3331234567')).toBeUndefined();
  });
  it('niente numero: CAP e civico non bastano', () => {
    expect(phoneFromLabelStrip('mario rossi\nvia esempio 12\n97100 RAGUSA RG')).toBeUndefined();
  });
});
