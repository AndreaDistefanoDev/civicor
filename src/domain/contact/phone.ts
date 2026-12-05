// Telefono del destinatario: trovato nelle note dell'etichetta o scritto a mano.

/** Solo cifre, senza prefisso internazionale italiano. Undefined se non sembra un telefono italiano. */
export function normalizePhone(raw: string): string | undefined {
  let digits = raw.replace(/[^\d+]/g, '').replace(/^(\+|00)39/, '').replace(/\D/g, '');
  if (digits.startsWith('39') && digits.length >= 11) digits = digits.slice(2);
  // Cellulari: 3xx e 9-10 cifre. Fissi: 0 + prefisso, 6-11 cifre.
  if (/^3\d{8,9}$/.test(digits) || /^0\d{5,10}$/.test(digits)) return digits;
  return undefined;
}

/** Cerca un numero di telefono in un testo libero (es. "CHIAMARE PRIMA TEL 333 1234567"). */
export function extractPhone(text?: string): string | undefined {
  if (!text) return undefined;
  for (const m of text.matchAll(/(?:\+|00)?[\d][\d .\-/]{5,18}\d/g)) {
    const phone = normalizePhone(m[0]);
    if (phone) return phone;
  }
  return undefined;
}

// "Tel" letto dalla foto: la "l" a volte diventa 1, i o |.
const TEL_LABEL = /(?:^|\s)t\s*e\s*[l1i|](?:efono)?\s*[.,:;]?\s*([+\dOoIl|][\dOoIl| .\-/]*)/i;

/**
 * Telefono dalla riga "Tel." stampata sull'etichetta GLS (es. "Tel.393331234567"), letta dalla foto.
 * Corregge le lettere che il lettore scambia per cifre (O → 0, I/l → 1). Undefined se il numero non è completo.
 */
export function phoneFromTelLine(text: string): string | undefined {
  for (const line of text.split('\n')) {
    const m = TEL_LABEL.exec(line);
    if (!m) continue;
    const digits = m[1].replace(/[Oo]/g, '0').replace(/[Il|]/g, '1');
    const phone = normalizePhone(digits);
    if (phone) return phone;
  }
  return undefined;
}

/**
 * Telefono letto nella striscia accanto al quadratino GLS: con "Tel." davanti oppure da solo all'inizio della riga
 * sotto l'indirizzo (dipende da chi stampa l'etichetta). Subito dopo può esserci il codice dell'ordine:
 * si prende solo il numero d'inizio riga, al massimo in tre gruppi ("333 123 4567").
 */
export function phoneFromLabelStrip(text: string): string | undefined {
  const tel = phoneFromTelLine(text);
  if (tel) return tel;
  for (const line of text.split('\n')) {
    const groups = line.trim().split(/\s+/);
    for (let n = 1; n <= 3 && n <= groups.length; n++) {
      const start = groups.slice(0, n).join('');
      if (!/^\+?\d+$/.test(start)) break;
      const phone = normalizePhone(start);
      if (phone) return phone;
    }
  }
  return undefined;
}

/** Collegamenti che aprono Telefono, Messaggi e WhatsApp: l'invio lo conferma sempre il corriere. */
export function contactLinks(phone: string, message: string): { call: string; sms: string; whatsapp: string } {
  const text = encodeURIComponent(message);
  return {
    call: `tel:+39${phone}`,
    sms: `sms:+39${phone}&body=${text}`,
    whatsapp: `https://wa.me/39${phone}?text=${text}`,
  };
}
